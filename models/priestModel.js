import { pool } from '../config/db.js';

export const getConnection = () => pool.getConnection();

// ---- approvals ----
export async function isPriestApproved(c, kind, id) {
  const [[a]] = await c.query('SELECT id FROM priest_approvals WHERE kind = ? AND ref_id = ? LIMIT 1', [kind, id]);
  return !!a;
}

export const insertApproval = (c, kind, id, userId, note) =>
  c.query('INSERT INTO priest_approvals (kind, ref_id, approved_by, note) VALUES (?,?,?,?)', [kind, id, userId, note]);

// kind and alias are constants from this file, never user input.
const notApproved = (kind, alias) =>
  `NOT EXISTS (SELECT 1 FROM priest_approvals a WHERE a.kind = '${kind}' AND a.ref_id = ${alias}.id)`;

// What waits for the priest:
//  - certificate: record check done (status 'ready'), not yet generated
//  - baptism / marriage: pending, payment verified (or pay at the office)
//  - mass: pending, payment verified
const PENDING_SQL = `
  SELECT 'certificate' AS kind, r.id, r.reference_no, r.certificate_type AS sub_type, r.purpose AS detail,
         r.requester_name AS requester, r.subject_name AS subject, r.contact_email AS email,
         NULL AS sched_date, NULL AS sched_time, r.fee_amount AS fee,
         p.method AS pay_method, p.status AS pay_status, r.submitted_at
  FROM certificate_requests r
  LEFT JOIN payments p ON p.request_id = r.id
  WHERE r.status = 'ready' AND ${notApproved('certificate', 'r')}
    AND NOT EXISTS (SELECT 1 FROM issued_certificates i WHERE i.request_id = r.id AND i.revoked_at IS NULL)
  UNION ALL
  SELECT 'baptism', b.id, b.reference_no, t.code, t.title,
         b.parent_print_name, CONCAT_WS(' ', b.child_given, b.child_middle, b.child_surname), b.contact_email,
         COALESCE(b.confirmed_date, b.requested_date), COALESCE(b.confirmed_time, b.requested_time), b.fee_total,
         p.method, p.status, b.submitted_at
  FROM baptism_registrations b
  JOIN baptism_types t ON t.id = b.baptism_type_id
  JOIN payments p ON p.baptism_id = b.id
  WHERE b.status = 'pending' AND p.status IN ('verified', 'paid_on_pickup') AND ${notApproved('baptism', 'b')}
  UNION ALL
  SELECT 'mass', m.id, m.reference_no, t.code, t.title,
         m.requestor_name, m.prayed_for, m.contact_email,
         COALESCE(m.confirmed_date, m.requested_date), COALESCE(m.confirmed_time, m.requested_time), p.amount,
         p.method, p.status, m.submitted_at
  FROM mass_intentions m
  JOIN mass_intention_types t ON t.id = m.mass_type_id
  JOIN payments p ON p.mass_id = m.id
  WHERE m.status = 'pending' AND p.status = 'verified' AND ${notApproved('mass', 'm')}
  UNION ALL
  SELECT 'marriage', w.id, w.reference_no, w.marriage_type, w.marriage_type,
         w.contact_name, CONCAT(w.groom_name, ' & ', w.bride_name), w.contact_email,
         COALESCE(w.confirmed_date, w.requested_date), COALESCE(w.confirmed_time, w.requested_time), w.fee_total,
         p.method, p.status, w.submitted_at
  FROM marriage_bookings w
  JOIN payments p ON p.marriage_id = w.id
  WHERE w.status = 'pending' AND p.status IN ('verified', 'paid_on_pickup') AND ${notApproved('marriage', 'w')}`;

export async function listPending(limit = 200) {
  const [rows] = await pool.query(`SELECT * FROM (${PENDING_SQL}) x ORDER BY submitted_at DESC LIMIT ?`, [limit]);
  return rows;
}

export async function countPending() {
  const [[r]] = await pool.query(`SELECT COUNT(*) AS n FROM (${PENDING_SQL}) x`);
  return Number(r.n);
}

export async function countApproved() {
  const [[r]] = await pool.query('SELECT COUNT(*) AS n FROM priest_approvals');
  return Number(r.n);
}

// ---- calendar (baptism, mass, marriage schedules) ----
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

// ---- activity feed (all modules) ----
export async function listActivities(limit = 10) {
  const [rows] = await pool.query(
    `SELECT e.id, e.note, e.created_at, u.full_name, u.role,
            COALESCE(c.reference_no, b.reference_no, m.reference_no, w.reference_no) AS reference_no
     FROM request_events e
     LEFT JOIN users u ON u.id = e.actor_user_id
     LEFT JOIN certificate_requests c ON c.id = e.request_id
     LEFT JOIN baptism_registrations b ON b.id = e.baptism_id
     LEFT JOIN mass_intentions m ON m.id = e.mass_id
     LEFT JOIN marriage_bookings w ON w.id = e.marriage_id
     ORDER BY e.created_at DESC, e.id DESC
     LIMIT ?`, [limit]);
  return rows;
}

