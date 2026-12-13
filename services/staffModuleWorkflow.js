import * as M from '../models/staffModuleModel.js';
import { markPaymentVerified, markPaymentRejected } from '../models/certificateModel.js';
import { HttpError } from './certificateWorkflow.js';
import { text, validDate, localToday } from '../utils/validate.js';
import { ymd } from '../utils/format.js';
import { processOutbox } from './emailService.js';
import { isCleared } from '../models/priestModel.js';

const bad = (m, s = 400) => new HttpError(s, m);
const need = (ok, m) => { if (!ok) throw bad(m, 409); };
const SIGN = '\n\nThank you!\nOUR LADY OF THE AIRWAYS PARISH';
const CLOSED = ['completed', 'rejected'];
const asArray = (v) => (typeof v === 'string' ? JSON.parse(v) : v) || [];
const payOk = (r) => ['verified', 'paid_on_pickup'].includes(r.pay_status);
const longDay = (d) => new Date(`${ymd(d)}T00:00:00Z`)
  .toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });

const KINDS = {
  baptism: {
    open: ['pending', 'on_hold'], label: 'Baptism request', who: (r) => r.parent_print_name,
    rejectSubject: 'Your Baptism Request Could Not Be Approved',
    rejectTail: 'NO REQUIREMENTS, NO BAPTISM. Please contact the parish office.',
  },
  mass: {
    open: ['pending'], label: 'Mass Intention request', who: (r) => r.requestor_name,
    rejectSubject: 'Your Mass Intention Request Could Not Be Approved',
    rejectTail: 'Please contact the Parish Office.',
  },
  marriage: {
    open: ['pending', 'on_hold'], label: 'Marriage booking', who: (r) => r.contact_name,
    rejectSubject: 'Your Marriage Booking Could Not Be Approved',
    rejectTail: 'Please contact the parish office.',
  },
};

// ---- helpers ----
function reasonOf(b) {
  const v = String(b.reason ?? '').trim();
  if (v.length < 3) throw bad('Enter a reason.');
  if (v.length > 500) throw bad('The reason is too long (500 characters max).');
  return v;
}

function schedOf(b) {
  const date = text(b.date, 10);
  const time = text(b.time, 30);
  if (!validDate(date) || date < localToday()) throw bad('Choose a valid confirmed date.');
  if (!time) throw bad('Choose a confirmed time.');
  return { date, time };
}

async function move(c, kind, r, to, u, note) {
  await M.setStatus(c, kind, r.id, to);
  await M.logEvent(c, kind, r.id, u, 'status_changed', r.status, to, note);
  r.status = to;
}

// Queues an email if the requester gave an address (Mass email is optional).
async function mail(c, kind, r, u, key, subject, body) {
  if (!r.contact_email) {
    await M.logEvent(c, kind, r.id, u, 'email_sent', null, null, 'No email address on file. Contact the requester by phone.');
    return;
  }
  await M.queueEmail(c, kind, r.id, { toEmail: r.contact_email, key, subject: subject.slice(0, 255), body });
  await M.logEvent(c, kind, r.id, u, 'email_sent', null, null, `Email queued to ${r.contact_email}.`);
}

const isOpen = (kind, r) => need(KINDS[kind].open.includes(r.status), 'This request is no longer open.');

