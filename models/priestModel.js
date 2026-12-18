import { pool } from '../config/db.js';

export const getConnection = () => pool.getConnection();

// ---- WHICH REQUESTS NEED THE PARISH PRIEST (edit here only) ----
// codes: only these type codes need the priest. null = every request of that kind.
const RULES = {
  baptism:  { table: 'baptism_registrations', types: 'baptism_types',        fk: 'baptism_type_id', codes: ['special'] },
  mass:     { table: 'mass_intentions',       types: 'mass_intention_types', fk: 'mass_type_id',    codes: ['special'] },
};
export const PRIEST_KINDS = Object.keys(RULES);

// Constants only, never user input.
const inCodes = (kind) => (RULES[kind].codes ? `AND t.code IN (${RULES[kind].codes.map((c) => `'${c}'`).join(',')})` : '');
const notInCodes = (kind) => `t.code NOT IN (${RULES[kind].codes.map((c) => `'${c}'`).join(',')})`;

export async function needsPriest(c, kind, id) {
  const rule = RULES[kind];
  if (!rule) return false;
  if (!rule.codes) return true;
  const [[r]] = await c.query(
    `SELECT t.code FROM ${rule.table} x JOIN ${rule.types} t ON t.id = x.${rule.fk} WHERE x.id = ?`, [id]);
  return !!r && rule.codes.includes(r.code);
}

// ---- approvals ----
export async function isPriestApproved(c, kind, id) {
  const [[a]] = await c.query('SELECT id FROM priest_approvals WHERE kind = ? AND ref_id = ? LIMIT 1', [kind, id]);
  return !!a;
}
// Staff may continue when the priest approved it OR the request never needed the priest.
export async function isCleared(c, kind, id) {
  return !(await needsPriest(c, kind, id)) || isPriestApproved(c, kind, id);
}

export const insertApproval = (c, kind, id, userId, { note, date, time }) =>
  c.query(
    `INSERT INTO priest_approvals (kind, ref_id, approved_by, note, appointment_date, appointment_time, approved_at)
     VALUES (?,?,?,?,?,?,NOW())`, [kind, id, userId, note, date, time]);

const notApproved = (kind, alias) =>
  `NOT EXISTS (SELECT 1 FROM priest_approvals a WHERE a.kind = '${kind}' AND a.ref_id = ${alias}.id)`;

// Waiting for the priest: staff already checked the payment, request is still pending.
const PENDING_SQL = `
  SELECT 'baptism' AS kind, b.id, b.reference_no, t.code AS sub_type, t.title AS detail,
         b.parent_print_name AS requester, CONCAT_WS(' ', b.child_given, b.child_middle, b.child_surname) AS subject,
         b.contact_email AS email,
         COALESCE(b.confirmed_date, b.requested_date) AS sched_date, COALESCE(b.confirmed_time, b.requested_time) AS sched_time,
         b.fee_total AS fee, p.method AS pay_method, p.status AS pay_status, b.submitted_at
  FROM baptism_registrations b
  JOIN baptism_types t ON t.id = b.baptism_type_id
  JOIN payments p ON p.baptism_id = b.id
  WHERE b.status = 'pending' AND p.status IN ('verified', 'paid_on_pickup') AND ${notApproved('baptism', 'b')} ${inCodes('baptism')}
  UNION ALL
  SELECT 'mass', m.id, m.reference_no, t.code, t.title,
         m.requestor_name, m.prayed_for, m.contact_email,
         COALESCE(m.confirmed_date, m.requested_date), COALESCE(m.confirmed_time, m.requested_time), p.amount,
         p.method, p.status, m.submitted_at
  FROM mass_intentions m
  JOIN mass_intention_types t ON t.id = m.mass_type_id
  JOIN payments p ON p.mass_id = m.id
  WHERE m.status = 'pending' AND p.status = 'verified' AND ${notApproved('mass', 'm')} ${inCodes('mass')}
  UNION ALL
  SELECT 'marriage', w.id, w.reference_no, w.marriage_type, w.marriage_type,
         w.contact_name, CONCAT(w.groom_name, ' & ', w.bride_name), w.contact_email,
         COALESCE(w.confirmed_date, w.requested_date), COALESCE(w.confirmed_time, w.requested_time), w.fee_total,
         p.method, p.status, w.submitted_at
  FROM marriage_bookings w
  JOIN payments p ON p.marriage_id = w.id
  WHERE w.status = 'pending' AND p.status IN ('verified', 'paid_on_pickup') AND ${notApproved('marriage', 'w')}`;

