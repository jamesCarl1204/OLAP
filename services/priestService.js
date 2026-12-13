import bcrypt from 'bcryptjs';
import { pool } from '../config/db.js';
import * as P from '../models/priestModel.js';
import { lock as lockModule, logEvent as logModuleEvent, queueEmail } from '../models/staffModuleModel.js';
import { HttpError } from './certificateWorkflow.js';
import { runModuleAction } from './staffModuleWorkflow.js';
import { processOutbox } from './emailService.js';
import { logActivity } from '../utils/activityLog.js';
import { ymd } from '../utils/format.js';
import { text, validDate, localToday } from '../utils/validate.js';

// Certificates are handled by the staff only. The priest works on these kinds.
export const KINDS = P.PRIEST_KINDS;
const PAY_OK = ['verified', 'paid_on_pickup'];
const SIGN = '\n\nThank you!\nOUR LADY OF THE AIRWAYS PARISH';
const LABEL = { baptism: 'Baptism registration', mass: 'Mass Intention request', marriage: 'Marriage booking' };
const WHO = { baptism: (r) => r.parent_print_name, mass: (r) => r.requestor_name, marriage: (r) => r.contact_name };
const bad = (message, status = 400) => new HttpError(status, message);
const mustKind = (kind) => { if (!KINDS.includes(kind)) throw bad('Unknown request type.'); };
const longDay = (d) => new Date(`${d}T00:00:00Z`)
  .toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });
const trend = (cur, prev) => (prev > 0 ? Math.round(((cur - prev) / prev) * 1000) / 10 : null);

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
  const t = new Date();
  const first = (off) => ymd(new Date(t.getFullYear(), t.getMonth() + off, 1));
  const [m0, m1, mPrev] = [first(0), first(1), first(-1)];
  const today = ymd(t);
  const week = ymd(new Date(t.getFullYear(), t.getMonth(), t.getDate() + 7));

  const [pending, pendingCount, approved, apNow, apPrev, upcoming, activities, revenue, sched] = await Promise.all([
    P.listPending(8), P.countPending(), P.countApproved(),
    P.countApprovedBetween(m0, m1), P.countApprovedBetween(mPrev, m0),
    P.countUpcoming(), P.listActivities(6), P.revenueByMonth(), P.listSchedule(today, week),
  ]);
  const revNow = revenue[m0.slice(0, 7)] || 0;
  const revPrev = revenue[mPrev.slice(0, 7)] || 0;

  return {
    stats: {
      pending: pendingCount, approved, upcoming,
      approvedChange: trend(apNow, apPrev),
      revenue: { current: revNow, previous: revPrev, change: trend(revNow, revPrev) },
    },
    pending: pending.map(toItem),
    schedule: sched
      .filter((s) => ['baptism', 'marriage'].includes(s.kind)) // funerals will join once that module exists
      .map((s) => ({ kind: s.kind, id: s.id, reference_no: s.reference_no, status: s.status, date: ymd(s.d), time: s.t, title: s.title })),
    activities: activities.map(toActivity),
  };
}

export async function listApprovals() { return { items: (await P.listPending(200)).map(toItem) }; }

export async function listRequests() {
  const rows = await P.listAllRequests();
  return { requests: rows.map((r) => ({ ...r, priest_ok: !!Number(r.priest_ok) })) };
}

// ---- approve / reject ----
async function lockEligible(c, kind, id) {
  const r = await lockModule(c, kind, id);
  if (!r) return { r: null };
  const paid = kind === 'mass' ? r.pay_status === 'verified' : PAY_OK.includes(r.pay_status);
  return { r, ok: r.status === 'pending' && paid };
}

