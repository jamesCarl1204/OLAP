import path from 'node:path';
import { getObjectBuffer } from './fileStorage.js';
import { listQueued, markSent, markFailed } from '../models/emailModel.js';

let running = false;
export async function processOutbox() {
  if (running) return;
  running = true;
  try {
    for (const m of await listQueued()) {
      try {
        const body = {
          sender: { name: process.env.MAIL_FROM_NAME, email: process.env.MAIL_FROM_EMAIL },
          to: [{ email: m.to_email }],
          subject: m.subject,
          textContent: m.body,
        };
        if (m.pdf_storage_key && m.template_key === 'digital_certificate') {
          // Kinukuha ang PDF mula sa B2 imbes na sa local disk
          const buf = await getObjectBuffer(m.pdf_storage_key);
          body.attachment = [{ name: path.basename(m.pdf_storage_key), content: buf.toString('base64') }];
        }
        const res = await fetch('https://api.brevo.com/v3/smtp/email', {
          method: 'POST',
          headers: { 'api-key': process.env.BREVO_API_KEY, 'content-type': 'application/json', accept: 'application/json' },
          body: JSON.stringify(body),
        });
        if (!res.ok) throw new Error(`Brevo ${res.status}: ${await res.text()}`);
        await markSent(m.id);
      } catch (e) {
        console.error('Email failed', m.id, e.message);
        await markFailed(m.id, e.message);
      }
    }
  } finally {
    running = false;
  }
}