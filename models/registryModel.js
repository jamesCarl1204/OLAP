import { pool } from '../config/db.js';

export async function searchRecords(type, like) {
  const [rows] = await pool.query(
    'SELECT * FROM registry_records WHERE record_type = ? AND full_name LIKE ? ORDER BY full_name LIMIT 20',
    [type, like]);
  return rows;
}

export async function recordExists(type, fullName, eventDate) {
  const [[r]] = await pool.query(
    'SELECT id FROM registry_records WHERE record_type = ? AND full_name = ? AND event_date = ? LIMIT 1',
    [type, fullName, eventDate]);
  return !!r;
}

export async function insertRecord(r) {
  const [res] = await pool.query(
    `INSERT INTO registry_records
      (record_type, full_name, father_name, mother_name, birth_date, birth_place, event_date,
       officiant, sponsors, book_no, page_no, line_no)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
    [r.type, r.full_name, r.father_name, r.mother_name, r.birth_date, r.birth_place, r.event_date,
     r.officiant, r.sponsors, r.book_no, r.page_no, r.line_no]);
  return res.insertId;
}