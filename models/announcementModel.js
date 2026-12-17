import { pool } from '../config/db.js';
import { insertFile } from './certificateModel.js';

const FMT = "'%Y-%m-%dT%H:%i'";
const COLS = `a.id, a.title, a.summary, a.body, a.status, a.image_file_id,
  DATE_FORMAT(a.publish_at, ${FMT}) AS publish_at,
  DATE_FORMAT(a.expires_at, ${FMT}) AS expires_at,
  DATE_FORMAT(COALESCE(a.publish_at, a.created_at), ${FMT}) AS posted_at,
  CASE WHEN a.status <> 'published' THEN 'draft'
 WHEN a.publish_at > CONVERT_TZ(UTC_TIMESTAMP(), '+00:00', '+08:00') THEN 'scheduled'
WHEN a.expires_at <= CONVERT_TZ(UTC_TIMESTAMP(), '+00:00', '+08:00') THEN 'expired'
  ELSE 'live' END AS state`;
const LIVE = `a.status = 'published'
  AND (a.publish_at IS NULL OR a.publish_at <= CONVERT_TZ(UTC_TIMESTAMP(), '+00:00', '+08:00'))
  AND (a.expires_at IS NULL OR a.expires_at > CONVERT_TZ(UTC_TIMESTAMP(), '+00:00', '+08:00'))`;
const  NEWEST = 'COALESCE(a.publish_at, a.created_at) DESC, a.id DESC';

// ---- public ----
export async function listLive() {
  const [rows] = await pool.query(`SELECT ${COLS} FROM announcements a WHERE ${LIVE} ORDER BY ${NEWEST} LIMIT 50`);
  return rows;
}
export async function findLive(id) {
  const [[r]] = await pool.query(`SELECT ${COLS} FROM announcements a WHERE a.id = ? AND ${LIVE} LIMIT 1`, [id]);
  return r || null;
}
// Public image: only if it belongs to a live announcement.
export async function findPublicImage(fileId) {
  const [[f]] = await pool.query(
    `SELECT f.storage_key, f.mime_type FROM files f
     JOIN announcements a ON a.image_file_id = f.id
     WHERE f.id = ? AND ${LIVE} LIMIT 1`, [fileId]);
  return f || null;
}

// ---- staff / admin ----
export async function listAll() {
  const [rows] = await pool.query(
    `SELECT ${COLS}, u.full_name AS author FROM announcements a
     LEFT JOIN users u ON u.id = a.created_by ORDER BY ${NEWEST}`);
  return rows;
}
export async function findOne(id) {
  const [[r]] = await pool.query(`SELECT ${COLS} FROM announcements a WHERE a.id = ? LIMIT 1`, [id]);
  return r || null;
}
export async function insertAnnouncement(a, image, userId) {
  const fileId = image ? await insertFile(pool, image) : null;
  const [r] = await pool.query(
    `INSERT INTO announcements (title, summary, body, image_file_id, status, publish_at, expires_at, created_by)
     VALUES (?,?,?,?,?,?,?,?)`,
    [a.title, a.summary, a.body, fileId, a.status, a.publish_at, a.expires_at, userId]);
  return r.insertId;
}
// image: undefined = keep, null = remove, object = replace
export async function updateAnnouncement(id, a, image) {
  let sql = 'UPDATE announcements SET title=?, summary=?, body=?, status=?, publish_at=?, expires_at=?';
  const args = [a.title, a.summary, a.body, a.status, a.publish_at, a.expires_at];
  if (image !== undefined) {
    sql += ', image_file_id=?';
    args.push(image ? await insertFile(pool, image) : null);
  }
  await pool.query(`${sql} WHERE id=?`, [...args, id]);
}
export const setStatus = (id, status) => pool.query('UPDATE announcements SET status = ? WHERE id = ?', [status, id]);
export const removeAnnouncement = (id) => pool.query('DELETE FROM announcements WHERE id = ?', [id]);

// Deletes the files row and returns { storage_key } so the caller can delete the object in B2.
export async function takeFile(fileId) {
  if (!fileId) return null;
  const [[f]] = await pool.query('SELECT storage_key FROM files WHERE id = ?', [fileId]);
  if (f) await pool.query('DELETE FROM files WHERE id = ?', [fileId]);
  return f || null;
}