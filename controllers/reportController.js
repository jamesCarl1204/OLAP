import { summary, servicePayments } from '../models/reportModel.js';
import { recordExists, insertRecord } from '../models/registryModel.js';
import { text, upper, validDate, localToday } from '../utils/validate.js';

function lastSixMonths() {
  const out = [];
  const now = new Date();
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    out.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
  }
  return out;
}

export async function getReports(_req, res) {
  const { byModule, monthly, pay, types } = await summary();

  const payments = { collected: 0, toCollect: 0, toVerify: 0, rejected: 0 };
  for (const r of pay) {
    const total = Number(r.total);
    const n = Number(r.n);
    if (r.status === 'verified') payments.collected += total;
    else if (r.status === 'paid_on_pickup') payments.toCollect += total;
    else if (r.status === 'pending' && r.method === 'gcash') payments.toVerify += n;
    else if (r.status === 'rejected') payments.rejected += n;
  }

  res.json({
    byModule,
    payments,
    certTypes: types.map((t) => ({ type: t.certificate_type, n: Number(t.n) })),
    months: lastSixMonths().map((ym) => ({
    ym, certificates: 0, baptisms: 0, masses: 0, marriages: 0, funerals: 0, ...(monthly[ym] || {}),
    })),
  });
}

export async function listPayments(_req, res) {
  const rows = await servicePayments();
  res.json({
    payments: rows.map((p) => ({
      id: p.id, kind: p.kind, ref_id: p.ref_id, reference_no: p.reference_no, name: p.name,
      method: p.method, status: p.status, amount: p.amount == null ? null : Number(p.amount),
      sender: p.sender_account_name ? `${p.sender_account_name} · ${p.sender_gcash_number}` : null,
      gcash_ref: p.gcash_reference_no, submitted_at: p.submitted_at,
      proof_url: p.proof_file_id ? `/api/staff/files/${p.proof_file_id}` : null,
    })),
  });
}

// Staff adds a Baptism / Confirmation record to the registry (used by the record check).
export async function createRecord(req, res) {
  const b = req.body || {};
  const type = ['baptism', 'confirmation'].includes(b.record_type) ? b.record_type : null;
  if (!type) return res.status(400).json({ message: 'Choose Baptism or Confirmation.' });

  const r = {
    type,
    full_name: upper(b.full_name),
    father_name: upper(b.father_name),
    mother_name: upper(b.mother_name),
    birth_date: text(b.birth_date, 10) || null,
    birth_place: upper(b.birth_place) || null,
    event_date: text(b.event_date, 10),
    officiant: upper(b.officiant) || null,
    sponsors: upper(b.sponsors, 500) || null,
    book_no: text(b.book_no, 20),
    page_no: text(b.page_no, 20),
    line_no: text(b.line_no, 20),
  };

  if (!r.full_name || !r.father_name || !r.mother_name) return res.status(400).json({ message: 'Enter the name and the names of the parents.' });
  if (!validDate(r.event_date) || r.event_date > localToday()) return res.status(400).json({ message: 'Enter a valid date of the sacrament.' });
  if (r.birth_date && (!validDate(r.birth_date) || r.birth_date > r.event_date)) return res.status(400).json({ message: 'Enter a valid date of birth.' });
  if (!r.book_no || !r.page_no || !r.line_no) return res.status(400).json({ message: 'Enter the book, page, and line numbers.' });
  if (await recordExists(type, r.full_name, r.event_date)) return res.status(409).json({ message: 'This record is already in the registry.' });

  res.status(201).json({ ok: true, id: await insertRecord(r) });
}