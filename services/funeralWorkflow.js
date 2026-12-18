import * as M from '../models/funeralModel.js';
import { markPaymentRejected } from '../models/certificateModel.js';
import { HttpError } from './certificateWorkflow.js';
import { text, validDate, localToday } from '../utils/validate.js';
import { notify, flush } from './funeralNotify.js';
import { FINAL, STATUS_LABEL, payStatusOf } from '../utils/funeral.js';

const bad = (m, s = 400) => new HttpError(s, m);
const need = (ok, m) => { if (!ok) throw bad(m, 409); };
const OPEN_STEPS = ['under_verification', 'processing', 'pending_payment'];

// Statuses staff can move to with "set-status". Confirmed / Completed / Rejected / Cancelled have their own actions.
const NEXT = {
  for_physical_submission: ['under_verification'],
  under_verification: ['processing', 'pending_payment'],
  processing: ['pending_payment'],
  pending_payment: ['processing'],
};

function reasonOf(b, required = true) {
  const v = String(b.reason ?? '').trim();
  if (required && v.length < 3) throw bad('Enter a reason.');
  if (v.length > 500) throw bad('The reason is too long (500 characters max).');
  return v || null;
}

// Every status change logs an event and queues an email notification.
async function move(c, r, to, u, note) {
  await M.setStatus(c, r.id, to);
  await M.logEvent(c, r.id, u, 'status_changed', r.status, to, note);
  r.status = to;
  await notify(c, r, to);
}

const ACTIONS = {
  // Step 3 (burial) / step 3 (mortuary): the printed form was handed in at the Parish Office.
  async 'receive-documents'(c, r, _b, u) {
    need(r.status === 'for_physical_submission', 'The printed form was already received.');
    await move(c, r, 'under_verification', u, 'Printed form received at the Parish Office.');
  },

  // Burial: Death Certificate (original returned, photocopy kept). Mortuary: the signed Mortuary Service Agreement.
  async 'verify-docs'(c, r, _b, u) {
    need(OPEN_STEPS.includes(r.status), 'Receive the printed form first.');
    await M.setDocsVerified(c, r.id);
    r.docs_verified = 1;
    await M.logEvent(c, r.id, u, 'status_changed', r.status, r.status,
      r.service === 'burial' ? 'Death Certificate verified (original returned, photocopy kept).' : 'Mortuary Service Agreement verified.');
  },

  async 'set-status'(c, r, b, u) {
    const to = text(b.to, 30);
    need((NEXT[r.status] || []).includes(to), 'That status change is not allowed.');
    await move(c, r, to, u, `Status updated to ${STATUS_LABEL[to]}.`);
  },

  // Schedule + assigned priest (priest is for Burial only).
  async 'update-details'(c, r, b, u) {
    const date = text(b.date, 10) || null;
    const time = text(b.time, 30) || null;
    const priest = r.service === 'burial' ? (text(b.priest, 255).toUpperCase() || null) : null;
    if (!!date !== !!time) throw bad('Set both the date and the time.');
    if (date && (!validDate(date) || date < localToday())) throw bad('Choose a valid date.');
    await M.setDetails(c, r.id, { date, time, priest });
    Object.assign(r, { confirmed_date: date, confirmed_time: time, assigned_priest: priest });
    await M.logEvent(c, r.id, u, 'status_changed', r.status, r.status,
      `Schedule: ${date ? `${date} ${time}` : 'not set'}${r.service === 'burial' ? `. Priest: ${priest || 'not assigned'}` : ''}.`);
    if (date) await notify(c, r, 'schedule');
  },

  // GCash: verify the proof. Cash on Hand: record what was received. Burial fee is entered here by staff.
  async 'verify-payment'(c, r, b, u) {
    need(payStatusOf(r) !== 'paid', 'The payment is already recorded.');
    const method = ['gcash', 'pickup'].includes(b.method) ? b.method : r.pay_method;
    const amount = b.amount === '' || b.amount == null ? Number(r.fee_total) : Number(b.amount);
    if (!Number.isFinite(amount) || amount <= 0 || amount > 1000000) throw bad('Enter the amount received.');
    await M.recordPayment(c, { payId: r.pay_id, userId: u, amount, method });
    await M.setFee(c, r.id, amount);
    Object.assign(r, { fee_total: amount, pay_status: 'verified', pay_method: method });
    await M.logEvent(c, r.id, u, 'payment_verified', null, null,
      `${method === 'gcash' ? 'GCash payment verified' : 'Cash payment recorded'} (PHP ${amount.toFixed(2)}).`);
    await notify(c, r, 'payment_paid');
  },

  async 'reject-payment'(c, r, b, u) {
    need(payStatusOf(r) === 'for_verification', 'Only a GCash proof that is waiting for verification can be rejected.');
    const why = reasonOf(b);
    await markPaymentRejected(c, r.pay_id, why);
    Object.assign(r, { pay_status: 'rejected', pay_reject_reason: why });
    await M.logEvent(c, r.id, u, 'payment_rejected', null, null, `Payment rejected: ${why}`);
    await notify(c, r, 'payment_rejected');
  },

  // Step 8: documents verified + schedule/priest confirmed (burial) + payment recorded.
  async confirm(c, r, _b, u) {
    need(OPEN_STEPS.includes(r.status), 'The request is not ready to be confirmed.');
    const missing = [];
    if (!r.docs_verified) missing.push(r.service === 'burial' ? 'Death Certificate verification' : 'Kasunduan verification');
    if (r.service === 'burial') {
      if (!r.confirmed_date || !r.confirmed_time) missing.push('confirmed burial schedule');
      if (!r.assigned_priest) missing.push('assigned priest');
    }
    if (payStatusOf(r) !== 'paid') missing.push('recorded payment');
    need(missing.length === 0, `Cannot confirm yet. Missing: ${missing.join(', ')}.`);
    await move(c, r, 'confirmed', u, 'Request confirmed.');
  },

  // Last step: only after the actual service was conducted.
  async complete(c, r, _b, u) {
    need(r.status === 'confirmed', 'Only confirmed requests can be marked as completed.');
    await move(c, r, 'completed', u, `${r.service === 'burial' ? 'Burial' : 'Mortuary'} Service conducted. Request completed.`);
  },

  async reject(c, r, b, u) {
    const why = reasonOf(b);
    await M.setReject(c, r.id, why);
    r.reject_reason = why;
    await move(c, r, 'rejected', u, `Rejected: ${why}`);
  },

  async cancel(c, r, b, u) {
    const why = reasonOf(b, false);
    if (why) { await M.setReject(c, r.id, why); r.reject_reason = why; }
    await move(c, r, 'cancelled', u, why ? `Cancelled: ${why}` : 'Request cancelled.');
  },
};

export async function runFuneralAction(id, name, body, userId) {
  const fn = Object.hasOwn(ACTIONS, name) ? ACTIONS[name] : null;
  if (!fn) throw new HttpError(404, 'Unknown action.');

  const c = await M.getConnection();
  try {
    await c.beginTransaction();
    const r = await M.lockFuneral(c, id);
    if (!r) throw new HttpError(404, 'Request not found.');
    if (FINAL.includes(r.status)) throw new HttpError(409, 'This request is closed.');
    await fn(c, r, body, userId);
    await c.commit();
  } catch (e) {
    await c.rollback();
    throw e;
  } finally {
    c.release();
  }
  flush(); // send the queued email now
}