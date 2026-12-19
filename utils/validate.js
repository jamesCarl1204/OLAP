export class ValidationError extends Error {}
export const bad = (message) => { throw new ValidationError(message); };

export const text = (v, max = 255) => String(v ?? '').trim().slice(0, max);
export const upper = (v, max = 255) => text(v, max).toUpperCase();

export const PHONE = /^(09\d{9}|639\d{9})$/;
export const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
export const validDate = (d) => DATE.test(d) && !Number.isNaN(new Date(d).getTime());

// Parish dates use the Philippines calendar, regardless of the server's configured timezone.
export function localToday() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Manila', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(new Date());
  const date = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${date.year}-${date.month}-${date.day}`;
}

// Decide the file type from its first bytes, not from what the browser claims.
export function sniff(buf) {
  if (buf.length > 4 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return { mime: 'image/jpeg', ext: 'jpg' };
  if (buf.length > 4 && buf.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]))) return { mime: 'image/png', ext: 'png' };
  if (buf.length > 4 && buf.subarray(0, 4).toString('latin1') === '%PDF') return { mime: 'application/pdf', ext: 'pdf' };
  return null;
}