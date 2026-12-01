import 'dotenv/config';
import fs from 'node:fs';
import mysql from 'mysql2/promise';

const file = process.argv[2];
const sql = fs.readFileSync(file, 'utf8');

const conn = await mysql.createConnection({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || 4000),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  ssl: { minVersion: 'TLSv1.2', rejectUnauthorized: true },
  multipleStatements: true,
});

await conn.query(sql);
console.log('Done: schema imported.');
await conn.end();