// b: { note?, appointment_date?, appointment_time? }
export async function approve(kind, id, userId, b = {}, ip = null) {
  mustKind(kind);
  const note = text(b.note, 500) || null;
  const date = text(b.appointment_date, 10) || null;
  const time = text(b.appointment_time, 30) || null;
  if (date || time) {
    if (!date || !time) throw bad('Set both the date and the time of the appointment.');
    if (!validDate(date) || date < localToday()) throw bad('Choose a valid appointment date.');
  }

  const c = await P.getConnection();
  let ref = '';
  try {
    await c.beginTransaction();
    const { r, ok } = await lockEligible(c, kind, id);
    if (!r) throw bad('Request not found.', 404);
    if (!(await P.needsPriest(c, kind, id))) throw bad('This request does not need the Parish Priest.', 409);
    if (await P.isPriestApproved(c, kind, id)) throw bad('This request is already approved.', 409);
    if (!ok) throw bad("This request is not waiting for the Parish Priest's approval.", 409);
    ref = r.reference_no;

    await P.insertApproval(c, kind, id, userId, { note, date, time });
    const when = date ? `${longDay(date)} at ${time}` : null;
    const msg = ['Approved by the Parish Priest.', when && `Appointment: ${when}.`, note && `Note: ${note}`].filter(Boolean).join(' ');
    await logModuleEvent(c, kind, id, userId, 'status_changed', r.status, r.status, msg);

    if (r.contact_email) {
      await queueEmail(c, kind, id, {
        toEmail: r.contact_email, key: 'priest_approved',
        subject: `Your ${LABEL[kind]} was approved (${r.reference_no})`,
        body: `Hello, ${WHO[kind](r)}!\n\nYour ${LABEL[kind]} (${r.reference_no}) has been reviewed and approved by the Parish Priest.`
          + `${when ? `\n\nAppointment with the Parish Priest: ${when}` : ''}`
          + `${note ? `\nNote from the Parish Priest: ${note}` : ''}`
          + `\n\nThe parish office will confirm the final schedule by email.${SIGN}`,
      });
    } else {
      await logModuleEvent(c, kind, id, userId, 'email_sent', null, null, 'No email address on file. Contact the requester by phone.');
    }
    await c.commit();
  } catch (e) {
    await c.rollback();
    throw e;
  } finally {
    c.release();
  }
  processOutbox().catch((e) => console.error('Outbox error', e)); // send now, not in 30s
  await logActivity(userId, 'priest_approved', { type: kind, id, ip, details: `Parish Priest approved ${ref}${date ? ` (appointment ${date} ${time})` : ''}.` });
}

// Rejecting reuses the staff workflow: request is closed, requester is emailed, event is logged. Reason is required.
export async function reject(kind, id, userId, reason, ip = null) {
  mustKind(kind);
  if (!(await P.needsPriest(pool, kind, id))) throw bad('This request does not need the Parish Priest.', 409);
  await runModuleAction(kind, id, 'reject', { reason }, userId);
  await logActivity(userId, 'priest_rejected', { type: kind, id, ip, details: `Parish Priest rejected ${kind} #${id}: ${String(reason).trim().slice(0, 300)}` });
}

// ---- calendar ----
export async function calendar(month) {
  const m = /^(\d{4})-(\d{2})$/.exec(String(month ?? ''));
  if (!m || Number(m[2]) < 1 || Number(m[2]) > 12) throw bad('Invalid month.');
  const last = new Date(Number(m[1]), Number(m[2]), 0).getDate();
  const rows = await P.listSchedule(`${m[1]}-${m[2]}-01`, `${m[1]}-${m[2]}-${String(last).padStart(2, '0')}`);
  return {
    events: rows.map((r) => ({ kind: r.kind, id: r.id, reference_no: r.reference_no, status: r.status, date: ymd(r.d), time: r.t, title: r.title })),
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
  mustKind(kind);
  const r = await P.getRow(kind, id);
  if (!r) throw bad('Request not found.', 404);
  const [files, sponsors] = await Promise.all([P.listFiles(kind, id), kind === 'baptism' ? P.listSponsors(id) : []]);
  return {
    fields: fieldsFor(kind, r),
    sponsors: sponsors.map((s) => ({ name: s.full_name, address: s.address })),
    files: files.map((f) => ({
      label: DOC_LABEL[f.doc_type] || f.doc_type, name: f.original_name,
      url: `/api/priest/files/${f.id}`, image: String(f.mime_type).startsWith('image/'),
    })),
  };
}

// For the staff screens: requests the staff may continue (priest approved, or no priest needed).
export async function approvedMap() { return { approved: await P.listClearedIds() }; }
