import { pool } from '../config/db.js';

// Constant table names only, never user input.
export const TABLES = { certificates: 'certificate_requests', baptisms: 'baptism_registrations', masses: 'mass_intentions', marriages: 'marriage_bookings', funerals: 'funeral_requests' };
const IN = 'submitted_at >= ? AND submitted_at < DATE_ADD(?, INTERVAL 1 DAY)';

export async function statusCounts(from, to) {
  const out = {};
  for (const [k, t] of Object.entries(TABLES)) {
    const [rows] = await pool.query(`SELECT status, COUNT(*) AS n FROM ${t} WHERE ${IN} GROUP BY status`, [from, to]);
    out[k] = Object.fromEntries(rows.map((r) => [r.status, Number(r.n)]));
  }
  return out;
}
export async function monthlyCounts(from, to) {
  const out = {};
  for (const [k, t] of Object.entries(TABLES)) {
    const [rows] = await pool.query(`SELECT DATE_FORMAT(submitted_at, '%Y-%m') AS ym, COUNT(*) AS n FROM ${t} WHERE ${IN} GROUP BY ym`, [from, to]);
    out[k] = Object.fromEntries(rows.map((r) => [r.ym, Number(r.n)]));
  }
  return out;
}

export async function massByType(from, to) {
  const [rows] = await pool.query(
    `SELECT t.title, COUNT(*) AS n FROM mass_intentions m JOIN mass_intention_types t ON t.id = m.mass_type_id
     WHERE m.submitted_at >= ? AND m.submitted_at < DATE_ADD(?, INTERVAL 1 DAY) GROUP BY t.title ORDER BY n DESC`, [from, to]);
  return rows.map((r) => ({ title: r.title, n: Number(r.n) }));
}

// Registry (baptism / confirmation by date of the sacrament) + completed marriage bookings.
export async function sacraments(from, to) {
  const [reg] = await pool.query(
    `SELECT record_type, DATE_FORMAT(event_date, '%Y-%m') AS ym, COUNT(*) AS n FROM registry_records
     WHERE event_date BETWEEN ? AND ? GROUP BY record_type, ym`, [from, to]);
  const [wed] = await pool.query(
    `SELECT DATE_FORMAT(COALESCE(confirmed_date, requested_date), '%Y-%m') AS ym, COUNT(*) AS n FROM marriage_bookings
     WHERE status = 'completed' AND COALESCE(confirmed_date, requested_date) BETWEEN ? AND ? GROUP BY ym`, [from, to]);
  return { reg, wed };
}

export async function paymentMethods(from, to) {
  const [rows] = await pool.query(
    `SELECT p.method, COUNT(*) AS n FROM payments p
     LEFT JOIN certificate_requests c ON c.id = p.request_id
     LEFT JOIN baptism_registrations b ON b.id = p.baptism_id
     LEFT JOIN mass_intentions m ON m.id = p.mass_id
     LEFT JOIN marriage_bookings w ON w.id = p.marriage_id
      LEFT JOIN funeral_requests fn ON fn.id = p.funeral_id
          WHERE COALESCE(c.submitted_at, b.submitted_at, m.submitted_at, w.submitted_at, fn.submitted_at) >= ?
       AND COALESCE(c.submitted_at, b.submitted_at, m.submitted_at, w.submitted_at, fn.submitted_at) < DATE_ADD(?, INTERVAL 1 DAY)
      GROUP BY p.method`, [from, to]);
  return rows.map((r) => ({ method: r.method, n: Number(r.n) }));
}

export async function collected(from, to) {
  const [[r]] = await pool.query(
    "SELECT COALESCE(SUM(amount), 0) AS total FROM payments WHERE status = 'verified' AND verified_at >= ? AND verified_at < DATE_ADD(?, INTERVAL 1 DAY)", [from, to]);
  return Number(r.total);
}

export async function rejectionReasons(from, to) {
  const part = (t) => `SELECT LOWER(TRIM(reject_reason)) AS reason FROM ${t} WHERE status = 'rejected' AND reject_reason IS NOT NULL AND ${IN}`;
  const sql = `SELECT reason, COUNT(*) AS n FROM (${Object.values(TABLES).map(part).join(' UNION ALL ')}) x GROUP BY reason ORDER BY n DESC LIMIT 8`;
const [rows] = await pool.query(sql, Array(Object.keys(TABLES).length).fill([from, to]).flat());
  return rows.map((r) => ({ reason: r.reason, n: Number(r.n) }));
}

// Minutes from submission to the priest's approval.
export async function approvalWaits(from, to) {
  const part = (kind, t) => `SELECT TIMESTAMPDIFF(MINUTE, x.submitted_at, a.approved_at) AS mins
    FROM priest_approvals a JOIN ${t} x ON a.kind = '${kind}' AND x.id = a.ref_id
    WHERE a.approved_at >= ? AND a.approved_at < DATE_ADD(?, INTERVAL 1 DAY)`;
  const sql = [part('baptism', TABLES.baptisms), part('mass', TABLES.masses), part('marriage', TABLES.marriages)].join(' UNION ALL ');
  const [rows] = await pool.query(sql, Array(3).fill([from, to]).flat());
  return rows.map((r) => Number(r.mins)).filter((n) => Number.isFinite(n) && n >= 0);
}

// Hours from submission to completion, per service.
export async function processingHours(from, to) {
  const out = {};
  const [cert] = await pool.query(
    `SELECT TIMESTAMPDIFF(HOUR, submitted_at, closed_at) AS h FROM certificate_requests
     WHERE status IN ('released', 'sent') AND closed_at IS NOT NULL AND ${IN}`, [from, to]);
  out.certificates = cert.map((r) => Number(r.h));
  const viaEvents = { baptisms: ['baptism_registrations', 'baptism_id'], masses: ['mass_intentions', 'mass_id'], marriages: ['marriage_bookings', 'marriage_id',], funerals: ['funeral_requests', 'funeral_id']  };
  for (const [k, [t, fk]] of Object.entries(viaEvents)) {
    const [rows] = await pool.query(
      `SELECT TIMESTAMPDIFF(HOUR, x.submitted_at, e.created_at) AS h FROM request_events e JOIN ${t} x ON x.id = e.${fk}
       WHERE e.to_status = 'completed' AND x.submitted_at >= ? AND x.submitted_at < DATE_ADD(?, INTERVAL 1 DAY)`, [from, to]);
    out[k] = rows.map((r) => Number(r.h));
  }
  return out;
}