// ---- actions shared by all three ----
const common = {
  async 'verify-payment'(c, kind, r, _b, u) {
    isOpen(kind, r);
    need(r.pay_id && ['pending', 'rejected'].includes(r.pay_status), 'There is no payment to verify.');
    await markPaymentVerified(c, r.pay_id, u);
    await M.logEvent(c, kind, r.id, u, 'payment_verified', null, null,
      r.pay_method === 'gcash' ? 'Payment verified.' : 'Cash payment recorded.');
  },

  async 'reject-payment'(c, kind, r, b, u) {
    isOpen(kind, r);
    need(r.pay_method === 'gcash' && r.pay_status === 'pending', 'Only a pending GCash payment can be rejected.');
    const why = reasonOf(b);
    await markPaymentRejected(c, r.pay_id, why);
    await M.logEvent(c, kind, r.id, u, 'payment_rejected', null, null, `Payment rejected: ${why}`);
    await mail(c, kind, r, u, 'payment_rejected', `Payment problem with ${r.reference_no}`,
      `Hello, ${KINDS[kind].who(r)}!\n\nWe could not verify the payment for your ${KINDS[kind].label} (${r.reference_no}).\n\nReason: ${why}\n\nPlease contact the Parish Office.${SIGN}`);
  },

  async reject(c, kind, r, b, u) {
    isOpen(kind, r);
    const why = reasonOf(b);
    await M.setReject(c, kind, r.id, why);
    await move(c, kind, r, 'rejected', u, `Rejected: ${why}`);
    const k = KINDS[kind];
    await mail(c, kind, r, u, 'rejected', k.rejectSubject,
      `Hello, ${k.who(r)}!\n\nYour ${k.label} (${r.reference_no}) could not be approved.\n\nReason: ${why}\n\n${k.rejectTail}${SIGN}`);
  },

  async complete(c, kind, r, _b, u) {
    need(r.status === 'approved', 'Only approved requests can be marked as completed.');
    await move(c, kind, r, 'completed', u, 'Marked as completed.');
  },
};

// hold/resume: baptism and marriage only
const holdable = {
  async hold(c, kind, r, b, u) {
    need(r.status === 'pending', 'Only pending requests can be put on hold.');
    const why = text(b.reason, 500);
    await move(c, kind, r, 'on_hold', u, why ? `On hold: ${why}` : 'Put on hold.');
    if (why) await mail(c, kind, r, u, 'on_hold', `Your request ${r.reference_no} is on hold`,
      `Hello, ${KINDS[kind].who(r)}!\n\nYour ${KINDS[kind].label} (${r.reference_no}) has been put on hold.\n\nReason: ${why}\n\nPlease contact the parish office.${SIGN}`);
  },
  async resume(c, kind, r, _b, u) {
    need(r.status === 'on_hold', 'Only requests on hold can be resumed.');
    await move(c, kind, r, 'pending', u, 'Request resumed.');
  },
};

// ---- per-module actions ----
const BAPTISM = {
  ...common, ...holdable,

  async approve(c, kind, r, b, u) {
    isOpen(kind, r);
    need(await isCleared(c, kind, r.id), "Waiting for the Parish Priest's approval.");
    const have = await M.baptismDocTypes(c, r.id);
    const missing = [
      ['birth_certificate', 'Birth Certificate', true],
      ['marriage_contract', 'Marriage Contract', !!r.married_legally],
      ['no_record', 'Certificate of No Record', !!r.late_birth_reg],
    ].filter(([k, , req]) => req && !have.includes(k)).map(([, l]) => l);
    need(missing.length === 0, `NO REQUIREMENTS, NO BAPTISM. Missing: ${missing.join(', ')}.`);
    need(payOk(r), 'The payment is not verified.');

    const { date, time } = schedOf(b);
    const type = await M.baptismType(c, r.baptism_type_id);
    if (type) {
      const day = new Date(`${date}T00:00:00Z`).getUTCDay();
      if (!asArray(type.weekdays).includes(day)) throw bad(`${type.title} is not available on that day.`);
      if (!asArray(type.times).includes(time)) throw bad('Choose one of the allowed times for this baptism type.');
    }

    await M.setSchedule(c, kind, r.id, date, time);
    await move(c, kind, r, 'approved', u, `Approved for ${date} ${time}.`);
    const child = [r.child_given, r.child_middle, r.child_surname].filter(Boolean).join(' ');
    await mail(c, kind, r, u, 'approved', 'Your Baptism Schedule Is Confirmed',
      `Hello, ${r.parent_print_name}!\n\nYour Baptism request for ${child} has been approved.\n\nSchedule: ${longDay(date)}, ${time} (${type?.title ?? 'Baptism'})\nRequest Reference Number: ${r.reference_no}\n\nPlease arrive at least one (1) hour before the scheduled baptism.\nOn the day of the baptism, please bring the hard copies (xerox) of all the requirements and your payment receipt for verification.${SIGN}`);
  },

  // Register details written by staff after the baptism.
  async complete(c, kind, r, b, u) {
    need(r.status === 'approved', 'Only approved registrations can be completed.');
    const up = (v) => text(v, 255).toUpperCase() || null;
    const info = {
      baptized_by: up(b.priest), received_by_name: up(b.received_by),
      book_no: text(b.book, 20) || null, page_no: text(b.page, 20) || null, line_no: text(b.line, 20) || null,
      stipend: null,
    };
    if (!info.baptized_by || !info.book_no || !info.page_no || !info.line_no)
      throw bad('Enter the priest and the book, page, and line numbers.');
    const s = text(b.stipend, 20);
    if (s) { if (Number.isNaN(Number(s))) throw bad('The stipend must be a number.'); info.stipend = Number(s); }
    await M.saveBaptismStaff(c, r.id, info);
    await M.addBaptismToRegistry(c, r.id);
    await move(c, kind, r, 'completed', u, `Completed. Book ${info.book_no} / Page ${info.page_no} / Line ${info.line_no}.`);
  },
};

