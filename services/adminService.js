import bcrypt from 'bcryptjs';
import * as A from '../models/adminModel.js';
import { summary } from '../models/reportModel.js';
import { retryEmail } from '../models/staffModuleModel.js';
import { HttpError } from './certificateWorkflow.js';
import { processOutbox } from './emailService.js';
import { clearSettingsCache, getAll, num, lines, sessionMinutes } from './settingService.js';
import { text, validDate, EMAIL } from '../utils/validate.js';
import { logActivity } from '../utils/activityLog.js';
import { PERMISSIONS, effective } from '../utils/permissions.js';
import { PARISH_FIELDS, GCASH_FIELDS, FEE_FIELDS, LONG_FIELDS, SESSION, ALL_KEYS } from '../utils/settingsSchema.js';

const bad = (message, status = 400) => new HttpError(status, message);
const ROLES = ['admin', 'staff', 'priest'];
const asArray = (v) => (typeof v === 'string' ? JSON.parse(v) : v) || [];

/* ---------- helpers ---------- */
function cleanPassword(v) {
  const p = String(v ?? '');
  if (p.length < 8) throw bad('The password must be at least 8 characters.');
  if (p.length > 72) throw bad('The password is too long (72 characters max).');
  return p;
}
function cleanUser(b) {
  const role = text(b?.role, 20);
  if (!ROLES.includes(role)) throw bad('Choose a valid role.');
  let name = text(b?.full_name, 255);
  if (name.length < 3) throw bad('Enter the full name.');
  if (role === 'priest') name = name.toUpperCase();
  const email = text(b?.email, 255).toLowerCase();
  if (!EMAIL.test(email)) throw bad('Enter a valid email address.');
  return { name, email, role };
}
async function mustUser(id) {
  const u = await A.findUser(id);
  if (!u) throw bad('Account not found.', 404);
  return u;
}

/* ---------- dashboard ---------- */
const PENDING = {
  certificates: ['submitted', 'payment_check', 'record_check'],
  baptisms: ['pending'], masses: ['pending'], marriages: ['pending'],
  funerals: ['submitted', 'for_physical_submission', 'under_verification', 'processing', 'pending_payment'],
};
const MODULE_LABEL = {
  certificates: 'Certificate requests', baptisms: 'Baptisms', masses: 'Mass Intentions',
  marriages: 'Marriage Bookings', funerals: 'Burial & Mortuary',
};

export async function dashboard() {
  const [users, pendingAccounts, accountRequests, recent, report, revenue, failedEmails] = await Promise.all([
    A.userStats(), A.countPendingAccountRequests(), A.listPendingAccountRequests(5),
    A.listLogs({ limit: 8 }), summary(), A.revenueThisMonth(), A.countFailedEmails(),
  ]);
  const requests = Object.keys(PENDING).map((k) => {
    const o = report.byModule[k] || {};
    return {
      key: k, label: MODULE_LABEL[k],
      total: Object.values(o).reduce((t, n) => t + n, 0),
      pending: PENDING[k].reduce((t, s) => t + (o[s] || 0), 0),
    };
  });
  return {
    stats: {
      ...users, pendingAccounts, failedEmails, revenue,
      totalRequests: requests.reduce((t, r) => t + r.total, 0),
      pendingRequests: requests.reduce((t, r) => t + r.pending, 0),
    },
    requests, accountRequests, activities: recent.rows,
  };
}

/* ---------- users ---------- */
export async function listUsers() { return { users: await A.listUsers() }; }

export async function createUser(b, actor, ip) {
  const u = cleanUser(b);
  const password = cleanPassword(b?.password);
  if (await A.emailTaken(u.email)) throw bad('That email is already used by another account.', 409);
  const id = await A.insertUser({ ...u, hash: await bcrypt.hash(password, 12) });
  await logActivity(actor, 'user_created', { type: 'user', id, ip, details: `Created ${u.role} account ${u.email}.` });
  return { id };
}

export async function updateUser(id, b, actor, ip) {
  const cur = await mustUser(id);
  const u = cleanUser(b);
  if (id === actor && u.role !== cur.role) throw bad('You cannot change your own role.', 409);
  if (cur.role === 'admin' && u.role !== 'admin' && cur.is_active && !(await A.countOtherActiveAdmins(id)))
    throw bad('At least one active Admin account must remain.', 409);
  if (await A.emailTaken(u.email, id)) throw bad('That email is already used by another account.', 409);
  await A.updateUser(id, u);
  const changes = [];
  if (cur.role !== u.role) changes.push(`role ${cur.role} → ${u.role}`);
  if (cur.email !== u.email) changes.push(`email ${cur.email} → ${u.email}`);
  if (cur.full_name !== u.name) changes.push('name changed');
  await logActivity(actor, 'user_updated', { type: 'user', id, ip, details: `Updated ${u.email}${changes.length ? `: ${changes.join(', ')}` : ''}.` });
}

