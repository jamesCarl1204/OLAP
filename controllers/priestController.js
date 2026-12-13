import * as S from '../services/priestService.js';
import { analytics } from '../services/analyticsService.js';
import { HttpError } from '../services/certificateWorkflow.js';
import { findPriestFile } from '../models/priestModel.js';
import { getObject } from '../services/fileStorage.js';

// HttpError -> JSON with its status. Anything else goes to the 500 handler in app.js.
const handle = (fn) => async (req, res) => {
  try { await fn(req, res); } catch (e) {
    if (e instanceof HttpError) return res.status(e.status).json({ message: e.message });
    throw e;
  }
};

function target(req) {
  const { kind } = req.params;
  const id = Number(req.params.id);
  if (!S.KINDS.includes(kind) || !Number.isInteger(id) || id < 1) throw new HttpError(400, 'Invalid request.');
  return { kind, id };
}

export const dashboard = handle(async (_req, res) => res.json(await S.dashboard()));
export const listApprovals = handle(async (_req, res) => res.json(await S.listApprovals()));
export const listRequests = handle(async (_req, res) => res.json(await S.listRequests()));
export const calendar = handle(async (req, res) => res.json(await S.calendar(req.query.month)));
export const getAnalytics = handle(async (req, res) => res.json(await analytics(req.query)));

export const approve = handle(async (req, res) => {
  const { kind, id } = target(req);
  await S.approve(kind, id, req.auth.sub, req.body || {}, req.ip);
  res.json({ ok: true });
});
export const reject = handle(async (req, res) => {
  const { kind, id } = target(req);
  await S.reject(kind, id, req.auth.sub, req.body?.reason, req.ip);
  res.json({ ok: true });
});

export const getProfile = handle(async (req, res) => res.json(await S.profile(req.auth.sub)));
export const updateProfile = handle(async (req, res) => res.json(await S.updateProfile(req.auth.sub, req.body)));
export const changePassword = handle(async (req, res) => { await S.changePassword(req.auth.sub, req.body); res.json({ ok: true }); });

export const details = handle(async (req, res) => { const { kind, id } = target(req); res.json(await S.details(kind, id)); });

// Used by the staff screens (route lives in staffRoutes.js).
export const approvedIds = handle(async (_req, res) => res.json(await S.approvedMap()));

// Priest files: only baptism / mass / marriage documents and proofs, never certificate files.
export const getPriestFile = handle(async (req, res) => {
  const f = await findPriestFile(Number(req.params.id));
  if (!f) return res.status(404).json({ message: 'File not found.' });
  try {
    const obj = await getObject(f.storage_key);
    res.type(f.mime_type);
    res.set('X-Content-Type-Options', 'nosniff');
    res.set('Cache-Control', 'private, no-store');
    obj.Body.on('error', () => res.destroy());
    obj.Body.pipe(res);
  } catch {
    if (!res.headersSent) res.status(404).json({ message: 'File not found.' });
  }
});
