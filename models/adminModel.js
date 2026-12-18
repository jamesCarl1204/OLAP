import { pool } from '../config/db.js';

export const getConnection = () => pool.getConnection();
const like = (q) => `%${String(q).replace(/[\\%_]/g, '\\$&')}%`;

/* ---------------- users ---------------- */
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
            COALESCE(SUM(role = 'admin' AND is_active = 1), 0) AS admins_active,
            COALESCE(SUM(last_login_at IS NULL), 0) AS never_logged_in
     FROM users`);
  return {
    total: Number(r.total), active: Number(r.active), inactive: Number(r.total) - Number(r.active),
    admins_active: Number(r.admins_active), never_logged_in: Number(r.never_logged_in),
  };
}
export async function recentLogins(limit = 5) {
  const [rows] = await pool.query(
    'SELECT id, full_name, role, last_login_at FROM users WHERE last_login_at IS NOT NULL ORDER BY last_login_at DESC LIMIT ?', [limit]);
  return rows;
}

/* ---------------- activity logs ---------------- */
export async function listLogs({ q, action, limit = 50, offset = 0 }) {
  const where = []; const args = [];
  if (action) { where.push('l.action = ?'); args.push(action); }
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
export async function countLogsSince(hours, action = null) {
  const [[r]] = await pool.query(
    `SELECT COUNT(*) AS n FROM activity_logs WHERE created_at >= DATE_SUB(NOW(), INTERVAL ? HOUR) ${action ? 'AND action = ?' : ''}`,
    action ? [hours, action] : [hours]);
  return Number(r.n);
}

/* ---------------- permissions ---------------- */
export async function listPermissionRows() {
  const [rows] = await pool.query('SELECT role, permission, allowed FROM role_permissions');
  return rows;
}
export const upsertPermission = (role, permission, allowed) =>
  pool.query(
    'INSERT INTO role_permissions (role, permission, allowed) VALUES (?,?,?) ON DUPLICATE KEY UPDATE allowed = VALUES(allowed)',
    [role, permission, allowed ? 1 : 0]);

/* ---------------- account requests ---------------- */
export async function listAccountRequests() {
  const [rows] = await pool.query(
    `SELECT r.*, u.full_name AS reviewer FROM account_requests r LEFT JOIN users u ON u.id = r.reviewed_by
     ORDER BY (r.status = 'pending') DESC, r.created_at DESC LIMIT 200`);
  return rows;
}
export async function countPendingRequests() {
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

/* ---------------- settings ---------------- */
export async function getSettings(keys) {
  const [rows] = await pool.query('SELECT `key`, `value` FROM settings WHERE `key` IN (?)', [keys]);
  return Object.fromEntries(rows.map((r) => [r.key, r.value]));
}
export async function setSetting(key, value) {
  const [[hit]] = await pool.query('SELECT 1 AS x FROM settings WHERE `key` = ? LIMIT 1', [key]);
  if (hit) await pool.query('UPDATE settings SET `value` = ? WHERE `key` = ?', [value, key]);
  else await pool.query('INSERT INTO settings (`key`, `value`) VALUES (?, ?)', [key, value]);
}

/* ---------------- backups / database ---------------- */
// Constant list only, never user input.
export const BACKUP_TABLES = [
  'users', 'settings', 'role_permissions', 'account_requests', 'activity_logs',
  'certificate_requests', 'issued_certificates', 'registry_records',
  'baptism_types', 'baptism_registrations', 'baptism_sponsors', 'baptism_documents',
  'mass_intention_types', 'mass_intentions', 'marriage_bookings', 'marriage_documents',
  'payments', 'files', 'request_events', 'email_outbox', 'priest_approvals', 'reference_counters',
    'funeral_requests', 'sms_outbox',
];

export async function exportTable(table) {
  const [rows] = await pool.query(`SELECT * FROM \`${table}\``);
  if (table === 'users') return rows.map(({ password_hash, ...rest }) => rest); // never export password hashes
  return rows;
}
export async function tableSizes() {
  const [rows] = await pool.query(
    `SELECT table_name AS name, table_rows AS row_count, (data_length + index_length) AS bytes
     FROM information_schema.tables WHERE table_schema = DATABASE() ORDER BY bytes DESC`);
  return rows.map((r) => ({ name: r.name, rows: Number(r.row_count || 0), bytes: Number(r.bytes || 0) }));
}
export async function listBackups() {
  const [rows] = await pool.query(
    `SELECT b.id, b.status, b.storage_key, b.size_bytes, b.tables_count, b.error, b.created_at, u.full_name AS created_by
     FROM backup_logs b LEFT JOIN users u ON u.id = b.created_by ORDER BY b.id DESC LIMIT 30`);
  return rows;
}
export async function insertBackup(userId) {
  const [r] = await pool.query("INSERT INTO backup_logs (status, created_by) VALUES ('running', ?)", [userId]);
  return r.insertId;
}
export const finishBackup = (id, { status, key = null, size = null, tables = null, error = null }) =>
  pool.query('UPDATE backup_logs SET status = ?, storage_key = ?, size_bytes = ?, tables_count = ?, error = ? WHERE id = ?',
    [status, key, size, tables, error ? String(error).slice(0, 500) : null, id]);
export async function findBackup(id) {
  const [[b]] = await pool.query("SELECT id, storage_key FROM backup_logs WHERE id = ? AND status = 'done' LIMIT 1", [id]);
  return b || null;
}
export async function lastDoneBackup() {
  const [[b]] = await pool.query("SELECT created_at FROM backup_logs WHERE status = 'done' ORDER BY id DESC LIMIT 1");
  return b || null;
}
