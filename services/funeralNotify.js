import * as M from '../models/funeralModel.js';
import { queueSms } from '../models/smsModel.js';
import { processOutbox } from './emailService.js';
import { processSmsOutbox } from './smsService.js';
import { ymd } from '../utils/format.js';
import { LABEL } from '../utils/funeral.js';

const SIGN = '\n\nThank you!\nOUR LADY OF THE AIRWAYS PARISH';
const base = () => (process.env.PUBLIC_URL || '').replace(/\/$/, '');
const pdfLink = (r) => `${base()}/api/requests/funeral/${r.reference_no}/form.pdf?t=${r.access_token}`;
const payLink = (r) => `${base()}/funeral/payment?ref=${r.reference_no}&t=${r.access_token}`;
const day = (d) => (d ? new Date(`${ymd(d)}T00:00:00Z`)
  .toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' }) : null);
const when = (r) => [day(r.confirmed_date), r.confirmed_time].filter(Boolean).join(', ');
const peso = (n) => `PHP ${Number(n).toLocaleString('en-PH', { minimumFractionDigits: 2 })}`;

// Each entry returns [email subject, email text, sms text].
const MESSAGES = {
  submitted: (r) => [
    `We received your ${LABEL[r.service]} request (${r.reference_no})`,
    `Your ${LABEL[r.service]} request was submitted successfully.\nReference No.: ${r.reference_no}\n\nNext step: print the completed form and submit it personally to the Parish Office.`
    + `${r.service === 'burial' ? '\nBring the ORIGINAL Death Certificate for verification only. It will be returned to you; the parish keeps a photocopy.' : ''}`
    + `\n\nPrintable form: ${pdfLink(r)}`,
    `OLAP: ${LABEL[r.service]} request ${r.reference_no} received. Print the form and submit it to the Parish Office.`],
  under_verification: (r) => [
    `${r.reference_no}: under verification`,
    'The Parish Office is now reviewing your form and documents.',
    `OLAP: ${r.reference_no} is now under verification.`],
  processing: (r) => [
    `${r.reference_no}: being processed`,
    `The Parish Office is now coordinating the schedule and arrangements for your ${LABEL[r.service]} request.`,
    `OLAP: ${r.reference_no} is now being processed.`],
  pending_payment: (r) => [
    `${r.reference_no}: payment needed`,
    `Your request is awaiting payment.\n\nGCash: send the payment, then upload your proof of payment here: ${payLink(r)}\nCash on Hand: pay directly at the Parish Office.`,
    `OLAP: ${r.reference_no} is awaiting payment (GCash or cash at the Parish Office).`],
  schedule: (r) => [
    `${r.reference_no}: schedule update`,
    `Schedule: ${when(r)}${r.assigned_priest ? `\nAssigned priest: ${r.assigned_priest}` : ''}\n\nPlease contact the Parish Office if you have questions.`,
    `OLAP: ${r.reference_no} schedule: ${when(r)}.`],
  confirmed: (r) => [
    `Your ${LABEL[r.service]} request is confirmed (${r.reference_no})`,
    `Your ${LABEL[r.service]} request is CONFIRMED. Documents are verified and payment is recorded.${when(r) ? `\nSchedule: ${when(r)}` : ''}${r.assigned_priest ? `\nAssigned priest: ${r.assigned_priest}` : ''}\n\nPlease keep your reference number: ${r.reference_no}.`,
    `OLAP: ${r.reference_no} CONFIRMED.${when(r) ? ` Schedule: ${when(r)}.` : ''}`],
  completed: (r) => [
    `Your ${LABEL[r.service]} is completed (${r.reference_no})`,
    `The ${LABEL[r.service]} for ${r.deceased_name} has been completed. Thank you, and may the departed rest in peace.`,
    `OLAP: ${LABEL[r.service]} ${r.reference_no} is completed. Thank you.`],
  rejected: (r) => [
    `Your request ${r.reference_no} could not proceed`,
    `Your ${LABEL[r.service]} request could not proceed.\n\nReason: ${r.reject_reason}\n\nPlease contact the Parish Office.`,
    `OLAP: ${r.reference_no} could not proceed. ${String(r.reject_reason).slice(0, 80)} Contact the Parish Office.`],
  cancelled: (r) => [
    `Your request ${r.reference_no} was cancelled`,
    `Your ${LABEL[r.service]} request was cancelled.${r.reject_reason ? `\n\nReason: ${r.reject_reason}` : ''}`,
    `OLAP: ${r.reference_no} was cancelled.`],
  payment_review: (r) => [
    `${r.reference_no}: proof of payment received`,
    'We received your GCash proof of payment. The Parish Office will verify it shortly.',
    `OLAP: proof of payment for ${r.reference_no} received. Waiting for verification.`],
  payment_paid: (r) => [
    `${r.reference_no}: payment recorded`,
    `Your payment of ${peso(r.fee_total)} was recorded. Thank you!`,
    `OLAP: payment of ${peso(r.fee_total)} for ${r.reference_no} recorded. Thank you.`],
  payment_rejected: (r) => [
    `${r.reference_no}: payment problem`,
    `We could not verify your GCash payment.\n\nReason: ${r.pay_reject_reason}\n\nYou may upload a new proof of payment here: ${payLink(r)}`,
    `OLAP: GCash payment for ${r.reference_no} was rejected. ${String(r.pay_reject_reason).slice(0, 80)} Please upload a new proof.`],
};

// c = transaction connection (or pool). Queues one email AND one SMS to the registered contact details.
export async function notify(c, r, kind) {
  const [subject, text, sms] = MESSAGES[kind](r);
  await M.queueEmail(c, r.id, {
    toEmail: r.contact_email, key: kind, subject: subject.slice(0, 255),
    body: `Hello, ${r.contact_name}!\n\n${text}${SIGN}`,
  });
  await queueSms(c, r.id, r.contact_phone, sms);
}

// Call AFTER the commit so messages go out right away (the 30s timer is the backup).
export function flush() {
  processOutbox().catch((e) => console.error('Outbox error', e));
  processSmsOutbox().catch((e) => console.error('SMS error', e));
}