export async function listPending(limit = 200) {
  const [rows] = await pool.query(`SELECT * FROM (${PENDING_SQL}) x ORDER BY submitted_at ASC LIMIT ?`, [limit]);
  return rows;
}
export async function countPending() {
  const [[r]] = await pool.query(`SELECT COUNT(*) AS n FROM (${PENDING_SQL}) x`);
  return Number(r.n);
}
export async function countApproved() {
  const [[r]] = await pool.query("SELECT COUNT(*) AS n FROM priest_approvals WHERE kind <> 'certificate'");
  return Number(r.n);
}
// from inclusive, to exclusive (YYYY-MM-DD). Only rows approved after the migration have approved_at.
export async function countApprovedBetween(from, to) {
  const [[r]] = await pool.query(
    "SELECT COUNT(*) AS n FROM priest_approvals WHERE kind <> 'certificate' AND approved_at >= ? AND approved_at < ?", [from, to]);
  return Number(r.n);
}
// { 'YYYY-MM': total } for last month and this month
export async function revenueByMonth() {
  const [rows] = await pool.query(
    `SELECT DATE_FORMAT(verified_at, '%Y-%m') AS ym, COALESCE(SUM(amount), 0) AS total
     FROM payments WHERE status = 'verified'
       AND verified_at >= DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 1 MONTH), '%Y-%m-01')
     GROUP BY ym`);
  return Object.fromEntries(rows.map((r) => [r.ym, Number(r.total)]));
}

// ---- for the staff screens: ids the staff may continue with ----
export async function listApprovedIds() {
  const [rows] = await pool.query("SELECT kind, ref_id FROM priest_approvals WHERE kind <> 'certificate'");
  return rows;
}
export async function listClearedIds() {
  const out = { baptism: [], mass: [], marriage: [] };
  for (const r of await listApprovedIds()) out[r.kind]?.push(Number(r.ref_id));
  for (const kind of ['baptism', 'mass']) {
    const { table, types, fk } = RULES[kind];
    const [rows] = await pool.query(`SELECT x.id FROM ${table} x JOIN ${types} t ON t.id = x.${fk} WHERE ${notInCodes(kind)}`);
    out[kind].push(...rows.map((r) => Number(r.id)));
  }
  return out;
}

// ---- calendar ----
const SCHEDULE_SQL = `
  SELECT 'baptism' AS kind, b.id, b.reference_no, b.status,
         COALESCE(b.confirmed_date, b.requested_date) AS d, COALESCE(b.confirmed_time, b.requested_time) AS t,
         CONCAT_WS(' ', b.child_given, b.child_surname) AS title
  FROM baptism_registrations b WHERE b.status IN ('pending', 'approved', 'completed')
  UNION ALL
  SELECT 'mass', m.id, m.reference_no, m.status,
         COALESCE(m.confirmed_date, m.requested_date), COALESCE(m.confirmed_time, m.requested_time), m.prayed_for
  FROM mass_intentions m WHERE m.status IN ('pending', 'approved', 'completed')
  UNION ALL
  SELECT 'marriage', w.id, w.reference_no, w.status,
         COALESCE(w.confirmed_date, w.requested_date), COALESCE(w.confirmed_time, w.requested_time),
         CONCAT(w.groom_name, ' & ', w.bride_name)
  FROM marriage_bookings w WHERE w.status IN ('pending', 'approved', 'completed')`;

export async function listSchedule(from, to) {
  const [rows] = await pool.query(`SELECT * FROM (${SCHEDULE_SQL}) x WHERE d BETWEEN ? AND ? ORDER BY d, t`, [from, to]);
  return rows;
}
export async function countUpcoming() {
  const [[r]] = await pool.query(`SELECT COUNT(*) AS n FROM (${SCHEDULE_SQL}) x WHERE status = 'approved' AND d >= CURDATE()`);
  return Number(r.n);
}

// ---- activity feed (baptism, mass, marriage; certificates are staff-only) ----
export async function listActivities(limit = 10) {
  const [rows] = await pool.query(
    `SELECT e.id, e.note, e.created_at, u.full_name, u.role,
     COALESCE(b.reference_no, m.reference_no, w.reference_no, f.reference_no) AS reference_no
    FROM request_events e
     LEFT JOIN users u ON u.id = e.actor_user_id
     LEFT JOIN baptism_registrations b ON b.id = e.baptism_id
     LEFT JOIN mass_intentions m ON m.id = e.mass_id
     LEFT JOIN marriage_bookings w ON w.id = e.marriage_id
     LEFT JOIN funeral_requests f ON f.id = e.funeral_id
     WHERE e.request_id IS NULL
     ORDER BY e.created_at DESC, e.id DESC
     LIMIT ?`, [limit]);
  return rows;
}

