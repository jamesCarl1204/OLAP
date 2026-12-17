import * as S from '../services/announcementService.js';
import { HttpError } from '../services/certificateWorkflow.js';
import { findPublicImage } from '../models/announcementModel.js';
import { getObject } from '../services/fileStorage.js';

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

// public
export const listPublic = handle(async (_q, res) => res.json(await S.listPublic()));
export const getPublic = handle(async (req, res) => res.json(await S.getPublic(idOf(req))));
export const publicImage = handle(async (req, res) => {
  const f = await findPublicImage(idOf(req));
  if (!f) return res.status(404).json({ message: 'Image not found.' });
  try {
    const obj = await getObject(f.storage_key);
    res.type(f.mime_type);
    res.set('X-Content-Type-Options', 'nosniff');
    res.set('Cache-Control', 'public, max-age=300');
    obj.Body.on('error', () => res.destroy());
    obj.Body.pipe(res);
  } catch {
    if (!res.headersSent) res.status(404).json({ message: 'Image not found.' });
  }
});

// staff / admin
export const list = handle(async (_q, res) => res.json(await S.listAll()));
export const create = handle(async (req, res) => res.status(201).json(await S.create(req.body, req.file, ...who(req))));
export const update = handle(async (req, res) => { await S.update(idOf(req), req.body, req.file, ...who(req)); res.json({ ok: true }); });
export const publish = handle(async (req, res) => { await S.setPublished(idOf(req), req.body?.published === true, ...who(req)); res.json({ ok: true }); });
export const remove = handle(async (req, res) => { await S.remove(idOf(req), ...who(req)); res.json({ ok: true }); });