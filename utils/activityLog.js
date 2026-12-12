import { pool } from '../config/db.js';

// Never throws: a logging problem must not break the real action.
export async function logActivity(userId, action, { type = null, id = null, details = null, ip = null } = {}) {
  try {
    await pool.query(
      'INSERT INTO activity_logs (actor_user_id, action, target_type, target_id, details, ip) VALUES (?,?,?,?,?,?)',
      [userId ?? null, action, type, id == null ? null : String(id), details ? String(details).slice(0, 500) : null, ip ? String(ip).slice(0, 64) : null]);
  } catch (e) {
    console.error('Activity log failed:', e.message);
  }
}
