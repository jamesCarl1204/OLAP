import { CERT_LABELS, STATUS, BAPTISM_STATUS } from '../../Staff/data/mock.js';
import { notify, askText } from '../../Staff/data/dialog.js';

export const KIND_LABEL = {
  certificate: 'Certificate', baptism: 'Baptism Registration', mass: 'Mass Intention', marriage: 'Marriage Booking',
};
export const KIND_ICON = {
  certificate: 'fa-solid fa-stamp', baptism: 'fa-solid fa-water', mass: 'fa-solid fa-hands-praying', marriage: 'fa-solid fa-ring',
};

export const typeLabel = (row) =>
  row.kind === 'certificate' ? `${CERT_LABELS[row.sub_type] || ''} Certificate`.trim() : KIND_LABEL[row.kind];

// Certificates use STATUS; baptism / mass / marriage share the BAPTISM_STATUS labels.
export function statusOf(row) {
  const map = row.kind === 'certificate' ? STATUS : BAPTISM_STATUS;
  return map[row.status] || { label: row.status, tone: 'muted' };
}

// "REV. FR. RICARDO F. VALENCIA, JR." -> "Rev. Fr. Ricardo F. Valencia, Jr."
export const titleCase = (s) => String(s ?? '').toLowerCase().replace(/(^|[\s.-])(\p{L})/gu, (_, a, b) => a + b.toUpperCase());

export async function send(method, path, body) {
  try {
    const res = await fetch(path, {
      method, credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (res.status === 401) { window.location.assign('/login'); return { ok: false, data: {} }; }
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, data };
  } catch {
    return { ok: false, data: { message: 'Cannot reach the server. Nothing was changed.' } };
  }
}

async function post(path, body) {
  const { ok, data } = await send('POST', path, body);
  if (!ok) notify(data.message || 'Action failed.', 'Action failed');
  return ok;
}

export const approveItem = (item, note = '') => post(`/api/priest/approvals/${item.kind}/${item.id}/approve`, { note });
export const rejectItem = (item, reason) => post(`/api/priest/approvals/${item.kind}/${item.id}/reject`, { reason });

// Used by the Reject buttons in tables (asks for the reason first).
export async function askAndReject(item) {
  const r = await askText(`Reason for rejecting ${item.reference_no}. This is emailed to the requester.`, { title: 'Reject request' });
  if (!r || !r.trim()) return false;
  return rejectItem(item, r.trim());
}