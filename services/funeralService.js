import { pool } from '../config/db.js';
import { REF_CODES } from '../utils/reference.js';
import { bad, text, upper, PHONE, EMAIL, validDate, localToday, sniff } from '../utils/validate.js';
import { ymd } from '../utils/format.js';
import { HttpError } from './certificateWorkflow.js';
import { storeFile, removeStored } from './fileStorage.js';
import { insertFile } from '../models/certificateModel.js';
import * as M from '../models/funeralModel.js';
import { notify, flush } from './funeralNotify.js';
import { FINAL, MORTUARY_RATE, MORTUARY_MAX_NIGHTS, SACRAMENT_KEYS, payStatusOf } from '../utils/funeral.js';
import { getFees } from './settingService.js';

// ---------- public: parse the two forms ----------
function common(b) {
  const d = {
    deceased_name: upper(b.deceasedName), family_of: upper(b.familyOf),
    death_date: text(b.deathDate, 10), death_time: text(b.deathTime, 30) || null, death_cause: upper(b.cause),
    contact_name: upper(b.contactName), contact_address: upper(b.address, 500),
    contact_phone: text(b.phone, 30), contact_email: text(b.email).toLowerCase(),
    consent_version: 'v1',
  };
  if (!d.deceased_name || !d.family_of || !d.death_cause) bad('Complete the name of the deceased, the family information, and the cause of death.');
  if (!validDate(d.death_date) || d.death_date > localToday()) bad('Enter a valid date of death.');
  if (!d.contact_name || !d.contact_address) bad('Complete the name and address of the family representative.');
  if (!PHONE.test(d.contact_phone.replace(/[\\s-]/g, ''))) bad('Enter a valid mobile number, e.g. 0917 123 4567.');
  if (!EMAIL.test(d.contact_email)) bad('Enter a valid email address. Notifications are sent here.');
  if (b.consent !== 'true') bad('Please agree to the data privacy notice to continue.');
  return d;
}

function parseBurial(b) {
  const d = common(b);
  let sac = {};
  try { sac = JSON.parse(b.sacraments || '{}'); } catch { /* ignore */ }
  Object.assign(d, {
    service: 'burial', deceased_age: text(b.age, 10), deceased_sex: upper(b.sex, 10),
    burial_date: text(b.burialDate, 10), burial_time: text(b.burialTime, 30), burial_place: upper(b.burialPlace),
    sacraments: JSON.stringify(Object.fromEntries(SACRAMENT_KEYS.map((k) => [k, sac?.[k] === true]))),
    fee_total: null, // the parish sets the burial fee when the payment is recorded
  });
  if (!d.deceased_age) bad('Enter the age of the deceased.');
  if (!['MALE', 'FEMALE'].includes(d.deceased_sex)) bad('Select the sex of the deceased.');
  if (!validDate(d.burial_date) || d.burial_date < localToday() || d.burial_date < d.death_date) bad('Enter a valid date of burial.');
  if (!d.burial_time || !d.burial_place) bad('Enter the time and place of burial.');
  return d;
}

function parseMortuary(b, rate) {
  const d = common(b);
  const nights = Number(b.nights);
  Object.assign(d, {
    service: 'mortuary', deceased_age: text(b.age, 10), deceased_religion: upper(b.religion, 100),
    wake_date: text(b.wakeDate, 10), wake_nights: nights, burial_date: text(b.burialDate, 10),
    contact_relation: upper(b.relation, 100), contact_age: text(b.contactAge, 10),
     fee_total: nights * rate,
  });
  if (!d.deceased_age || !d.deceased_religion) bad('Enter the age and religion of the deceased.');
  if (!d.contact_relation || !d.contact_age) bad("Enter the representative's relationship to the deceased and age.");
  if (!Number.isInteger(nights) || nights < 1 || nights > MORTUARY_MAX_NIGHTS) bad(`Number of nights must be 1 to ${MORTUARY_MAX_NIGHTS}.`);
  if (!validDate(d.wake_date) || d.wake_date < d.death_date) bad('Enter a valid date of pagbuburol.');
  if (!validDate(d.burial_date) || d.burial_date < d.wake_date || d.burial_date < localToday()) bad('Enter a valid date of paglilibing.');
  return d;
}
const PARSERS = { burial: parseBurial, mortuary: parseMortuary };

function parsePayment(b, file) {
  const method = text(b.method, 20);
  if (!['gcash', 'pickup'].includes(method)) bad('Select a payment method.');
  const payment = { method, sender_number: null, sender_name: null, gcash_ref: null };
  let kind = null;
  if (method === 'gcash') {
    payment.gcash_ref = text(b.gcashRef, 50) || null;
    if (file) { // proof is optional here: the requester may upload it later
      payment.sender_number = text(b.gcashNumber, 30);
      payment.sender_name = upper(b.gcashName);
      if (!PHONE.test(payment.sender_number.replace(/[\\s-]/g, ''))) bad("Enter the sender's GCash number.");
      if (!payment.sender_name) bad("Enter the sender's account name.");
      kind = sniff(file.buffer);
      if (!kind) bad('Proof of payment must be a JPG, PNG, or PDF file.');
    }
  }
  return { payment, kind };
}

