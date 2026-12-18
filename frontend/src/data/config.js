import { applyConfig } from './certificates.js';

// Hindi hinaharang ang app nang matagal kung mabagal/offline ang server (4s max).
export async function loadPublicConfig() {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 4000);
  try {
    const res = await fetch('/api/config', { signal: ctl.signal });
    if (res.ok) applyConfig(await res.json());
  } catch { /* gamitin ang default values */ } finally { clearTimeout(t); }
}