export async function listAllRequests() {
  const [rows] = await pool.query(
    `SELECT x.*, EXISTS (SELECT 1 FROM priest_approvals a WHERE a.kind = x.kind AND a.ref_id = x.id) AS priest_ok
     FROM (
       SELECT 'baptism' AS kind, b.id, b.reference_no, t.code AS sub_type, b.parent_print_name AS requester,
              CONCAT_WS(' ', b.child_given, b.child_middle, b.child_surname) AS subject, b.status, b.submitted_at,
              NULL AS assigned_priest
       FROM baptism_registrations b JOIN baptism_types t ON t.id = b.baptism_type_id
       UNION ALL
       SELECT 'mass', m.id, m.reference_no, t.code, m.requestor_name, m.prayed_for, m.status, m.submitted_at, NULL
       FROM mass_intentions m JOIN mass_intention_types t ON t.id = m.mass_type_id
       UNION ALL
       SELECT 'marriage', w.id, w.reference_no, w.marriage_type, w.contact_name,
              CONCAT(w.groom_name, ' & ', w.bride_name), w.status, w.submitted_at, NULL
       FROM marriage_bookings w
       UNION ALL
       SELECT 'funeral', f.id, f.reference_no, f.service, f.contact_name, f.deceased_name, f.status, f.submitted_at, f.assigned_priest
       FROM funeral_requests f
     ) x
     ORDER BY x.submitted_at DESC
     LIMIT 1000`);
  return rows;
}

// ---- profile ----
export async function findProfile(id) {
  const [[u]] = await pool.query('SELECT id, full_name, email, role, last_login_at FROM users WHERE id = ? LIMIT 1', [id]);
  return u || null;
}
export async function getPasswordHash(id) {
  const [[u]] = await pool.query('SELECT password_hash FROM users WHERE id = ? LIMIT 1', [id]);
  return u?.password_hash || null;
}
export const updateName = (id, name) => pool.query('UPDATE users SET full_name = ? WHERE id = ?', [name, id]);
export const updatePassword = (id, hash) => pool.query('UPDATE users SET password_hash = ? WHERE id = ?', [hash, id]);

// ---- review details ----
const PAY_FK = { baptism: 'baptism_id', mass: 'mass_id', marriage: 'marriage_id' };
const DOCS = {
  baptism: { table: 'baptism_documents', fk: 'baptism_id' },
  marriage: { table: 'marriage_documents', fk: 'marriage_id' },
};

export async function getRow(kind, id) {
  const sql = {
    baptism: `SELECT b.*, t.title AS type_title FROM baptism_registrations b
              JOIN baptism_types t ON t.id = b.baptism_type_id WHERE b.id = ? LIMIT 1`,
    mass: `SELECT m.*, t.title AS type_title FROM mass_intentions m
           JOIN mass_intention_types t ON t.id = m.mass_type_id WHERE m.id = ? LIMIT 1`,
    marriage: 'SELECT * FROM marriage_bookings WHERE id = ? LIMIT 1',
  }[kind];
  if (!sql) return null;
  const [[r]] = await pool.query(sql, [id]);
  return r || null;
}
export async function listSponsors(baptismId) {
  const [rows] = await pool.query('SELECT full_name, address FROM baptism_sponsors WHERE baptism_id = ? ORDER BY position', [baptismId]);
  return rows;
}
export async function listFiles(kind, id) {
  const files = [];
  if (DOCS[kind]) {
    const { table, fk } = DOCS[kind];
    const [rows] = await pool.query(
      `SELECT d.doc_type, f.id, f.original_name, f.mime_type FROM ${table} d JOIN files f ON f.id = d.file_id WHERE d.${fk} = ?`, [id]);
    files.push(...rows);
  }
  const [proof] = await pool.query(
    `SELECT 'proof' AS doc_type, f.id, f.original_name, f.mime_type
     FROM payments p JOIN files f ON f.id = p.proof_file_id WHERE p.${PAY_FK[kind]} = ? LIMIT 1`, [id]);
  files.push(...proof);
  return files;
}

// The priest may only open files of baptism / mass / marriage requests (never certificate files).
export async function findPriestFile(id) {
  const [[f]] = await pool.query(
    `SELECT f.storage_key, f.mime_type, f.original_name FROM files f
     WHERE f.id = ? AND (
       EXISTS (SELECT 1 FROM baptism_documents d WHERE d.file_id = f.id)
       OR EXISTS (SELECT 1 FROM marriage_documents d WHERE d.file_id = f.id)
       OR EXISTS (SELECT 1 FROM payments p WHERE p.proof_file_id = f.id AND p.request_id IS NULL))
     LIMIT 1`, [id]);
  return f || null;
}
