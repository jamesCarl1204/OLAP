import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import QRCode from 'qrcode';

const ASSETS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'assets');

// Tries each filename in order; warns in the server log if none exist.
export function asset(...names) {
  for (const n of names) {
    const p = path.join(ASSETS, n);
    if (fs.existsSync(p)) return p;
  }
  console.warn(`[pdf] Missing asset (${names.join(' / ')}) in ${ASSETS}`);
  return null;
}

export const logoPath = () => asset('parish-logo.png', 'parish-logo.jpg', 'birhen.jpg', 'birhen.png');
export const signaturePath = () => asset('signature.png', 'signature.jpg');

// Real QR code (PNG buffer) pointing to the verify page. Digital certificates only.
export async function qrBuffer(token) {
  if (!token) return null;
  const base = (process.env.PUBLIC_URL || '').replace(/\/$/, '');
  return QRCode.toBuffer(`${base}/verify/${token}`, {
    type: 'png', margin: 1, width: 300, errorCorrectionLevel: 'M',
  });
}

export function drawLogo(doc, L) {
  const logo = logoPath();
  if (logo) doc.image(logo, L - 10, 40, { height: 72 });
}

// Signature image + priest name (right) and QR + certificate no. (left, digital only).
export function drawSignatureBlock(doc, W, L, issued, qr) {
  const sy = Math.max(doc.y + 30, 640);

  const sig = signaturePath();
  if (sig) doc.image(sig, 330, sy - 40, { width: 170 });
  doc.font('Times-Bold').fontSize(13).text(
    String(issued.signed_by || '').replace(/^REV\.\s*/i, 'Rev. '),
    300, sy + 10, { width: 230, align: 'center' });
  doc.font('Times-Roman').fontSize(12).text('Parish Priest', 300, doc.y, { width: 230, align: 'center' });

  if (qr) {
    doc.image(qr, L, sy - 30, { width: 90 });
    doc.font('Helvetica').fontSize(7.5).fillColor('#566982')
      .text(`No. ${issued.certificate_no || ''}`, L, sy + 64, { width: 130, lineBreak: false })
      .text('Scan to verify this certificate', L, sy + 74, { width: 130, lineBreak: false })
      .fillColor('black');
  }
}