import { runModuleAction } from '../services/staffModuleWorkflow.js';
import { HttpError } from '../services/certificateWorkflow.js';
import { listRegistry, listCompletedMarriages, retryEmail } from '../models/staffModuleModel.js';
import { ymd } from '../utils/format.js';

const actOn = (kind) => async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) return res.status(400).json({ message: 'Invalid request.' });
  try {
    await runModuleAction(kind, id, req.params.action, req.body || {}, req.auth.sub);
    res.json({ ok: true });
  } catch (e) {
    if (e instanceof HttpError) return res.status(e.status).json({ message: e.message });
    throw e;
  }
};
export const actBaptism = actOn('baptism');
export const actMass = actOn('mass');
export const actMarriage = actOn('marriage');

export async function retryEmailCtl(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) return res.status(400).json({ message: 'Invalid email.' });
  if (!(await retryEmail(id))) return res.status(409).json({ message: 'Only failed emails can be retried.' });
  res.json({ ok: true });
}

export async function listRecords(_req, res) {
  const [reg, wed] = await Promise.all([listRegistry(), listCompletedMarriages()]);
  res.json({
    registry: reg.map((g) => ({
      id: g.id, record_type: g.record_type, full_name: g.full_name, father_name: g.father_name, mother_name: g.mother_name,
      birth_date: ymd(g.birth_date), birth_place: g.birth_place, event_date: ymd(g.event_date), officiant: g.officiant,
      sponsors: g.sponsors ? g.sponsors.split(';').map((s) => s.trim()).filter(Boolean) : [],
      book_no: g.book_no, page_no: g.page_no, line_no: g.line_no,
    })),
    marriages: wed.map((m) => ({
      id: m.id, groom_name: m.groom_name, bride_name: m.bride_name, marriage_date: ymd(m.marriage_date),
      officiant: '—', witnesses: '—', book_no: '—', page_no: '—', line_no: '—',
    })),
  });
}