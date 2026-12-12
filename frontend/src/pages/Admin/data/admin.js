import { notify } from '../../Staff/data/dialog.js';

export const ROLE_LABEL = { admin: 'Admin', staff: 'Staff', priest: 'Parish Priest' };
export const ROLE_TONE = { admin: 'bad', staff: 'info', priest: 'ok' };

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

// Like send(), but shows the error in a dialog.
export async function call(method, path, body, title = 'Action failed') {
  const r = await send(method, path, body);
  if (!r.ok) notify(r.data.message || 'Something went wrong.', title);
  return r;
}

export const bytes = (n) => (n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
export const nice = (s) => String(s || '').replaceAll('_', ' ');
