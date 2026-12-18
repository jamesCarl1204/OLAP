import jwt from 'jsonwebtoken';
import { findById } from '../models/staffModel.js';
import { signToken, COOKIE, cookieOpts } from '../services/authService.js';
import { sessionMinutes } from '../services/settingsService.js';

export async function requireAuth(req, res, next) {
  const token = req.cookies?.olap_token;
  if (!token) return res.status(401).json({ message: 'Not signed in.' });
  let payload;
  try { payload = jwt.verify(token, process.env.JWT_SECRET); }
  catch { return res.status(401).json({ message: 'Session expired.' }); }
  const user = await findById(payload.sub);
  if (!user || !user.is_active) return res.status(401).json({ message: 'Session expired.' });
  req.auth = { ...payload, role: user.role };


  if (!payload.rem && !req.get('x-background')) {
    res.cookie(COOKIE, signToken(user.id, user.role, false, await sessionMinutes()), cookieOpts(false));
  }
  next();
}

export const requireRole = (...roles) => (req, res, next) =>
  roles.includes(req.auth?.role) ? next() : res.status(403).json({ message: 'Forbidden.' });