import { analytics } from './analyticsService.js';
import * as R from '../models/adminReportModel.js';

const SERVICE = { certificates: 'Certificate requests', baptisms: 'Baptisms', masses: 'Mass Intentions', marriages: 'Marriage Bookings', funerals: 'Burial & Mortuary' };
const METHOD = { gcash: 'GCash', pickup: 'Cash / on pickup' };
const FORMAT = { digital: 'Digital (e-certificate)', hardcopy: 'Hardcopy (pickup)' };
const MARRIAGE = { catholic: 'Catholic', non_catholic: 'Non-Catholic', civil: 'Civil' };
const SEX = { MALE: 'Male', FEMALE: 'Female' };
const AGES = [['0–6 years', 0, 6], ['7–17 years', 7, 17], ['18–35 years', 18, 35], ['36–59 years', 36, 59], ['60+ years', 60, 999]];

const list = (rows, map = {}) => rows.map((r) => ({ label: map[r.k] || r.k, n: Number(r.n) }));

export async function adminReport(q) {
  const base = await analytics(q); // may range, totals, perService, trend, peak, payments...
  const { from, to } = base.range;
  const [rev, formats, purposes, ages, marriage, sex] = await Promise.all([
    R.revenue(from, to), R.certFormats(from, to), R.certPurposes(from, to),
    R.subjectAges(from, to), R.parentsMarriage(from, to), R.deceasedSex(from, to),
  ]);

  const month = {}; const service = {}; const method = {};
  for (const r of rev) {
    const t = Number(r.total); const n = Number(r.n);
    month[r.ym] = (month[r.ym] || 0) + t;
    (service[r.kind] ||= { total: 0, n: 0 }); service[r.kind].total += t; service[r.kind].n += n;
    (method[r.method] ||= { total: 0, n: 0 }); method[r.method].total += t; method[r.method].n += n;
  }

  return {
    ...base,
    revenue: {
      total: base.totals.collected,
      monthly: Object.entries(month).sort(([a], [b]) => a.localeCompare(b)).map(([ym, total]) => ({ ym, total })),
      byService: Object.entries(service).map(([k, v]) => ({ label: SERVICE[k] || k, ...v })),
      byMethod: Object.entries(method).map(([k, v]) => ({ label: METHOD[k] || k, ...v })),
    },
    demographics: {
      formats: list(formats, FORMAT),
      purposes: list(purposes),
      ageGroups: AGES.map(([label, lo, hi]) => ({ label, n: ages.filter((a) => a >= lo && a <= hi).length })).filter((a) => a.n > 0),
      parentsMarriage: list(marriage, MARRIAGE),
      deceasedSex: list(sex, SEX),
    },
  };
}