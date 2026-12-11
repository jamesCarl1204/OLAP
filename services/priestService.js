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