import { pool } from '../config/db.js';

// Table names come from this constant only, never from user input.
const TABLES = {
  certificates: 'certificate_requests',
  baptisms: 'baptism_registrations',
  masses: 'mass_intentions',
  marriages: 'marriage_bookings',
    funerals: 'funeral_requests',
};

export async function summary() {
  const byModule = {};
  const monthly = {};
  for (const [key, table] of Object.entries(TABLES)) {
    const [rows] = await pool.query(`SELECT status, COUNT(*) AS n FROM ${table} GROUP BY status`);
    byModule[key] = Object.fromEntries(rows.map((r) => [r.status, Number(r.n)]));

    const [m] = await pool.query(
      `SELECT DATE_FORMAT(submitted_at, '%Y-%m') AS ym, COUNT(*) AS n FROM ${table}
       WHERE submitted_at >= DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 5 MONTH), '%Y-%m-01')
       GROUP BY ym`);
    for (const r of m) (monthly[r.ym] ||= {})[key] = Number(r.n);
  }

  const [pay] = await pool.query(
    'SELECT method, status, COUNT(*) AS n, COALESCE(SUM(amount), 0) AS total FROM payments GROUP BY method, status');
  const [types] = await pool.query(
    'SELECT certificate_type, COUNT(*) AS n FROM certificate_requests GROUP BY certificate_type');

  return { byModule, monthly, pay, types };
}

export async function servicePayments() {
  const [rows] = await pool.query(
    `SELECT p.id, p.method, p.amount, p.status, p.sender_gcash_number, p.sender_account_name,
            p.gcash_reference_no, p.proof_file_id,
            CASE WHEN p.baptism_id IS NOT NULL THEN 'baptism'
                 WHEN p.mass_id IS NOT NULL THEN 'mass'
                 WHEN p.funeral_id IS NOT NULL THEN 'funeral' ELSE 'marriage' END AS kind,
            COALESCE(b.id, m.id, f.id, w.id) AS ref_id,
            COALESCE(b.reference_no, m.reference_no, f.reference_no, w.reference_no) AS reference_no,
            COALESCE(CONCAT_WS(' ', b.child_given, b.child_surname), m.requestor_name, f.deceased_name,
                     CONCAT(w.groom_name, ' & ', w.bride_name)) AS name,
            COALESCE(b.submitted_at, m.submitted_at, f.submitted_at, w.submitted_at) AS submitted_at
     FROM payments p
     LEFT JOIN baptism_registrations b ON b.id = p.baptism_id
     LEFT JOIN mass_intentions m ON m.id = p.mass_id
     LEFT JOIN funeral_requests f ON f.id = p.funeral_id
     LEFT JOIN marriage_bookings w ON w.id = p.marriage_id
     WHERE p.request_id IS NULL
     ORDER BY submitted_at DESC
     LIMIT 500`);
  return rows;
}