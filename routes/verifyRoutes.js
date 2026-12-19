import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { pool } from '../config/db.js';

const router = Router();
const limiter = rateLimit({ windowMs: 60 * 1000, limit: 30, standardHeaders: true, legacyHeaders: false,
  message: { valid: false, message: 'Too many requests.' } });

router.get('/:token', limiter, async (req, res) => {
  const token = String(req.params.token || '');
  if (!/^[a-f0-9]{48}$/.test(token)) return res.status(404).json({ valid: false });
  const [[i]] = await pool.query(
    'SELECT certificate_no, signed_by, issued_at, revoked_at, data_snapshot FROM issued_certificates WHERE verify_token = ? LIMIT 1', [token]);
  if (!i) return res.status(404).json({ valid: false });
  const snap = typeof i.data_snapshot === 'string' ? JSON.parse(i.data_snapshot) : i.data_snapshot;
  res.json({
    valid: !i.revoked_at, revoked: !!i.revoked_at,
    certificate_no: i.certificate_no, issued_at: i.issued_at, signed_by: i.signed_by,
    type: snap?.request?.certificate_type, name: snap?.request?.subject_name,
  });
});
export default router;