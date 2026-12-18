import * as S from '../services/funeralService.js';
import { runFuneralAction } from '../services/funeralWorkflow.js';
import { HttpError } from '../services/certificateWorkflow.js';
import { ValidationError } from '../utils/validate.js';
import * as M from '../models/funeralModel.js';
import { getSettings } from '../models/adminModel.js';
import { buildFuneralFormPdf } from '../services/funeralPdf.js';

const handle = (fn) => async (req, res) => {
  try { await fn(req, res); } catch (e) {
    if (e instanceof ValidationError) return res.status(400).json({ message: e.message });
    if (e instanceof HttpError) return res.status(e.status).json({ message: e.message });
    throw e; // Express 5 forwards this to the 500 handler in app.js
  }
};
const idOf = (req) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) throw new HttpError(400, 'Invalid id.');
  return id;
};

async function sendPdf(res, row) {
  const s = await getSettings(['parish_priest']);
  const buf = await buildFuneralFormPdf(row, s.parish_priest || 'REV. FR. RICARDO F. VALENCIA, JR.');
  res.type('application/pdf');
  res.set('Content-Disposition', `inline; filename="${row.reference_no}.pdf"`);
  res.set('Cache-Control', 'private, no-store');
  res.send(buf);
}

// ---- public (no login) ----
export const createFuneral = handle(async (req, res) =>
  res.status(201).json(await S.submitFuneral(req.params.service, req.body, req.file)));

export const publicFormPdf = handle(async (req, res) => {
  const row = await M.findByRef(String(req.params.ref).slice(0, 30), String(req.query.t || '').slice(0, 40));
  if (!row) return res.status(404).json({ message: 'Form not found.' });
  await sendPdf(res, row);
});

export const uploadProof = handle(async (req, res) => {
  await S.uploadFuneralProof(req.params.ref, req.query.t, req.body || {}, req.file);
  res.json({ ok: true });
});

// ---- staff ----
export const listFunerals = handle(async (_req, res) => res.json(await S.listFuneralsForStaff()));

export const actFuneral = handle(async (req, res) => {
  await runFuneralAction(idOf(req), req.params.action, req.body || {}, req.auth.sub);
  res.json({ ok: true });
});

export const staffFormPdf = handle(async (req, res) => {
  const row = await M.findById(idOf(req));
  if (!row) return res.status(404).json({ message: 'Form not found.' });
  await sendPdf(res, row);
});