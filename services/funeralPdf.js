import PDFDocument from 'pdfkit';
import { header } from './certificatePdfExtra.js';
import { ymd } from '../utils/format.js';
import { SACRAMENT_KEYS, MORTUARY_RATE, totalInWords } from '../utils/funeral.js';

const L = 56;
const SAC_LABEL = { baptism: 'Baptism', confirmation: 'Confirmation', communion: 'Communion', confession: 'Confession', marriage: 'Marriage', extreme_unction: 'Extreme Unction' };
const fmt = (d) => (d ? new Date(`${ymd(d)}T00:00:00`).toLocaleDateString('en-PH', { year: 'numeric', month: 'long', day: 'numeric' }) : '—');
const php = (n) => Number(n).toLocaleString('en-PH', { minimumFractionDigits: 2 });

// One row of "Label: value" (value bold + underlined), items share the row width equally.
function fields(doc, items) {
  const y = doc.y;
  const w = (doc.page.width - 112) / items.length;
  let bottom = y;
  items.forEach(([label, value], i) => {
    doc.font('Helvetica').fontSize(10.5).text(`${label}: `, L + i * w, y, { width: w - 10, continued: true })
      .font('Helvetica-Bold').text(String(value || '—'), { underline: true });
    bottom = Math.max(bottom, doc.y);
  });
  doc.x = L;
  doc.y = bottom + 7;
}
const section = (doc, W, t) => { doc.moveDown(0.5).font('Helvetica-Bold').fontSize(12).text(t, L, doc.y, { width: W }); doc.moveDown(0.3); };
// parts: [[text, bold?], ...]
function para(doc, W, parts, indent = 0) {
  parts.forEach(([t, bold], i) => {
    doc.font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(10.5);
    const last = i === parts.length - 1;
    if (i === 0) doc.text(t, L + indent, doc.y, { width: W - indent, align: 'justify', continued: !last, lineGap: 3 });
    else doc.text(t, { continued: !last });
  });
  doc.x = L;
  doc.moveDown(0.5);
}

function burial(doc, W, r) {
  const sac = typeof r.sacraments === 'string' ? JSON.parse(r.sacraments) : (r.sacraments || {});
  section(doc, W, 'Deceased Information');
  fields(doc, [['Name', r.deceased_name]]);
  fields(doc, [['Age', r.deceased_age], ['Sex', r.deceased_sex]]);
  fields(doc, [['Husband/Wife / Parents', r.family_of]]);
  fields(doc, [['Date of Death', fmt(r.death_date)], ['Time of Death', r.death_time]]);
  fields(doc, [['Cause of Death', r.death_cause]]);
  section(doc, W, 'Burial Details');
  fields(doc, [['Date of Burial', fmt(r.burial_date)], ['Time of Burial', r.burial_time]]);
  fields(doc, [['Place of Burial', r.burial_place]]);
  section(doc, W, 'Sacraments received');
  for (let i = 0; i < SACRAMENT_KEYS.length; i += 2) {
    fields(doc, SACRAMENT_KEYS.slice(i, i + 2).map((k) => [SAC_LABEL[k], sac[k] ? 'YES' : 'NO']));
  }
  section(doc, W, 'Account / Contact Details');
  fields(doc, [['Person Responsible for Account', r.contact_name]]);
  fields(doc, [['Address', r.contact_address]]);
  fields(doc, [['Contact Number', r.contact_phone], ['Email', r.contact_email]]);
  doc.moveDown(1);
  doc.font('Helvetica-Oblique').fontSize(9.5).fillColor('#566982').text(
    'Print this form and submit it personally to the Parish Office together with the ORIGINAL Death Certificate. '
    + 'The original is for verification only and will be returned to you; the parish keeps a photocopy.', L, doc.y, { width: W });
  doc.fillColor('black');
}

