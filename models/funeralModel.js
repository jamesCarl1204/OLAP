import crypto from 'node:crypto';
import { pool } from '../config/db.js';
import { nextReference } from '../utils/reference.js';

export const getConnection = () => pool.getConnection();

const BASE = `SELECT f.*, p.id AS pay_id, p.method AS pay_method, p.status AS pay_status,
                     p.reject_reason AS pay_reject_reason, p.proof_file_id
              FROM funeral_requests f LEFT JOIN payments p ON p.funeral_id = f.id`;

// Request + payment + first activity entry in ONE transaction.
export async function createFuneralRequest({ code, d, payment, proof }) {
  const c = await pool.getConnection();
  try {
    await c.beginTransaction();
    const referenceNo = await nextReference(c, code);
    const token = crypto.randomBytes(16).toString('hex');

     const cols = { reference_no: referenceNo, access_token: token, status: 'for_physical_submission', ...d };
    const keys = Object.keys(cols);
    const [r] = await c.query(
      `INSERT INTO funeral_requests (${keys.join(', ')}, consent_at)
       VALUES (${keys.map(() => '?').join(', ')}, NOW())`, Object.values(cols));
    const id = r.insertId;

    let proofId = null;
    if (proof) {
      const [f] = await c.query(
        'INSERT INTO files (storage_key, original_name, mime_type, size_bytes, sha256) VALUES (?,?,?,?,?)',
        [proof.storage_key, proof.original_name, proof.mime_type, proof.size_bytes, proof.sha256]);
      proofId = f.insertId;
    }
    // method: 'gcash' | 'pickup' (pickup = Cash on Hand at the Parish Office)
    await c.query(
      `INSERT INTO payments (funeral_id, method, amount, status, sender_gcash_number, sender_account_name, gcash_reference_no, proof_file_id)
       VALUES (?,?,?,'pending',?,?,?,?)`,
      [id, payment.method, d.fee_total ?? null, payment.sender_number, payment.sender_name, payment.gcash_ref, proofId]);

    await c.query(
      "INSERT INTO request_events (funeral_id, type, to_status, note) VALUES (?, 'submitted', 'submitted', 'Request submitted online.')", [id]);
    await c.query(
      "INSERT INTO request_events (funeral_id, type, from_status, to_status, note) VALUES (?, 'status_changed', 'submitted', 'for_physical_submission', 'Waiting for the printed form at the Parish Office.')", [id]);

    await c.commit();
    return { id, referenceNo, token };
  } catch (e) {
    await c.rollback();
    throw e;
  } finally {
    c.release();
  }
}

export async function findById(id) {
  const [[r]] = await pool.query(`${BASE} WHERE f.id = ? LIMIT 1`, [id]);
  return r || null;
}
export async function findByRef(ref, token) {
  const [[r]] = await pool.query(`${BASE} WHERE f.reference_no = ? AND f.access_token = ? LIMIT 1`, [ref, token]);
  return r || null;
}
export async function lockFuneral(c, id) {
  const [[r]] = await c.query(`${BASE} WHERE f.id = ? FOR UPDATE`, [id]);
  return r || null;
}

export async function listFuneralRows() {
  const [rows] = await pool.query(
    `SELECT f.*, p.method AS pay_method, p.status AS pay_status, p.sender_gcash_number, p.sender_account_name,
            p.gcash_reference_no, p.reject_reason AS pay_reject_reason, p.proof_file_id,
            fl.original_name AS proof_name, fl.mime_type AS proof_mime, fl.size_bytes AS proof_size, fl.uploaded_at AS proof_uploaded_at
     FROM funeral_requests f
     LEFT JOIN payments p ON p.funeral_id = f.id
     LEFT JOIN files fl ON fl.id = p.proof_file_id
     ORDER BY f.submitted_at DESC LIMIT 1000`);
  return rows;
}

export async function listFuneralEvents() {
  const [rows] = await pool.query(
    `SELECT e.funeral_id AS ref_id, e.note, e.created_at, u.full_name
     FROM request_events e LEFT JOIN users u ON u.id = e.actor_user_id
     WHERE e.funeral_id IS NOT NULL ORDER BY e.created_at, e.id`);
  return rows;
}

// ---- writes (all take the transaction connection `c`) ----
export const setStatus = (c, id, to) => c.query('UPDATE funeral_requests SET status = ? WHERE id = ?', [to, id]);
export const setReject = (c, id, why) => c.query('UPDATE funeral_requests SET reject_reason = ? WHERE id = ?', [why, id]);
export const setDocsVerified = (c, id) => c.query('UPDATE funeral_requests SET docs_verified = 1 WHERE id = ?', [id]);
export const setFee = (c, id, amount) => c.query('UPDATE funeral_requests SET fee_total = ? WHERE id = ?', [amount, id]);
export const setDetails = (c, id, { date, time, priest }) =>
  c.query('UPDATE funeral_requests SET confirmed_date = ?, confirmed_time = ?, assigned_priest = ? WHERE id = ?', [date, time, priest, id]);

export const logEvent = (c, id, userId, type, from, to, note) =>
  c.query(
    'INSERT INTO request_events (funeral_id, actor_user_id, type, from_status, to_status, note) VALUES (?,?,?,?,?,?)',
    [id, userId, type, from, to, note]);

export const queueEmail = (c, id, { toEmail, key, subject, body }) =>
  c.query('INSERT INTO email_outbox (funeral_id, to_email, template_key, subject, body) VALUES (?,?,?,?,?)',
    [id, toEmail, key, subject, body]);

export const recordPayment = (c, { payId, userId, amount, method }) =>
  c.query(`UPDATE payments SET status = 'verified', method = ?, amount = ?, verified_by = ?, verified_at = NOW(), reject_reason = NULL WHERE id = ?`,
    [method, amount, userId, payId]);

export const attachProof = (c, payId, fileId, { number, name, ref }) =>
  c.query(`UPDATE payments SET method = 'gcash', status = 'pending', proof_file_id = ?, sender_gcash_number = ?,
           sender_account_name = ?, gcash_reference_no = ?, reject_reason = NULL WHERE id = ?`,
    [fileId, number, name, ref, payId]);