export async function setUserActive(id, active, actor, ip) {
  const cur = await mustUser(id);
  if (!active) {
    if (id === actor) throw bad('You cannot deactivate your own account.', 409);
    if (cur.role === 'admin' && cur.is_active && !(await A.countOtherActiveAdmins(id)))
      throw bad('At least one active Admin account must remain.', 409);
  }
  await A.setActive(id, active);
  await logActivity(actor, active ? 'user_activated' : 'user_deactivated', { type: 'user', id, ip, details: `${active ? 'Activated' : 'Deactivated'} ${cur.email}.` });
}

export async function resetPassword(id, b, actor, ip) {
  const cur = await mustUser(id);
  await A.setPassword(id, await bcrypt.hash(cleanPassword(b?.password), 12));
  await logActivity(actor, 'password_reset', { type: 'user', id, ip, details: `Password reset for ${cur.email}.` });
}

/* ---------- account requests ---------- */
export async function listAccountRequests() { return { requests: await A.listAccountRequests() }; }

export async function submitAccountRequest(b) {
  const name = text(b?.full_name, 255);
  const email = text(b?.email, 255).toLowerCase();
  const role = ['staff', 'priest'].includes(b?.role) ? b.role : 'staff';
  if (name.length < 3) throw bad('Enter your full name.');
  if (!EMAIL.test(email)) throw bad('Enter a valid email address.');
  if (await A.emailTaken(email)) throw bad('An account with this email already exists.', 409);
  if (await A.pendingRequestExists(email)) throw bad('A request for this email is already pending.', 409);
  await A.insertAccountRequest({ name, email, role, message: text(b?.message, 500) || null });
}

export async function approveAccountRequest(id, b, actor, ip) {
  const r = await A.findAccountRequest(id);
  if (!r) throw bad('Request not found.', 404);
  if (r.status !== 'pending') throw bad('This request was already reviewed.', 409);
  const created = await createUser({ full_name: r.full_name, email: r.email, role: b?.role || r.role_requested, password: b?.password }, actor, ip);
  await A.reviewAccountRequest(id, 'approved', actor);
  await logActivity(actor, 'account_request_approved', { type: 'account_request', id, ip, details: `Approved account request of ${r.email}.` });
  return created;
}

export async function rejectAccountRequest(id, b, actor, ip) {
  const r = await A.findAccountRequest(id);
  if (!r) throw bad('Request not found.', 404);
  if (r.status !== 'pending') throw bad('This request was already reviewed.', 409);
  const why = text(b?.reason, 500);
  if (why.length < 3) throw bad('Enter a reason.');
  await A.reviewAccountRequest(id, 'rejected', actor, why);
  await logActivity(actor, 'account_request_rejected', { type: 'account_request', id, ip, details: `Rejected account request of ${r.email}: ${why}` });
}

/* ---------- roles & permissions ---------- */
export async function getPermissions() {
  const rows = await A.listPermissionRows();
  return { permissions: PERMISSIONS, roles: { staff: effective('staff', rows), priest: effective('priest', rows) } };
}
export async function setPermission(b, actor, ip) {
  const role = text(b?.role, 20);
  const permission = text(b?.permission, 60);
  if (!['staff', 'priest'].includes(role)) throw bad('Admin permissions cannot be changed.');
  if (!PERMISSIONS.some((p) => p.key === permission)) throw bad('Unknown permission.');
  const allowed = b?.allowed === true;
  await A.upsertPermission(role, permission, allowed);
  await logActivity(actor, 'permission_changed', { type: 'role', id: role, ip, details: `${allowed ? 'Granted' : 'Revoked'} "${permission}" for ${role}.` });
}

/* ---------- system settings ---------- */
export async function getSettings() {
  const [stored, types] = await Promise.all([A.getSettings(ALL_KEYS), A.listBaptismTypes()]);
  const values = { ...stored };
  for (const f of FEE_FIELDS) values[f.key] = String(num(stored[f.key], f.def));
  values[SESSION.key] = String(await sessionMinutes());
  return {
    schema: { parish: PARISH_FIELDS, gcash: GCASH_FIELDS, fees: FEE_FIELDS, long: LONG_FIELDS, session: SESSION },
    values,
    baptismTypes: types.map((t) => ({
      code: t.code, title: t.title, base: Number(t.base_fee), stipend: Number(t.stipend),
      weekdays: asArray(t.weekdays), times: asArray(t.times),
    })),
  };
}

const short = (v) => { const s = String(v ?? ''); return s.length > 40 ? `${s.slice(0, 40)}…` : s || '(empty)'; };

