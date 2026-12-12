import bcrypt from 'bcryptjs';
import * as P from '../models/priestModel.js';
import { lockRequest, findIssued, logEvent as logCertEvent } from '../models/certificateModel.js';
import { lock as lockModule, logEvent as logModuleEvent } from '../models/staffModuleModel.js';
import { runAction, HttpError } from './certificateWorkflow.js';
import { runModuleAction } from './staffModuleWorkflow.js';
import { ymd } from '../utils/format.js';
import { text } from '../utils/validate.js';

export const KINDS = ['certificate', 'baptism', 'mass', 'marriage'];
const PAY_OK = ['verified', 'paid_on_pickup'];
const bad = (message, status = 400) => new HttpError(status, message);

const toItem = (r) => ({
  kind: r.kind, id: r.id, reference_no: r.reference_no, sub_type: r.sub_type, detail: r.detail,
  requester: r.requester, subject: r.subject, email: r.email,
  sched_date: ymd(r.sched_date), sched_time: r.sched_time,
  fee: r.fee == null ? null : Number(r.fee),
  pay_method: r.pay_method, pay_status: r.pay_status, submitted_at: r.submitted_at,
});

const toActivity = (e) => ({
  id: e.id, note: e.note, at: e.created_at, reference_no: e.reference_no,
  actor: e.full_name || 'Requester', role: e.role || null,
});

// ---- dashboard ----
export async function dashboard() {
  const [pending, pendingCount, approved, upcoming, activities] = await Promise.all([
    P.listPending(5), P.countPending(), P.countApproved(), P.countUpcoming(), P.listActivities(6),
  ]);
  return {
    stats: { pending: pendingCount, approved, upcoming },
    pending: pending.map(toItem),
    activities: activities.map(toActivity),
  };
}

export async function listApprovals() {
  return { items: (await P.listPending(200)).map(toItem) };
}

export async function listRequests() {
  const rows = await P.listAllRequests();
  return { requests: rows.map((r) => ({ ...r, priest_ok: !!Number(r.priest_ok) })) };
}

// ---- approve / reject ----
// Same rules as PENDING_SQL in priestModel.js, checked on a locked row.
async function lockEligible(c, kind, id) {
  if (kind === 'certificate') {
    const r = await lockRequest(c, id);
    if (!r) return { r: null };
    return { r, ok: r.status === 'ready' && !(await findIssued(c, id)) };
  }
  const r = await lockModule(c, kind, id);
  if (!r) return { r: null };
  const paid = kind === 'mass' ? r.pay_status === 'verified' : PAY_OK.includes(r.pay_status);
  return { r, ok: r.status === 'pending' && paid };
}

export async function approve(kind, id, userId, rawNote) {
  const note = text(rawNote, 500) || null;
  const c = await P.getConnection();
  try {
    await c.beginTransaction();
    const { r, ok } = await lockEligible(c, kind, id);
    if (!r) throw bad('Request not found.', 404);
    if (await P.isPriestApproved(c, kind, id)) throw bad('This request is already approved.', 409);
    if (!ok) throw bad("This request is not waiting for the Parish Priest's approval.", 409);

    await P.insertApproval(c, kind, id, userId, note);
    const msg = note ? `Approved by the Parish Priest. Note: ${note}` : 'Approved by the Parish Priest.';
    if (kind === 'certificate') await logCertEvent(c, id, userId, 'status_changed', r.status, r.status, msg);
    else await logModuleEvent(c, kind, id, userId, 'status_changed', r.status, r.status, msg);

    await c.commit();
  } catch (e) {
    await c.rollback();
    throw e;
  } finally {
    c.release();
  }
}

// Rejecting reuses the staff workflow, so the request is closed and the requester is emailed the same way.
export function reject(kind, id, userId, reason) {
  const body = { reason };
  return kind === 'certificate'
    ? runAction(id, 'reject', body, userId)
    : runModuleAction(kind, id, 'reject', body, userId);
}

// ---- calendar ----
export async function calendar(month) {
  const m = /^(\d{4})-(\d{2})$/.exec(String(month ?? ''));
  if (!m || Number(m[2]) < 1 || Number(m[2]) > 12) throw bad('Invalid month.');
  const last = new Date(Number(m[1]), Number(m[2]), 0).getDate();
  const rows = await P.listSchedule(`${m[1]}-${m[2]}-01`, `${m[1]}-${m[2]}-${String(last).padStart(2, '0')}`);
  return {
    events: rows.map((r) => ({
      kind: r.kind, id: r.id, reference_no: r.reference_no, status: r.status,
      date: ymd(r.d), time: r.t, title: r.title,
    })),
  };
}

// ---- profile ----
export async function profile(id) {
  const user = await P.findProfile(id);
  if (!user) throw bad('Account not found.', 404);
  return { user };
}

export async function updateProfile(id, b) {
  const name = text(b?.full_name, 255).toUpperCase();
  if (name.length < 3) throw bad('Enter your full name.');
  await P.updateName(id, name);
  return profile(id);
}