const MASS = {
  ...common,

  async approve(c, kind, r, b, u) {
    isOpen(kind, r);
    need(r.pay_status === 'verified', 'Approval needs a verified payment.');
    const { date, time } = schedOf(b);
    const type = await M.massType(c, r.mass_type_id);
    await M.setSchedule(c, kind, r.id, date, time);
    await move(c, kind, r, 'approved', u, `Approved for ${date} ${time}.`);
    await mail(c, kind, r, u, 'approved', 'Your Mass Intention Is Confirmed',
      `Hello, ${r.requestor_name}!\n\nYour Mass Intention request has been approved by the Parish Office.\n\nRequest Reference Number: ${r.reference_no}\nName of Requestor: ${r.requestor_name}\nName of Person to be Prayed For: ${r.prayed_for}\nType of Mass Intention: ${type?.title ?? ''}\nConfirmed Date of Mass: ${longDay(date)}\nConfirmed Mass Schedule: ${time}\nPayment Method: ${r.pay_method === 'gcash' ? 'GCash' : 'Cash'}\nPayment Status: Paid\nRequest Status: Approved${SIGN}`);
  },
};

const MARRIAGE = {
  ...common, ...holdable,

  async approve(c, kind, r, b, u) {
    isOpen(kind, r);
    need(payOk(r), 'The payment is not verified.');
    const { date, time } = schedOf(b);
    need(!(await M.slotTaken(c, date, time, r.id)), 'That date and time is already taken by another approved wedding.');
    await M.setSchedule(c, kind, r.id, date, time);
    await move(c, kind, r, 'approved', u, `Approved for ${date} ${time}.`);
    await mail(c, kind, r, u, 'approved', 'Your Marriage Schedule Is Confirmed',
      `Hello, ${r.contact_name}!\n\nYour marriage booking for ${r.groom_name} and ${r.bride_name} has been approved.\n\nSchedule: ${longDay(date)}, ${time}\nBooking Reference Number: ${r.reference_no}\n\nPlease contact the parish office if you need to change anything.${SIGN}`);
  },
};

const ACTIONS = { baptism: BAPTISM, mass: MASS, marriage: MARRIAGE };

export async function runModuleAction(kind, id, name, body, userId) {
  const table = ACTIONS[kind];
  const fn = table && Object.hasOwn(table, name) ? table[name] : null;
  if (!fn) throw new HttpError(404, 'Unknown action.');

  const c = await M.getConnection();
  try {
    await c.beginTransaction();
    const r = await M.lock(c, kind, id);
    if (!r) throw new HttpError(404, 'Request not found.');
    if (CLOSED.includes(r.status)) throw new HttpError(409, 'This request is closed.');
    await fn(c, kind, r, body, userId);
    await c.commit();
  } catch (e) {
    await c.rollback();
    throw e;
  } finally {
    c.release();
  }
    processOutbox().catch((e) => console.error('Outbox error', e));
}