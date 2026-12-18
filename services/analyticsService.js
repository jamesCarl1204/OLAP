import * as A from '../models/analyticsModel.js';
import * as P from '../models/priestModel.js';
import { HttpError } from './certificateWorkflow.js';
import { ymd } from '../utils/format.js';
import { validDate, localToday } from '../utils/validate.js';

const LABEL = { certificates: 'Certificate requests', baptisms: 'Baptisms', masses: 'Mass Intentions', marriages: 'Marriage Bookings', funerals: 'Burial & Mortuary' };
const PENDING = { certificates: ['submitted', 'payment_check', 'record_check'], baptisms: ['pending'], masses: ['pending'], marriages: ['pending'],funerals: ['submitted', 'for_physical_submission', 'under_verification', 'processing', 'pending_payment']};
const DONE = { certificates: ['ready', 'released', 'sent'], baptisms: ['approved', 'completed'], masses: ['approved', 'completed'], marriages: ['approved', 'completed'],  funerals: ['confirmed', 'completed']};
const sum = (o, keys) => keys.reduce((t, k) => t + (o?.[k] || 0), 0);
const avg = (a) => (a.length ? a.reduce((t, n) => t + n, 0) / a.length : null);
const pct = (cur, prev) => (prev > 0 ? Math.round(((cur - prev) / prev) * 1000) / 10 : null);

function monthList(from, to) {
  const out = [];
  let [y, m] = from.slice(0, 7).split('-').map(Number);
  const [ty, tm] = to.slice(0, 7).split('-').map(Number);
  while (y < ty || (y === ty && m <= tm)) {
    out.push(`${y}-${String(m).padStart(2, '0')}`);
    if (++m > 12) { m = 1; y++; }
  }
  return out;
}

function rangeOf(q) {
  const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - 5);
  const from = String(q.from || ymd(d));
  const to = String(q.to || localToday());
  if (!validDate(from) || !validDate(to)) throw new HttpError(400, 'Choose a valid date range.');
  if (from > to) throw new HttpError(400, 'The "From" date must not be later than the "To" date.');
  if ((new Date(to) - new Date(from)) / 864e5 > 1830) throw new HttpError(400, 'The date range is too long (5 years max).');
  return { from, to };
}

export async function analytics(q) {
  const { from, to } = rangeOf(q);
  const t = new Date();
  const today = ymd(t);
  const in30 = ymd(new Date(t.getFullYear(), t.getMonth(), t.getDate() + 30));

  const [status, monthly, mass, sac, pay, collected, rej, waits, proc, schedule, pendingNow] = await Promise.all([
    A.statusCounts(from, to), A.monthlyCounts(from, to), A.massByType(from, to), A.sacraments(from, to),
    A.paymentMethods(from, to), A.collected(from, to), A.rejectionReasons(from, to), A.approvalWaits(from, to),
    A.processingHours(from, to), P.listSchedule(today, in30), P.listPending(1000),
  ]);

  const keys = Object.keys(LABEL);
  const perService = keys.map((k) => ({
    key: k, label: LABEL[k],
    total: Object.values(status[k] || {}).reduce((s, n) => s + n, 0),
    pending: sum(status[k], PENDING[k]), processed: sum(status[k], DONE[k]),
    hold: sum(status[k], ['on_hold']), rejected: sum(status[k], ['rejected']),
  }));

  const months = monthList(from, to);
  const trend = months.map((ym) => {
    const row = { ym };
    row.total = keys.reduce((s, k) => { row[k] = monthly[k][ym] || 0; return s + row[k]; }, 0);
    return row;
  }).map((r, i, a) => ({ ...r, change: i ? pct(r.total, a[i - 1].total) : null }));

  // Peak seasons: busiest calendar months per service (all years in the range added together).
  const peakRows = keys.map((k) => {
    const counts = Array(12).fill(0);
    for (const [ym, n] of Object.entries(monthly[k])) counts[Number(ym.slice(5)) - 1] += n;
    return { key: k, label: LABEL[k], counts, max: Math.max(...counts) };
  }).filter((r) => r.max > 0);

  // Sacramental counts
  const sm = {};
  const bump = (ym, key, n) => { (sm[ym] ||= { ym, baptism: 0, confirmation: 0, marriage: 0 })[key] += Number(n); };
  for (const r of sac.reg) bump(r.ym, r.record_type, r.n);
  for (const r of sac.wed) bump(r.ym, 'marriage', r.n);
  const sacMonthly = Object.values(sm).sort((a, b) => a.ym.localeCompare(b.ym));
  const sy = {};
  for (const r of sacMonthly) {
    const y = r.ym.slice(0, 4);
    sy[y] ||= { year: y, baptism: 0, confirmation: 0, marriage: 0 };
    for (const k of ['baptism', 'confirmation', 'marriage']) sy[y][k] += r[k];
  }

  const massPeak = Object.entries(monthly.masses).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([ym, n]) => ({ ym, n }));

  const days = {};
  for (const s of schedule.filter((x) => ['baptism', 'marriage'].includes(x.kind) && x.status !== 'completed')) {
    const d = ymd(s.d);
    (days[d] ||= { date: d, baptism: 0, marriage: 0, total: 0 })[s.kind] += 1;
    days[d].total += 1;
  }

  const ageMins = pendingNow.map((p) => (Date.now() - new Date(p.submitted_at).getTime()) / 60000);
  const payTotal = pay.reduce((s, p) => s + p.n, 0);

  return {
    range: { from, to },
    totals: {
      total: perService.reduce((s, p) => s + p.total, 0), pending: perService.reduce((s, p) => s + p.pending, 0),
      processed: perService.reduce((s, p) => s + p.processed, 0), rejected: perService.reduce((s, p) => s + p.rejected, 0),
      collected,
    },
    perService,
    trend: trend.some((r) => r.total > 0) ? trend : [],
    peak: { rows: peakRows },
    sacraments: { monthly: sacMonthly, yearly: Object.values(sy).sort((a, b) => a.year.localeCompare(b.year)) },
    mass: { byType: mass, peakMonths: massPeak },
    workload: Object.values(days).sort((a, b) => a.date.localeCompare(b.date)),
    approval: {
      count: waits.length, avgMins: avg(waits), maxMins: waits.length ? Math.max(...waits) : null,
      waitingNow: pendingNow.length, longestWaitingMins: ageMins.length ? Math.round(Math.max(...ageMins)) : null,
    },
    processing: keys.map((k) => ({ key: k, label: LABEL[k], count: proc[k].length, avgDays: proc[k].length ? avg(proc[k]) / 24 : null })).filter((p) => p.count > 0),
    payments: pay.map((p) => ({ method: p.method, n: p.n, pct: payTotal ? Math.round((p.n / payTotal) * 1000) / 10 : 0 })),
    rejections: rej,
  };
}
