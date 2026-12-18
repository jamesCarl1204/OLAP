import jwt from 'jsonwebtoken';
import * as auth from '../services/authService.js';
import { COOKIE, cookieOpts } from '../services/authService.js';
import { findById } from '../models/staffModel.js';
import { logActivity } from '../utils/activityLog.js';

export async function login(req, res) {
  const { email, password, remember } = req.body || {};
  if (!email || !password) return res.status(400).json({ message: 'Enter your email and password.' });

  const result = await auth.login(String(email), String(password), remember);
  if (!result) {
    await logActivity(null, 'login_failed', { details: `Failed login for ${String(email).slice(0, 100)}`, ip: req.ip });
    return res.status(401).json({ message: 'Invalid email or password.' });
  }
  await logActivity(result.user.id, 'login', { ip: req.ip });
  res.cookie(COOKIE, result.token, cookieOpts(result.remember));
  res.json({ user: result.user });
}

export function logout(req, res) {
  try {
    const p = jwt.verify(req.cookies?.[COOKIE], process.env.JWT_SECRET);
    logActivity(p.sub, 'logout', { ip: req.ip });
  } catch { /* walang valid session */ }
  res.clearCookie(COOKIE, { ...cookieOpts(false) });
  res.json({ ok: true });
}

export async function me(req, res) {
  const user = await findById(req.auth.sub);
  if (!user || !user.is_active) return res.status(401).json({ message: 'Session expired.' });
  res.json({ user: { id: user.id, full_name: user.full_name, email: user.email, role: user.role } });
}