export async function submitFuneral(service, body, file) {
  if (!Object.hasOwn(PARSERS, service)) bad('Unknown service.');
  const { fee_mortuary_night } = await getFees();
  const d = PARSERS[service](body || {}, fee_mortuary_night);
  const { payment, kind } = parsePayment(body || {}, file);
  const stored = kind ? await storeFile(file, kind, 'payment-proofs') : null;

  let out;
  try {
    out = await M.createFuneralRequest({ code: REF_CODES[service], d, payment, proof: stored });
  } catch (e) {
    if (stored) await removeStored([stored]);
    throw e;
  }
  try { // a notification problem must never undo the saved request
    await notify(pool, await M.findById(out.id), 'submitted');
    flush();
  } catch (e) { console.error('Funeral notice failed', e.message); }
  return { reference_no: out.referenceNo, token: out.token };
}

// ---------- public: upload / replace GCash proof later ----------
export async function uploadFuneralProof(ref, token, b, file) {
  if (!file) bad('Upload your proof of payment.');
  const kind = sniff(file.buffer);
  if (!kind) bad('Proof of payment must be a JPG, PNG, or PDF file.');
  const number = text(b.gcashNumber, 30);
  const name = upper(b.gcashName);
  if (!PHONE.test(number.replace(/[\\s-]/g, ''))) bad("Enter the sender's GCash number.");
  if (!name) bad("Enter the sender's account name.");

  const row = await M.findByRef(text(ref, 30), text(token, 40));
  if (!row) throw new HttpError(404, 'Request not found.');
  if (FINAL.includes(row.status)) bad('This request is already closed.');
  if (payStatusOf(row) === 'paid') bad('The payment was already recorded.');

  const stored = await storeFile(file, kind, 'payment-proofs');
  const c = await M.getConnection();
  try {
    await c.beginTransaction();
    const fileId = await insertFile(c, stored);
    await M.attachProof(c, row.pay_id, fileId, { number, name, ref: text(b.gcashRef, 50) || null });
    await M.logEvent(c, row.id, null, 'status_changed', row.status, row.status, 'Proof of payment uploaded by the requester.');
    await notify(c, row, 'payment_review');
    await c.commit();
  } catch (e) {
    await c.rollback();
    await removeStored([stored]);
    throw e;
  } finally {
    c.release();
  }
  flush();
}

// ---------- staff: list ----------
const asObj = (v) => (typeof v === 'string' ? JSON.parse(v) : v) || {};
const kb = (n) => Math.max(1, Math.round(n / 1024));

const toStaff = (r) => ({
  id: r.id, reference_no: r.reference_no, service: r.service, status: r.status,
  deceased_name: r.deceased_name, deceased_age: r.deceased_age, deceased_sex: r.deceased_sex, deceased_religion: r.deceased_religion,
  family_of: r.family_of, death_date: ymd(r.death_date), death_time: r.death_time, death_cause: r.death_cause,
  burial_date: ymd(r.burial_date), burial_time: r.burial_time, burial_place: r.burial_place,
  sacraments: asObj(r.sacraments), wake_date: ymd(r.wake_date), wake_nights: r.wake_nights,
  contact: { name: r.contact_name, relation: r.contact_relation, age: r.contact_age, address: r.contact_address, phone: r.contact_phone, email: r.contact_email },
  fee_total: r.fee_total == null ? null : Number(r.fee_total),
  confirmed_date: ymd(r.confirmed_date), confirmed_time: r.confirmed_time, assigned_priest: r.assigned_priest,
  docs_verified: !!r.docs_verified, reject_reason: r.reject_reason, submitted_at: r.submitted_at,
  payment: {
    method: r.pay_method, status: payStatusOf(r),
    sender_gcash_number: r.sender_gcash_number, sender_account_name: r.sender_account_name,
    gcash_ref: r.gcash_reference_no, reject_reason: r.pay_reject_reason,
    proof: r.proof_file_id ? {
      type: r.proof_mime?.startsWith('image/') ? 'image' : 'pdf', url: `/api/staff/files/${r.proof_file_id}`,
      name: r.proof_name, size_kb: kb(r.proof_size), uploaded_at: r.proof_uploaded_at,
    } : null,
  },
});

export async function listFuneralsForStaff() {
  const [rows, evts] = await Promise.all([M.listFuneralRows(), M.listFuneralEvents()]);
  const events = {};
  for (const e of evts) (events[e.ref_id] ||= []).push({ note: e.note, actor: e.full_name || 'Requester', at: e.created_at });
  return { funerals: rows.map(toStaff), events };
}