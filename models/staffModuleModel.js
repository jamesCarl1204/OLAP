import { pool } from '../config/db.js';

// Table names come from this constant only, never from user input.
const T = {
  baptism: { table: 'baptism_registrations', fk: 'baptism_id' },
  mass: { table: 'mass_intentions', fk: 'mass_id' },
  marriage: { table: 'marriage_bookings', fk: 'marriage_id' },
};

export const getConnection = () => pool.getConnection();

export async function lock(c, kind, id) {
  const { table, fk } = T[kind];
  const [[r]] = await c.query(
    `SELECT r.*, p.id AS pay_id, p.method AS pay_method, p.status AS pay_status
     FROM ${table} r LEFT JOIN payments p ON p.${fk} = r.id
     WHERE r.id = ? FOR UPDATE`, [id]);
  return r || null;
}

export const setStatus = (c, kind, id, to) =>
  c.query(`UPDATE ${T[kind].table} SET status = ? WHERE id = ?`, [to, id]);

export const setReject = (c, kind, id, why) =>
  c.query(`UPDATE ${T[kind].table} SET reject_reason = ? WHERE id = ?`, [why, id]);

export const setSchedule = (c, kind, id, date, time) =>
  c.query(`UPDATE ${T[kind].table} SET confirmed_date = ?, confirmed_time = ? WHERE id = ?`, [date, time, id]);

export const logEvent = (c, kind, id, userId, type, from, to, note) =>
  c.query(
    `INSERT INTO request_events (${T[kind].fk}, actor_user_id, type, from_status, to_status, note) VALUES (?,?,?,?,?,?)`,
    [id, userId, type, from, to, note]);

export const queueEmail = (c, kind, id, { toEmail, key, subject, body }) =>
  c.query(
    `INSERT INTO email_outbox (${T[kind].fk}, to_email, template_key, subject, body) VALUES (?,?,?,?,?)`,
    [id, toEmail, key, subject, body]);

// ---- baptism ----
export async function baptismType(c, typeId) {
  const [[t]] = await c.query('SELECT * FROM baptism_types WHERE id = ?', [typeId]);
  return t || null;
}
export async function baptismDocTypes(c, id) {
  const [rows] = await c.query('SELECT doc_type FROM baptism_documents WHERE baptism_id = ?', [id]);
  return rows.map((r) => r.doc_type);
}
export const saveBaptismStaff = (c, id, i) =>
  c.query(
    `UPDATE baptism_registrations
     SET baptized_by = ?, received_by_name = ?, book_no = ?, page_no = ?, line_no = ?, stipend_received = ? WHERE id = ?`,
    [i.baptized_by, i.received_by_name, i.book_no, i.page_no, i.line_no, i.stipend, id]);

// ---- mass ----
export async function massType(c, typeId) {
  const [[t]] = await c.query('SELECT * FROM mass_intention_types WHERE id = ?', [typeId]);
  return t || null;
}

// ---- marriage ----
export async function slotTaken(c, date, time, excludeId) {
  const [[r]] = await c.query(
    `SELECT COUNT(*) AS n FROM marriage_bookings
     WHERE status = 'approved' AND id <> ?
       AND COALESCE(confirmed_date, requested_date) = ? AND COALESCE(confirmed_time, requested_time) = ?`,
    [excludeId, date, time]);
  return r.n > 0;
}

// ---- records page ----
export async function listRegistry() {
  const [rows] = await pool.query('SELECT * FROM registry_records ORDER BY full_name LIMIT 2000');
  return rows;
}
export async function listCompletedMarriages() {
  const [rows] = await pool.query(
    `SELECT id, groom_name, bride_name, COALESCE(confirmed_date, requested_date) AS marriage_date
     FROM marriage_bookings WHERE status = 'completed' ORDER BY marriage_date DESC LIMIT 2000`);
  return rows;
}

// ---- email retry ----
export async function retryEmail(id) {
  const [r] = await pool.query(
    "UPDATE email_outbox SET status = 'queued', attempts = 0, last_error = NULL WHERE id = ? AND status = 'failed'", [id]);
  return r.affectedRows > 0;
}

// Copies a completed baptism registration into the registry so certificate requests can find it.
export async function addBaptismToRegistry(c, id) {
  const [[b]] = await c.query('SELECT * FROM baptism_registrations WHERE id = ?', [id]);
  if (!b) return;
  const [sp] = await c.query('SELECT full_name FROM baptism_sponsors WHERE baptism_id = ? ORDER BY position', [id]);
  const fullName = [b.child_given, b.child_middle, b.child_surname].filter(Boolean).join(' ');
  const eventDate = b.confirmed_date || b.requested_date;

  const [[dupe]] = await c.query(
    "SELECT id FROM registry_records WHERE record_type = 'baptism' AND full_name = ? AND event_date = ? LIMIT 1",
    [fullName, eventDate]);
  if (dupe) return;

  await c.query(
    `INSERT INTO registry_records
      (record_type, full_name, father_name, mother_name, birth_date, birth_place, event_date,
       officiant, sponsors, book_no, page_no, line_no)
     VALUES ('baptism',?,?,?,?,?,?,?,?,?,?,?)`,
    [fullName, b.father_name, b.mother_name, b.child_birth_date, b.child_birth_place, eventDate,
     b.baptized_by, sp.map((s) => s.full_name).join('; '), b.book_no, b.page_no, b.line_no]);
}