// ---- all requests (read-only list) ----
export async function listAllRequests() {
  const [rows] = await pool.query(
    `SELECT x.*, EXISTS (SELECT 1 FROM priest_approvals a WHERE a.kind = x.kind AND a.ref_id = x.id) AS priest_ok
     FROM (
       SELECT 'certificate' AS kind, r.id, r.reference_no, r.certificate_type AS sub_type,
              r.requester_name AS requester, r.subject_name AS subject, r.status, r.submitted_at
       FROM certificate_requests r
       UNION ALL
       SELECT 'baptism', b.id, b.reference_no, t.code, b.parent_print_name,
              CONCAT_WS(' ', b.child_given, b.child_middle, b.child_surname), b.status, b.submitted_at
       FROM baptism_registrations b JOIN baptism_types t ON t.id = b.baptism_type_id
       UNION ALL
       SELECT 'mass', m.id, m.reference_no, t.code, m.requestor_name, m.prayed_for, m.status, m.submitted_at
       FROM mass_intentions m JOIN mass_intention_types t ON t.id = m.mass_type_id
       UNION ALL
       SELECT 'marriage', w.id, w.reference_no, w.marriage_type, w.contact_name,
              CONCAT(w.groom_name, ' & ', w.bride_name), w.status, w.submitted_at
       FROM marriage_bookings w
     ) x
     ORDER BY x.submitted_at DESC
     LIMIT 1000`);
  return rows;
}

// ---- profile ----
export async function findProfile(id) {
  const [[u]] = await pool.query(
    'SELECT id, full_name, email, role, last_login_at FROM users WHERE id = ? LIMIT 1', [id]);
  return u || null;
}

export async function getPasswordHash(id) {
  const [[u]] = await pool.query('SELECT password_hash FROM users WHERE id = ? LIMIT 1', [id]);
  return u?.password_hash || null;
}

export const updateName = (id, name) => pool.query('UPDATE users SET full_name = ? WHERE id = ?', [name, id]);
export const updatePassword = (id, hash) => pool.query('UPDATE users SET password_hash = ? WHERE id = ?', [hash, id]);

// ---- review details (full form + documents) ----
const PAY_FK = { certificate: 'request_id', baptism: 'baptism_id', mass: 'mass_id', marriage: 'marriage_id' };
const DOCS = {
  baptism: { table: 'baptism_documents', fk: 'baptism_id' },
  marriage: { table: 'marriage_documents', fk: 'marriage_id' },
};

export async function getRow(kind, id) {
  const sql = {
    certificate: `SELECT r.*, g.book_no, g.page_no, g.line_no
                  FROM certificate_requests r LEFT JOIN registry_records g ON g.id = r.registry_record_id
                  WHERE r.id = ? LIMIT 1`,
    baptism: `SELECT b.*, t.title AS type_title FROM baptism_registrations b
              JOIN baptism_types t ON t.id = b.baptism_type_id WHERE b.id = ? LIMIT 1`,
    mass: `SELECT m.*, t.title AS type_title FROM mass_intentions m
           JOIN mass_intention_types t ON t.id = m.mass_type_id WHERE m.id = ? LIMIT 1`,
    marriage: 'SELECT * FROM marriage_bookings WHERE id = ? LIMIT 1',
  }[kind];
  const [[r]] = await pool.query(sql, [id]);
  return r || null;
}

export async function listSponsors(baptismId) {
  const [rows] = await pool.query(
    'SELECT full_name, address FROM baptism_sponsors WHERE baptism_id = ? ORDER BY position', [baptismId]);
  return rows;
}

// Requirement documents + proof of payment. Table / column names come from the constants above.
export async function listFiles(kind, id) {
  const files = [];
  if (DOCS[kind]) {
    const { table, fk } = DOCS[kind];
    const [rows] = await pool.query(
      `SELECT d.doc_type, f.id, f.original_name, f.mime_type
       FROM ${table} d JOIN files f ON f.id = d.file_id WHERE d.${fk} = ?`, [id]);
    files.push(...rows);
  }
  const [proof] = await pool.query(
    `SELECT 'proof' AS doc_type, f.id, f.original_name, f.mime_type
     FROM payments p JOIN files f ON f.id = p.proof_file_id WHERE p.${PAY_FK[kind]} = ? LIMIT 1`, [id]);
  files.push(...proof);
  return files;
}

// ---- for the staff screens: which requests the priest already approved ----
export async function listApprovedIds() {
  const [rows] = await pool.query('SELECT kind, ref_id FROM priest_approvals');
  return rows;
}