function mortuary(doc, W, r, priest) {
  const total = Number(r.fee_total);
  const rate = Number(r.wake_nights) ? total / Number(r.wake_nights) : 0;

  fields(doc, [['NAME OF DECEASED', r.deceased_name]]);
  fields(doc, [['AGE AND RELIGION', [r.deceased_age, r.deceased_religion].filter(Boolean).join(' / ')]]);
  fields(doc, [['CHILD / SPOUSE OF', r.family_of]]);
  fields(doc, [['CAUSE OF DEATH', r.death_cause]]);
  fields(doc, [['DATE OF DEATH', fmt(r.death_date)]]);
  fields(doc, [['WAKE DATE', fmt(r.wake_date)]]);
  fields(doc, [['BURIAL DATE', fmt(r.burial_date)]]);
  section(doc, W, 'CONTACT DETAILS');
  fields(doc, [['KINATAWAN NG PAMILYA', r.contact_name]]);
  fields(doc, [['RELASYON SA NAMATAY', r.contact_relation]]);
  fields(doc, [['CONTACT NUMBER', r.contact_phone], ['EMAIL', r.contact_email]]);
  fields(doc, [['ADDRESS', r.contact_address]]);
  doc.moveDown(0.6);

  para(doc, W, [['I, '], [r.contact_name, true], [' am '], [r.contact_age || '_____', true], [' years old and residing at '], [r.contact_address, true],
    [' hereby enter into this agreement with '], ['OUR LADY OF THE AIRWAYS PARISH', true], [' represented by the Parish Priest '], [priest, true], [' under the following terms:']]);
  para(doc, W, [['1. That the remains of '], [r.deceased_name, true], [' will be held at the parish mortuary for '], ['OUR LADY OF THE AIRWAYS ', true], ['sa loob ng '], [String(r.wake_nights), true], [' nights.']]);
  para(doc, W, [['2. I agree to pay '], [`${totalInWords(rate) ? `${totalInWords(rate)} ` : ''}(Php ${rate.toLocaleString('en-PH')}) `, true], [' per night of the wake.']]);
  para(doc, W, [['3. I agree to pay the total amount of '], [`${totalInWords(total)} PESOS (PHP ${php(total)})`, true], [' before the wake begins.']]);
  para(doc, W, [['4. On the day of burial, I will settle the full amount due, including any remaining balance.']]);
  para(doc, W, [['5. '], ['I AM RESPONSIBLE', true], [' for ensuring compliance with the parish mortuary rules at the '], ['BISITA', true]]);
  para(doc, W, [['a. The '], ['Bisita', true], [' must be respected as a place of prayer at all times.']], 18);
  para(doc, W, [['b. All forms of gambling are prohibited inside the '], ['Bisita.', true]], 18);
  para(doc, W, [['c. Eating, drinking, and smoking are prohibited inside the '], ['Bisita.', true]], 18);
  para(doc, W, [['d. No item may be removed from the '], ['Bisita ', true], ['nang walang kapahintulutan ng namamamahala nito.']], 18);
  para(doc, W, [['6. Keep the inside and outside of the mortuary clean every day. Do not rely on superstitions.']]);
  para(doc, W, [['SIGNED BY THE PARTIES ', true], ['this agreement on the _______ ng _____________________.']]);

  doc.moveDown(2);
  const y = doc.y;
  doc.moveTo(L, y).lineTo(L + 190, y).stroke();
  doc.moveTo(L + W - 190, y).lineTo(L + W, y).stroke();
  doc.font('Helvetica-Bold').fontSize(9.5)
    .text('OUR LADY OF THE AIRWAYS PARISH', L, y + 4, { width: 190, align: 'center' })
    .text('KINATAWAN NG PAMILYA', L + W - 190, y + 4, { width: 190, align: 'center' });
  doc.x = L;
  doc.y = y + 30;
  doc.font('Helvetica-Bold').fontSize(10.5).text('ADDITIONAL TERMS', L, doc.y, { width: W });
  doc.font('Helvetica').fontSize(10).text(
    'Kung sakali at am problema sa pagbabayad ng pagbuburol, makipagkita agad sa pari ng parokya (Parish Priest) bago pa man magburol. '
    + 'Electricity costs are high. The parish may make reasonable adjustments to electricity usage.',
    L, doc.y + 2, { width: W, align: 'justify' });
}

export function buildFuneralFormPdf(r, priest) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 56 });
    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
    const W = doc.page.width - 112;

    header(doc, W, r.service === 'burial' ? 'BURIAL FORM' : 'MORTUARY SERVICE AGREEMENT');
    doc.font('Helvetica-Bold').fontSize(10).text(`Reference No.: ${r.reference_no}`, L, doc.y - 8, { width: W, align: 'right' });
    doc.moveDown(0.3);
    (r.service === 'burial' ? burial : mortuary)(doc, W, r, priest);
    doc.end();
  });
}