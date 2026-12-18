import { pool } from '../config/db.js';

const MAX_ATTEMPTS = 5;

export async function listQueued() {
  const [rows] = await pool.query(
    `SELECT o.id, o.to_email, o.template_key, o.subject, o.body, i.pdf_storage_key
     FROM email_outbox o
     LEFT JOIN issued_certificates i ON i.id = o.issued_certificate_id
     WHERE o.status = 'queued' AND o.attempts < ?
     ORDER BY o.queued_at, o.id
     LIMIT 20`,
    [MAX_ATTEMPTS]);
  return rows;
}

export const markSent = (id) =>
  pool.query(
    `UPDATE email_outbox
     SET status = 'sent', sent_at = NOW(), attempts = attempts + 1, last_error = NULL
     WHERE id = ?`,
    [id]);

export const markFailed = (id, error, permanent = false) =>
  pool.query(
    `UPDATE email_outbox
     SET status = IF(? OR attempts + 1 >= ?, 'failed', 'queued'),
         attempts = attempts + 1,
         last_error = ?
     WHERE id = ?`,
    [permanent ? 1 : 0, MAX_ATTEMPTS, String(error).slice(0, 500), id]);
