import { applyConfig } from './certificates.js';

// Do not block the app for too long if the server is slow or offline (4-second maximum).
export async function loadPublicConfig() {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 4000);
  try {
    const res = await fetch('/api/config', { signal: ctl.signal });
    if (res.ok) applyConfig(await res.json());
  } catch { /* use the default values */ } finally { clearTimeout(t); }
}