import path from 'node:path';
import * as S from '../services/adminService.js';
import { HttpError } from '../services/certificateWorkflow.js';
import { getObject } from '../services/fileStorage.js';
import { getReports } from './reportController.js';

// HttpError -> JSON with its status. Anything else goes to the 500 handler in app.js (Express 5).
const handle = (fn) => async (req, res) => {
  try { await fn(req, res); } catch (e) {
    if (e instanceof HttpError) return res.status(e.status).json({ message: e.message });
    throw e;
  }
};
const idOf = (req) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) throw new HttpError(400, 'Invalid id.');
  return id;
};
const who = (req) => [req.auth.sub, req.ip];
const ok = (res) => res.json({ ok: true });

export const dashboard = handle(async (_q, res) => res.json(await S.dashboard()));

export const listUsers = handle(async (_q, res) => res.json(await S.listUsers()));
export const createUser = handle(async (req, res) => res.status(201).json(await S.createUser(req.body, ...who(req))));
export const updateUser = handle(async (req, res) => { await S.updateUser(idOf(req), req.body, ...who(req)); ok(res); });
export const setActive = handle(async (req, res) => { await S.setUserActive(idOf(req), req.body?.active === true, ...who(req)); ok(res); });
export const resetPassword = handle(async (req, res) => { await S.resetPassword(idOf(req), req.body, ...who(req)); ok(res); });

export const listAccountRequests = handle(async (_q, res) => res.json(await S.listAccountRequests()));
export const approveRequest = handle(async (req, res) => res.json(await S.approveAccountRequest(idOf(req), req.body, ...who(req))));
export const rejectRequest = handle(async (req, res) => { await S.rejectAccountRequest(idOf(req), req.body, ...who(req)); ok(res); });
// Public route (see authRoutes.js)
export const submitAccountRequest = handle(async (req, res) => { await S.submitAccountRequest(req.body); res.status(201).json({ ok: true }); });

export const getPermissions = handle(async (_q, res) => res.json(await S.getPermissions()));
export const setPermission = handle(async (req, res) => { await S.setPermission(req.body, ...who(req)); ok(res); });

export const getSettings = handle(async (_q, res) => res.json(await S.getSettings()));
export const updateSettings = handle(async (req, res) => res.json(await S.updateSettings(req.body, ...who(req))));

export const listLogs = handle(async (req, res) => res.json(await S.listLogs(req.query)));
export const reports = getReports;

export const security = handle(async (_q, res) => res.json(await S.security()));
export const createBackup = handle(async (req, res) => res.status(201).json(await S.createBackup(...who(req))));
export const downloadBackup = handle(async (req, res) => {
  const b = await S.getBackupFile(idOf(req), ...who(req));
  const obj = await getObject(b.storage_key);
  res.type('application/json');
  res.set('Content-Disposition', `attachment; filename="${path.basename(b.storage_key)}"`);
  res.set('Cache-Control', 'private, no-store');
  obj.Body.on('error', () => res.destroy());
  obj.Body.pipe(res);
});
