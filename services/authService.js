import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { findByEmail, touchLastLogin } from '../models/staffModel.js';
import { sessionMinutes } from './settingService.js';

export const COOKIE = 'olap_token';
export const cookieOpts = (remember) => ({
  httpOnly: true,
  sameSite: 'lax',
  secure: process.env.NODE_ENV === 'production',
  ...(remember ? { maxAge: 7 * 24 * 60 * 60 * 1000 } : {}),
});
export const signToken = (id, role, remember, minutes) =>
  jwt.sign({ sub: id, role, rem: !!remember }, process.env.JWT_SECRET, { expiresIn: remember ? '7d' : `${minutes}m` });

const DUMMY_HASH = bcrypt.hashSync('dummy-password', 12);

export async function login(email, password, remember) {
  const user = await findByEmail(email.trim().toLowerCase());
  const ok = await bcrypt.compare(password, user?.password_hash || DUMMY_HASH);
  if (!user || !ok || !user.is_active) return null; // deactivated accounts cannot log in

  await touchLastLogin(user.id);
  const token = signToken(user.id, user.role, remember, await sessionMinutes());
  return { token, remember: !!remember, user: { id: user.id, full_name: user.full_name, email: user.email, role: user.role } };
}
