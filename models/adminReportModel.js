import { pool } from '../config/db.js';

const IN = 'submitted_at >= ? AND submitted_at < DATE_ADD(?, INTERVAL 1 DAY)';

export async function revenue(from, to) {
  const [rows] = await pool.query(
    `SELECT DATE_FORMAT(p.verified_at, '%Y-%m') AS ym,
            CASE WHEN p.request_id IS NOT NULL THEN 'certificates' WHEN p.baptism_id IS NOT NULL THEN 'baptisms'
                 WHEN p.mass_id IS NOT NULL THEN 'masses' WHEN p.marriage_id IS NOT NULL THEN 'marriages' ELSE 'funerals' END AS kind,
            p.method, SUM(p.amount) AS total, COUNT(*) AS n
     FROM payments p
     WHERE p.status = 'verified' AND p.verified_at >= ? AND p.verified_at < DATE_ADD(?, INTERVAL 1 DAY)
     GROUP BY ym, kind, p.method`, [from, to]);
  return rows;
}
export async function certFormats(from, to) {
  const [rows] = await pool.query(`SELECT format AS k, COUNT(*) AS n FROM certificate_requests WHERE ${IN} GROUP BY format`, [from, to]);
  return rows;
}
export async function certPurposes(from, to) {
  const [rows] = await pool.query(
    `SELECT purpose AS k, COUNT(*) AS n FROM certificate_requests WHERE purpose IS NOT NULL AND ${IN} GROUP BY purpose ORDER BY n DESC`, [from, to]);
  return rows;
}
export async function subjectAges(from, to) {
  const [rows] = await pool.query(
    `SELECT TIMESTAMPDIFF(YEAR, birth_date, submitted_at) AS age FROM certificate_requests WHERE birth_date IS NOT NULL AND ${IN}
     UNION ALL
     SELECT TIMESTAMPDIFF(YEAR, child_birth_date, submitted_at) FROM baptism_registrations WHERE child_birth_date IS NOT NULL AND ${IN}`,
    [from, to, from, to]);
  return rows.map((r) => Number(r.age));
}
export async function parentsMarriage(from, to) {
  const [rows] = await pool.query(`SELECT marriage_kind AS k, COUNT(*) AS n FROM baptism_registrations WHERE ${IN} GROUP BY marriage_kind`, [from, to]);
  return rows;
}
export async function deceasedSex(from, to) {
  const [rows] = await pool.query(
    `SELECT deceased_sex AS k, COUNT(*) AS n FROM funeral_requests WHERE service = 'burial' AND deceased_sex IS NOT NULL AND ${IN} GROUP BY deceased_sex`, [from, to]);
  return rows;
}