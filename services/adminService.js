import bcrypt from 'bcryptjs';
import * as A from '../models/adminModel.js';
import { summary } from '../models/reportModel.js';
import { HttpError } from './certificateWorkflow.js';
import { putBuffer } from './fileStorage.js';
import { text, EMAIL } from '../utils/validate.js';
import { logActivity } from '../utils/activityLog.js';
import { PERMISSIONS, effective } from '../utils/permissions.js';

const bad = (message, status = 400) => new HttpError(status, message);
const ROLES = ['admin', 'staff', 'priest'];

/* ---------------- helpers ---------------- */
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
  if (role === 'priest') name = name.toUpperCase(); // same as the priest profile page
  const email = text(b?.email, 255).toLowerCase();
  if (!EMAIL.test(email)) throw bad('Enter a valid email address.');
  return { name, email, role };
}
async function mustUser(id) {
  const u = await A.findUser(id);
  if (!u) throw bad('Account not found.', 404);
  return u;
}

/* ---------------- dashboard ---------------- */
const PENDING = {
  certificates: ['submitted', 'payment_check', 'record_check'],
  baptisms: ['pending'], masses: ['pending'], marriages: ['pending'],
};
const MODULE_LABEL = { certificates: 'Certificate requests', baptisms: 'Baptisms', masses: 'Mass Intentions', marriages: 'Marriage Bookings' };

export async function dashboard() {
  const [users, pendingRequests, activity24, recent, report] = await Promise.all([
    A.userStats(), A.countPendingRequests(), A.countLogsSince(24), A.listLogs({ limit: 8 }), summary(),
  ]);
  const requests = Object.keys(PENDING).map((k) => {
    const o = report.byModule[k] || {};
    return {
      key: k, label: MODULE_LABEL[k],
      total: Object.values(o).reduce((t, n) => t + n, 0),
      pending: PENDING[k].reduce((t, s) => t + (o[s] || 0), 0),
    };
  });
  return { stats: { ...users, pendingRequests, activity24 }, requests, activities: recent.rows };
}

/* ---------------- users ---------------- */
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

/* ---------------- account requests ---------------- */
export async function listAccountRequests() { return { requests: await A.listAccountRequests() }; }

// Public (no login): someone asks for an account.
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

/* ---------------- roles & permissions ---------------- */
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

/* ---------------- system settings ---------------- */
export const SETTING_FIELDS = [
  { key: 'parish_name', label: 'Parish name' },
  { key: 'parish_priest', label: 'Parish priest (signs certificates)', hint: 'Used on newly generated certificates.' },
  { key: 'parish_address', label: 'Parish address' },
  { key: 'parish_email', label: 'Parish email', type: 'email' },
  { key: 'parish_phone', label: 'Telephone / mobile' },
  { key: 'office_hours', label: 'Parish office hours' },
  { key: 'gcash_number', label: 'Official GCash number' },
  { key: 'gcash_name', label: 'Official GCash account name' },
];

export async function getSettings() {
  return { fields: SETTING_FIELDS, values: await A.getSettings(SETTING_FIELDS.map((f) => f.key)) };
}

export async function updateSettings(b, actor, ip) {
  const input = b?.values || {};
  const current = await A.getSettings(SETTING_FIELDS.map((f) => f.key));
  const changed = [];
  for (const f of SETTING_FIELDS) {
    if (!(f.key in input)) continue;
    const value = text(input[f.key], 255);
    if (f.key === 'parish_email' && value && !EMAIL.test(value)) throw bad('Enter a valid parish email.');
    if ((current[f.key] ?? '') === value) continue;
    await A.setSetting(f.key, value);
    changed.push(f.key);
  }
  if (changed.length) await logActivity(actor, 'settings_updated', { type: 'settings', ip, details: `Changed: ${changed.join(', ')}.` });
  return getSettings();
}

/* ---------------- logs ---------------- */
export async function listLogs(q) {
  const size = 50;
  const page = Math.max(1, Number(q.page) || 1);
  const [data, actions] = await Promise.all([
    A.listLogs({ q: text(q.q, 100), action: text(q.action, 60), limit: size, offset: (page - 1) * size }),
    A.logActions(),
  ]);
  return { ...data, actions, page, size };
}

/* ---------------- backup & security ---------------- */
export async function security() {
  const [stats, failed24, logins24, recent, last, tables, backups] = await Promise.all([
    A.userStats(), A.countLogsSince(24, 'login_failed'), A.countLogsSince(24, 'login'),
    A.recentLogins(5), A.lastDoneBackup(), A.tableSizes(), A.listBackups(),
  ]);
  const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const checks = [
    { label: 'JWT secret is long enough (32+ characters)', ok: (process.env.JWT_SECRET || '').length >= 32 },
    { label: 'Server runs in production mode (secure cookies)', ok: process.env.NODE_ENV === 'production' },
    { label: 'File / backup storage is configured', ok: !!(process.env.B2_BUCKET && process.env.B2_KEY_ID) },
    { label: 'Email service is configured', ok: !!process.env.BREVO_API_KEY },
    { label: 'At least 2 active Admin accounts', ok: stats.admins_active >= 2 },
    { label: 'A backup was made in the last 7 days', ok: !!last && new Date(last.created_at).getTime() > weekAgo },
  ];
  return {
    checks,
    stats: { ...stats, failed24, logins24 },
    recentLogins: recent,
    database: { tables, totalBytes: tables.reduce((t, x) => t + x.bytes, 0) },
    backups,
  };
}

// Logical backup: every table as JSON (password hashes are left out). Stored in the private bucket.
export async function createBackup(actor, ip) {
  const logId = await A.insertBackup(actor);
  try {
    const data = {}; const skipped = [];
    for (const t of A.BACKUP_TABLES) {
      try { data[t] = await A.exportTable(t); } catch { skipped.push(t); }
    }
    const body = Buffer.from(JSON.stringify({ created_at: new Date().toISOString(), skipped, tables: data }));
    const key = `backups/olap-backup-${new Date().toISOString().replace(/[:.]/g, '-')}.json`;
    await putBuffer(key, body, 'application/json');
    await A.finishBackup(logId, { status: 'done', key, size: body.length, tables: Object.keys(data).length });
    await logActivity(actor, 'backup_created', { type: 'backup', id: logId, ip, details: `Backup created (${Object.keys(data).length} tables).` });
    return { id: logId };
  } catch (e) {
    console.error('Backup failed', e);
    await A.finishBackup(logId, { status: 'failed', error: e.message });
    throw bad('The backup failed. Check the server logs.', 500);
  }
}

export async function getBackupFile(id, actor, ip) {
  const b = await A.findBackup(id);
  if (!b) throw bad('Backup not found.', 404);
  await logActivity(actor, 'backup_downloaded', { type: 'backup', id, ip, details: `Downloaded backup #${id}.` });
  return b;
}