export async function updateSettings(b, actor, ip) {
  const input = b?.values || {};
  const current = await A.getSettings(ALL_KEYS);
  const next = {};

  for (const f of [...PARISH_FIELDS, ...GCASH_FIELDS]) {
    if (!(f.key in input)) continue;
    const v = text(input[f.key], 255);
    if (f.type === 'email' && v && !EMAIL.test(v)) throw bad('Enter a valid parish email.');
    next[f.key] = v;
  }
  for (const f of FEE_FIELDS) {
    if (!(f.key in input)) continue;
    const n = Number(input[f.key]);
    if (!Number.isFinite(n) || n < 0 || n > 1000000) throw bad(`Enter a valid amount for "${f.label}".`);
    next[f.key] = String(n);
  }
  for (const f of LONG_FIELDS) {
    if (!(f.key in input)) continue;
    const v = String(input[f.key] ?? '').replace(/\r/g, '').trim().slice(0, f.max);
    if (f.key === 'blocked_dates') {
      const wrong = lines(v).find((d) => !validDate(d));
      if (wrong) throw bad(`"${wrong}" is not a valid date. Use YYYY-MM-DD.`);
    }
    next[f.key] = v;
  }
  if (SESSION.key in input) {
    const n = Math.round(Number(input[SESSION.key]));
    if (!(n >= SESSION.min && n <= SESSION.max)) throw bad(`Session timeout must be ${SESSION.min} to ${SESSION.max} minutes.`);
    next[SESSION.key] = String(n);
  }

  // baptism types: fees, weekdays, and times
  const types = await A.listBaptismTypes();
  const byCode = Object.fromEntries(types.map((t) => [t.code, t]));
  const typeWrites = [];
  const changed = [];
  for (const t of b?.baptismTypes || []) {
    const cur = byCode[t.code];
    if (!cur) continue;
    const base = Number(t.base);
    const stipend = Number(t.stipend);
    const weekdays = [...new Set((t.weekdays || []).map(Number))].filter((d) => Number.isInteger(d) && d >= 0 && d <= 6).sort();
    const times = [...new Set((t.times || []).map((x) => text(x, 20)).filter(Boolean))].slice(0, 10);
    if (!(base >= 0 && base <= 1000000) || !(stipend >= 0 && stipend <= 1000000)) throw bad(`Enter valid fees for ${cur.title}.`);
    if (!weekdays.length || !times.length) throw bad(`${cur.title}: choose at least one day and one time.`);
    if (Number(cur.base_fee) !== base) changed.push(`${cur.title} fee: ${cur.base_fee} → ${base}`);
    if (Number(cur.stipend) !== stipend) changed.push(`${cur.title} stipend: ${cur.stipend} → ${stipend}`);
    if (JSON.stringify(asArray(cur.weekdays)) !== JSON.stringify(weekdays) || JSON.stringify(asArray(cur.times)) !== JSON.stringify(times))
      changed.push(`${cur.title} schedule`);
    typeWrites.push([cur.code, { base, stipend, weekdays, times }]);
  }

  const LONG = LONG_FIELDS.map((f) => f.key);
  for (const [key, value] of Object.entries(next)) {
    if ((current[key] ?? '') === value) continue;
    await A.setSetting(key, value);
    changed.push(LONG.includes(key) ? `${key} updated` : `${key}: ${short(current[key])} → ${short(value)}`);
  }
  for (const [code, v] of typeWrites) await A.updateBaptismType(code, v);

  clearSettingsCache();
  if (changed.length) await logActivity(actor, 'settings_updated', { type: 'settings', ip, details: `Changed: ${changed.join('; ')}.` });
  return getSettings();
}

/* ---------- activity logs ---------- */
function logFilters(q) {
  const from = text(q.from, 10);
  const to = text(q.to, 10);
  if ((from && !validDate(from)) || (to && !validDate(to))) throw bad('Choose a valid date range.');
  if (from && to && from > to) throw bad('The "From" date must not be later than the "To" date.');
  const user = Number(q.user);
  return { q: text(q.q, 100), action: text(q.action, 60), user: Number.isInteger(user) && user > 0 ? user : null, from: from || null, to: to || null };
}

export async function listLogs(q) {
  const size = 50;
  const page = Math.max(1, Number(q.page) || 1);
  const [data, actions, users] = await Promise.all([
    A.listLogs({ ...logFilters(q), limit: size, offset: (page - 1) * size }), A.logActions(), A.logUsers(),
  ]);
  return { ...data, actions, users, page, size };
}

export async function logsForExport(q, actor, ip) {
  const f = logFilters(q);
  const [{ rows, total }, u] = await Promise.all([A.listLogs({ ...f, limit: 2000 }), f.user ? A.findUser(f.user) : null]);
  await logActivity(actor, 'logs_exported', { type: 'activity_log', ip, details: `Exported ${rows.length} log entries to PDF.` });
  return { rows, total, filters: { ...f, userName: u?.full_name || null } };
}

/* ---------- email outbox ---------- */
export async function listEmails(q) {
  const status = ['sent', 'failed', 'queued'].includes(q.status) ? q.status : '';
  const [emails, counts] = await Promise.all([A.listEmails({ status, q: text(q.q, 100) }), A.emailCounts()]);
  return { emails, counts };
}

// Resend: add the email back to the queue, send it immediately, then return its updated status.
export async function resendEmail(id, actor, ip) {
  const e = await A.findEmail(id);
  if (!e) throw bad('Email not found.', 404);
  if (e.status !== 'failed') throw bad('Only failed emails can be resent.', 409);
  if (!(await retryEmail(id))) throw bad('This email can no longer be resent.', 409);
  await processOutbox();
  const email = await A.findEmail(id);
  await logActivity(actor, 'email_resent', { type: 'email', id, ip, details: `Resent email to ${e.to_email}: now ${email.status}.` });
  return { email };
}

export { getAll as _settingsCache };