export async function changePassword(id, b) {
  const current = String(b?.current ?? '');
  const next = String(b?.next ?? '');
  if (next.length < 8) throw bad('The new password must be at least 8 characters.');
  if (next.length > 72) throw bad('The new password is too long (72 characters max).');
  const hash = await P.getPasswordHash(id);
  if (!hash || !(await bcrypt.compare(current, hash))) throw bad('Your current password is incorrect.');
  await P.updatePassword(id, await bcrypt.hash(next, 12));
}

// ---- review details ----
const longDate = (d) => (d
  ? new Date(`${ymd(d)}T00:00:00`).toLocaleDateString('en-PH', { year: 'numeric', month: 'long', day: 'numeric' })
  : null);
const field = (label, value) => ({ label, value: value || null });
const MARRIAGE_KIND = { catholic: 'Catholic', non_catholic: 'Non-Catholic', civil: 'Civil' };
const DOC_LABEL = {
  birth_certificate: 'Birth Certificate', marriage_contract: 'Marriage Contract', no_record: 'Certificate of No Record',
  groom_baptismal: "Groom's Baptismal Certificate", groom_confirmation: "Groom's Confirmation Certificate",
  bride_baptismal: "Bride's Baptismal Certificate", bride_confirmation: "Bride's Confirmation Certificate",
  marriage_license: 'Marriage License', proof: 'Proof of payment',
};

function fieldsFor(kind, r) {
  if (kind === 'certificate') {
    const noRec = r.certificate_type.startsWith('no_record');
    let registry = '—';
    if (r.registry_record_id) registry = `Record found · Book ${r.book_no} / Page ${r.page_no} / Line ${r.line_no}`;
    else if (noRec) registry = 'Checked: no record found in the registry';
    return [
      field('Name on certificate', r.subject_name), field('Father', r.father_name), field('Mother (maiden)', r.mother_name),
      field('Date of birth', longDate(r.birth_date)), field('Place of birth', r.birth_place),
      field('Date of event', longDate(r.event_date)), field('Purpose', r.purpose),
      ...(noRec ? [field('Destination church', [r.destination_church, r.destination_city].filter(Boolean).join(', '))] : []),
      field('Format', r.format === 'digital' ? 'Digital (email)' : 'Hardcopy (pickup)'),
      field('Registry result', registry),
    ];
  }
  if (kind === 'baptism') {
    return [
      field('Child', [r.child_given, r.child_middle, r.child_surname].filter(Boolean).join(' ')),
      field('Baptism type', r.type_title),
      field('Date of birth', longDate(r.child_birth_date)), field('Place of birth', r.child_birth_place),
      field('Father', `${r.father_name} (b. ${r.father_birth_place})`), field('Mother', `${r.mother_name} (b. ${r.mother_birth_place})`),
      field(`Parents married (${MARRIAGE_KIND[r.marriage_kind] || '—'})`, r.marriage_venue),
      field('Address', r.parents_address), field('Phone', r.contact_phone),
      field('Legally married', r.married_legally ? 'Yes' : 'No'), field('Late-registered birth', r.late_birth_reg ? 'Yes' : 'No'),
    ];
  }
  if (kind === 'mass') {
    return [
      field('Intention', r.type_title), field('Person to be prayed for', r.prayed_for),
      field('Special requests', r.special_requests), field('Requestor', r.requestor_name), field('Phone', r.contact_phone),
    ];
  }
  return [
    field('Marriage type', r.marriage_type === 'special' ? 'Special Marriage' : 'Ordinary Marriage'),
    field('Groom', r.groom_name), field('Groom birth', `${longDate(r.groom_birth_date) || '—'} · ${r.groom_birth_place || '—'}`),
    field('Bride', r.bride_name), field('Bride birth', `${longDate(r.bride_birth_date) || '—'} · ${r.bride_birth_place || '—'}`),
    field('Address', r.address), field('Contact person', r.contact_name), field('Phone', r.contact_phone),
  ];
}

export async function details(kind, id) {
  const r = await P.getRow(kind, id);
  if (!r) throw bad('Request not found.', 404);
  const [files, sponsors] = await Promise.all([
    P.listFiles(kind, id),
    kind === 'baptism' ? P.listSponsors(id) : [],
  ]);
  return {
    fields: fieldsFor(kind, r),
    sponsors: sponsors.map((s) => ({ name: s.full_name, address: s.address })),
    files: files.map((f) => ({
      label: DOC_LABEL[f.doc_type] || f.doc_type, name: f.original_name,
      url: `/api/priest/files/${f.id}`, image: String(f.mime_type).startsWith('image/'),
    })),
  };
}

export async function approvedMap() {
  const out = { certificate: [], baptism: [], mass: [], marriage: [] };
  for (const r of await P.listApprovedIds()) out[r.kind]?.push(Number(r.ref_id));
  return { approved: out };
}