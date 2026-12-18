import path from 'node:path';
import { getObjectBuffer } from './fileStorage.js';
import { listQueued, markSent, markFailed } from '../models/emailModel.js';

class SendError extends Error {
  constructor(message, permanent = false) { super(message); this.permanent = permanent; }
}
// 400/401/403 indicate an invalid address, sender, API key, or IP. Retrying will not resolve these errors, so mark the email as failed immediately.
const PERMANENT = [400, 401, 403];

function friendly(status, body) {
  try { const j = JSON.parse(body); return `Brevo ${status}: ${j.message || j.code || body}`.slice(0, 480); }
  catch { return `Brevo ${status}: ${body}`.slice(0, 480); }
}

async function send(m) {
  const { MAIL_FROM_NAME, MAIL_FROM_EMAIL, BREVO_API_KEY } = process.env;
  if (!BREVO_API_KEY || !MAIL_FROM_EMAIL) throw new SendError('Email service is not configured (BREVO_API_KEY / MAIL_FROM_EMAIL missing).', true);

  const body = {
    sender: { name: MAIL_FROM_NAME, email: MAIL_FROM_EMAIL },
    to: [{ email: m.to_email }],
    subject: m.subject,
    textContent: m.body,
  };
  if (m.template_key === 'digital_certificate') {
    // Previously, the email could be sent without an attachment when the PDF was missing. It now fails with a clear reason.
    if (!m.pdf_storage_key) throw new SendError('The certificate PDF is missing, so the e-certificate was not sent.', true);
    let buf;
    try { buf = await getObjectBuffer(m.pdf_storage_key); }
    catch (e) { throw new SendError(`Cannot read the certificate PDF from storage: ${e.message}`); }
    body.attachment = [{ name: path.basename(m.pdf_storage_key), content: buf.toString('base64') }];
  }

  let res;
  try {
    res = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      signal: AbortSignal.timeout(30000), // Previously 15 seconds; insufficient when sending attachments or during a cold start.
      headers: { 'api-key': BREVO_API_KEY, 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify(body),
    });
  } catch (e) {
    throw new SendError(`Cannot reach Brevo: ${e.message}`);
  }
  if (!res.ok) throw new SendError(friendly(res.status, await res.text()), PERMANENT.includes(res.status));
}

async function run() {
  for (const m of await listQueued()) {
    try {
      await send(m);
      await markSent(m.id);
    } catch (e) {
      console.error('Email failed', m.id, e.message);
      await markFailed(m.id, e.message, !!e.permanent);
    }
  }
}

let chain = Promise.resolve();
export const processOutbox = () => (chain = chain.then(run, run));