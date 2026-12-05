import PDFDocument from 'pdfkit';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { putBuffer } from './fileStorage.js';

const ASSETS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'assets');
const asset = (f) => { const p = path.join(ASSETS, f); return fs.existsSync(p) ? p : null; };
const ord = (n) => { const s = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); };
const title = (s) => String(s ?? '').toLowerCase().replace(/(^|[\s.-])(\p{L})/gu, (_, a, b) => a + b.toUpperCase());
const dayOf = (d) => {
  if (!d) return '—';
  const x = new Date(d);
  return `${ord(x.getDate())} day of ${x.toLocaleDateString('en-PH', { month: 'long' })}, ${x.getFullYear()}`;
};
const longDate = (d) => new Date(d).toLocaleDateString('en-PH', { year: 'numeric', month: 'long', day: 'numeric' });

const L = 56;

async function make(key, draw) {
  const doc = new PDFDocument({ size: 'A4', margin: 56 });
  const chunks = [];
  doc.on('data', (c) => chunks.push(c));
  const finished = new Promise((res, rej) => { doc.on('end', res); doc.on('error', rej); });
  draw(doc, doc.page.width - 112);
  doc.end();
  await finished;
  await putBuffer(key, Buffer.concat(chunks), 'application/pdf');
  return { storage_key: key };
}

function header(doc, W, heading) {
  const logo = asset('parish-logo.png');
  if (logo) doc.image(logo, L - 10, 40, { height: 72 });
  doc.font('Helvetica-Bold').fontSize(26).text('Our Lady of the Airways Parish', L, 52, { width: W, align: 'center' });
  doc.font('Helvetica').fontSize(9.5).text(
    'Chapel Rd. cor. Ninoy Aquino Avenue, Pasay City\nEmail: airways_parish@yahoo.com\nTelephone: (02) 8851-4371\nMobile Nos. 0956-3647788/0919-4639797',
    L, doc.y + 2, { width: W, align: 'center', lineGap: 2 });
  doc.moveDown(2);
  doc.font('Times-Bold').fontSize(19).text(heading, L, doc.y, { width: W, align: 'center' });
  doc.moveDown(1.5);
}

// parts: [[text, bold?], ...]
function para(doc, W, parts, align = 'justify') {
  parts.forEach(([t, bold], i) => {
    doc.font(bold ? 'Times-Bold' : 'Times-Roman').fontSize(13);
    const last = i === parts.length - 1;
    if (i === 0) doc.text(t, L, doc.y, { width: W, align, continued: !last, lineGap: 4 });
    else doc.text(t, { continued: !last });
  });
  doc.moveDown(1);
}

function signature(doc, W, issued) {
  const sy = Math.max(doc.y + 30, 640);
  const sig = asset('signature.png');
  if (sig) doc.image(sig, 330, sy - 40, { width: 170 });
  doc.font('Times-Bold').fontSize(13).text(String(issued.signed_by || '').replace(/^REV\.\s*/i, 'Rev. '), 300, sy + 10, { width: W - 188, align: 'center' });
  doc.font('Times-Roman').fontSize(12).text('Parish Priest', 300, doc.y, { width: W - 188, align: 'center' });
}

const keyOf = (issued, q) => `certificates/${issued.certificate_no || q.reference_no}.pdf`;

export function buildConfirmationPdf(snapshot, issued) {
  const q = snapshot.request;
  const r = snapshot.record ?? {};
  const father = r.father_name || q.father_name;
  const mother = r.mother_name || q.mother_name;
  const eventDate = r.event_date || q.event_date;
  return make(keyOf(issued, q), (doc, W) => {
    header(doc, W, 'CERTIFICATE OF CONFIRMATION');
    para(doc, W, [
      ['This is to certify that '], [(r.full_name || q.subject_name || '').toUpperCase(), true],
      [', child of '], [title(father) || '—', true], [' and '], [title(mother) || '—', true],
      [', received the Sacrament of Confirmation'],
      ...(eventDate ? [[' on the '], [dayOf(eventDate), true]] : []),
      ...(r.officiant ? [[' by '], [title(r.officiant), true]] : []),
      [', as recorded in the Confirmation Register, Book '], [`${r.book_no || '—'}`, true],
      [', Page '], [`${r.page_no || '—'}`, true], [', Line '], [`${r.line_no || '—'}`, true], ['.'],
    ]);
    para(doc, W, [[`Issued on ${longDate(issued.issued_at)} for the purpose of: `], [String(q.purpose || '').toUpperCase(), true]], 'center');
    signature(doc, W, issued);
  });
}

export function buildNoRecordPdf(snapshot, issued) {
  const q = snapshot.request;
  const baptism = q.certificate_type === 'no_record_baptism';
  const record = baptism ? 'BAPTISMAL' : 'CONFIRMATION';
  const verb = baptism ? 'BAPTIZED' : 'CONFIRMED';
  const sacrament = baptism ? 'BAPTISM' : 'CONFIRMATION';
  const name = (q.subject_name || '').toUpperCase();
  const church = `${title(q.destination_church)}${q.destination_city ? `, ${title(q.destination_city)}` : ''}`;
  return make(keyOf(issued, q), (doc, W) => {
    header(doc, W, 'CERTIFICATE OF NO RECORD');
    para(doc, W, [['To Whom It May Concern:', true]], 'left');
    para(doc, W, [
      ['This is to certify that the '], [`${record} RECORD`, true], [' of '], [name, true],
      [', child of '], [title(q.father_name) || '—', true], [' and '], [title(q.mother_name) || '—', true],
      ...(q.birth_date ? [[' alleged to have been born on '], [longDate(q.birth_date), true], ...(q.birth_place ? [[' in '], [title(q.birth_place), true]] : [])] : []),
      [' was '], [`not ${verb}`, true],
      [' in our parish and cannot be found in the records of this office despite diligent and thorough research.'],
    ]);
    para(doc, W, [
      [`In view of the foregoing, this office cannot issue the `], [`${sacrament} CERTIFICATE`, true], [' of '], [name, true],
      [' as partial requirement in '], [church, true], [' for '], [sacrament, true], ['. Given this '], [dayOf(issued.issued_at), true], ['.'],
    ]);
    signature(doc, W, issued);
  });
}