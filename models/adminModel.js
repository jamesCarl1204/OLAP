import { pool } from '../config/db.js';

const like = (q) => `%${String(q).replace(/[\\%_]/g, '\\$&')}%`;

/* ---------- users ---------- */
const USER_COLS = 'id, full_name, email, role, is_active, last_login_at';
export async function listUsers() {
  const [rows] = await pool.query(`SELECT ${USER_COLS} FROM users ORDER BY is_active DESC, full_name`);
  return rows;
}
export async function findUser(id) {
  const [[u]] = await pool.query(`SELECT ${USER_COLS} FROM users WHERE id = ? LIMIT 1`, [id]);
  return u || null;
}
export async function emailTaken(email, exceptId = 0) {
  const [[r]] = await pool.query('SELECT id FROM users WHERE email = ? AND id <> ? LIMIT 1', [email, exceptId]);
  return !!r;
}
export async function insertUser({ name, email, hash, role }) {
  const [r] = await pool.query(
    'INSERT INTO users (full_name, email, password_hash, role, is_active) VALUES (?,?,?,?,1)', [name, email, hash, role]);
  return r.insertId;
}
export const updateUser = (id, u) =>
  pool.query('UPDATE users SET full_name = ?, email = ?, role = ? WHERE id = ?', [u.name, u.email, u.role, id]);
export const setActive = (id, active) => pool.query('UPDATE users SET is_active = ? WHERE id = ?', [active ? 1 : 0, id]);
export const setPassword = (id, hash) => pool.query('UPDATE users SET password_hash = ? WHERE id = ?', [hash, id]);
export async function countOtherActiveAdmins(exceptId) {
  const [[r]] = await pool.query("SELECT COUNT(*) AS n FROM users WHERE role = 'admin' AND is_active = 1 AND id <> ?", [exceptId]);
  return Number(r.n);
}
export async function userStats() {
  const [[r]] = await pool.query(
    `SELECT COUNT(*) AS total, COALESCE(SUM(is_active = 1), 0) AS active,
            COALESCE(SUM(role = 'admin' AND is_active = 1), 0) AS admins_active
     FROM users`);
  return { total: Number(r.total), active: Number(r.active), inactive: Number(r.total) - Number(r.active), admins_active: Number(r.admins_active) };
}

/* ---------- activity logs (read + insert only; no update/delete) ---------- */
export async function listLogs({ q, action, user, from, to, limit = 50, offset = 0 }) {
  const where = []; const args = [];
  if (action) { where.push('l.action = ?'); args.push(action); }
  if (user) { where.push('l.actor_user_id = ?'); args.push(user); }
  if (from) { where.push('l.created_at >= ?'); args.push(from); }
  if (to) { where.push('l.created_at < DATE_ADD(?, INTERVAL 1 DAY)'); args.push(to); }
  if (q) { where.push('(l.details LIKE ? OR u.full_name LIKE ? OR l.target_id LIKE ?)'); args.push(like(q), like(q), like(q)); }
  const base = `FROM activity_logs l LEFT JOIN users u ON u.id = l.actor_user_id ${where.length ? `WHERE ${where.join(' AND ')}` : ''}`;
  const [rows] = await pool.query(
    `SELECT l.id, l.action, l.target_type, l.target_id, l.details, l.ip, l.created_at, u.full_name AS actor, u.role AS actor_role
     ${base} ORDER BY l.id DESC LIMIT ? OFFSET ?`, [...args, limit, offset]);
  const [[c]] = await pool.query(`SELECT COUNT(*) AS n ${base}`, args);
  return { rows, total: Number(c.n) };
}
export async function logActions() {
  const [rows] = await pool.query('SELECT DISTINCT action FROM activity_logs ORDER BY action');
  return rows.map((r) => r.action);
}
export async function logUsers() {
  const [rows] = await pool.query(
    'SELECT DISTINCT u.id, u.full_name FROM activity_logs l JOIN users u ON u.id = l.actor_user_id ORDER BY u.full_name');
  return rows;
}

/* ---------- permissions ---------- */
export async function listPermissionRows() {
  const [rows] = await pool.query('SELECT role, permission, allowed FROM role_permissions');
  return rows;
}
export const upsertPermission = (role, permission, allowed) =>
  pool.query(
    'INSERT INTO role_permissions (role, permission, allowed) VALUES (?,?,?) ON DUPLICATE KEY UPDATE allowed = VALUES(allowed)',
    [role, permission, allowed ? 1 : 0]);

