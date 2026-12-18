import { BAPTISM_STATUS } from '../../Staff/data/mock.js';
import { notify } from '../../Staff/data/dialog.js';
import { BAPTISM_STATUS, FUNERAL_STATUS } from '../../Staff/data/mock.js';
// Certificates are handled by the staff only, so they are not part of the priest side.
export const KIND_LABEL = { baptism: 'Baptism Registration', mass: 'Mass Intention' };
export const KIND_ICON = { baptism: 'fa-solid fa-water', mass: 'fa-solid fa-hands-praying' };

export const typeLabel = (row) => (row.kind === 'funeral'
  ? (row.sub_type === 'burial' ? 'Burial Service' : 'Mortuary Service')
  : KIND_LABEL[row.kind] || row.kind);

export const statusOf = (row) =>
  (row.kind === 'funeral' ? FUNERAL_STATUS : BAPTISM_STATUS)[row.status] || { label: row.status, tone: 'muted' };
// "REV. FR. RICARDO F. VALENCIA, JR." -> "Rev. Fr. Ricardo F. Valencia, Jr."
export const titleCase = (s) => String(s ?? '').toLowerCase().replace(/(^|[\s.-])(\p{L})/gu, (_, a, b) => a + b.toUpperCase());

// Pending for 3 days or more is shown in red.
export const waitingDays = (row) => Math.max(0, Math.floor((Date.now() - new Date(row.submitted_at).getTime()) / 86400000));
export const isOverdue = (row) => waitingDays(row) >= 3;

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

// body: { note, appointment_date, appointment_time }
export const approveItem = (item, body) => post(`/api/priest/approvals/${item.kind}/${item.id}/approve`, body);
export const rejectItem = (item, reason) => post(`/api/priest/approvals/${item.kind}/${item.id}/reject`, { reason });
