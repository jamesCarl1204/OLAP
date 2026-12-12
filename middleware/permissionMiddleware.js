import { pool } from '../config/db.js';
import { effective } from '../utils/permissions.js';

// Usage: router.post('/x', requirePermission('payments.verify'), handler)
export const requirePermission = (key) => async (req, res, next) => {
  const role = req.auth?.role;
  if (role === 'admin') return next();
  const [rows] = await pool.query('SELECT role, permission, allowed FROM role_permissions WHERE role = ?', [role]);
  return effective(role, rows)[key] ? next() : res.status(403).json({ message: 'Forbidden.' });
};