/* ---------- account requests ---------- */
export async function listAccountRequests() {
  const [rows] = await pool.query(
    `SELECT r.*, u.full_name AS reviewer FROM account_requests r LEFT JOIN users u ON u.id = r.reviewed_by
     ORDER BY (r.status = 'pending') DESC, r.created_at DESC LIMIT 200`);
  return rows;
}
export async function listPendingAccountRequests(limit = 5) {
  const [rows] = await pool.query(
    "SELECT * FROM account_requests WHERE status = 'pending' ORDER BY created_at DESC LIMIT ?", [limit]);
  return rows;
}
export async function countPendingAccountRequests() {
  const [[r]] = await pool.query("SELECT COUNT(*) AS n FROM account_requests WHERE status = 'pending'");
  return Number(r.n);
}
export async function findAccountRequest(id) {
  const [[r]] = await pool.query('SELECT * FROM account_requests WHERE id = ? LIMIT 1', [id]);
  return r || null;
}
export async function pendingRequestExists(email) {
  const [[r]] = await pool.query("SELECT id FROM account_requests WHERE email = ? AND status = 'pending' LIMIT 1", [email]);
  return !!r;
}
export const insertAccountRequest = ({ name, email, role, message }) =>
  pool.query('INSERT INTO account_requests (full_name, email, role_requested, message) VALUES (?,?,?,?)', [name, email, role, message]);
export const reviewAccountRequest = (id, status, userId, reason = null) =>
  pool.query('UPDATE account_requests SET status = ?, reviewed_by = ?, reviewed_at = NOW(), reject_reason = ? WHERE id = ?',
    [status, userId, reason, id]);

/* ---------- settings ---------- */
export async function getSettings(keys) {
  const [rows] = await pool.query('SELECT `key`, `value` FROM settings WHERE `key` IN (?)', [keys]);
  return Object.fromEntries(rows.map((r) => [r.key, r.value]));
}
export async function setSetting(key, value) {
  const [[hit]] = await pool.query('SELECT 1 AS x FROM settings WHERE `key` = ? LIMIT 1', [key]);
  if (hit) await pool.query('UPDATE settings SET `value` = ? WHERE `key` = ?', [value, key]);
  else await pool.query('INSERT INTO settings (`key`, `value`) VALUES (?, ?)', [key, value]);
}

/* ---------- baptism types (fees, weekdays, and times) ---------- */
export async function listBaptismTypes() {
  const [rows] = await pool.query(
    'SELECT id, code, title, weekdays, times, base_fee, stipend, free_sponsors, max_age FROM baptism_types WHERE is_active = 1 ORDER BY id');
  return rows;
}
export const updateBaptismType = (code, { base, stipend, weekdays, times }) =>
  pool.query('UPDATE baptism_types SET base_fee = ?, stipend = ?, weekdays = ?, times = ? WHERE code = ?',
    [base, stipend, JSON.stringify(weekdays), JSON.stringify(times), code]);

/* ---------- dashboard numbers ---------- */
export async function revenueThisMonth() {
  const [[r]] = await pool.query(
    "SELECT COALESCE(SUM(amount), 0) AS total FROM payments WHERE status = 'verified' AND verified_at >= DATE_FORMAT(CURDATE(), '%Y-%m-01')");
  return Number(r.total);
}
export async function countFailedEmails() {
  const [[r]] = await pool.query("SELECT COUNT(*) AS n FROM email_outbox WHERE status = 'failed'");
  return Number(r.n);
}

/* ---------- email outbox ---------- */
const EMAIL_SELECT = `SELECT o.id, o.to_email, o.template_key, o.subject, o.status, o.attempts, o.last_error, o.queued_at, o.sent_at,
    COALESCE(c.reference_no, b.reference_no, m.reference_no, f.reference_no) AS reference_no
  FROM email_outbox o
  LEFT JOIN certificate_requests c ON c.id = o.request_id
  LEFT JOIN baptism_registrations b ON b.id = o.baptism_id
  LEFT JOIN mass_intentions m ON m.id = o.mass_id
  LEFT JOIN funeral_requests f ON f.id = o.funeral_id`;
export async function listEmails({ status, q, limit = 500 }) {
  const where = []; const args = [];
  if (status) { where.push('o.status = ?'); args.push(status); }
  if (q) { where.push('(o.to_email LIKE ? OR o.subject LIKE ?)'); args.push(like(q), like(q)); }
  const [rows] = await pool.query(
    `${EMAIL_SELECT} ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY o.queued_at DESC, o.id DESC LIMIT ?`, [...args, limit]);
  return rows;
}
export async function findEmail(id) {
  const [[r]] = await pool.query(`${EMAIL_SELECT} WHERE o.id = ? LIMIT 1`, [id]);
  return r || null;
}
export async function emailCounts() {
  const [rows] = await pool.query('SELECT status, COUNT(*) AS n FROM email_outbox GROUP BY status');
  return Object.fromEntries(rows.map((r) => [r.status, Number(r.n)]));
}