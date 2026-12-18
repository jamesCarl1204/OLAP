import { useState } from 'react';
import Modal from './Modal.jsx';
import Badge from "./Badge.jsx";
import { useApi } from '../data/useApi.js';
import { notify } from "../data/dialog.js"
import styles from "../styles/Staff.module.css";
const STATE = {
  live: { label: 'Live', tone: 'ok' },
  scheduled: { label: 'Scheduled', tone: 'info' },
  expired: { label: 'Expired', tone: 'muted' },
  draft: { label: 'Draft', tone: 'warn' },
};
const fmt = (s) => (s ? new Date(s).toLocaleString('en-PH', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : '—');

async function request(method, path, body) {
  try {
    const isForm = body instanceof FormData;
    const res = await fetch(path, {
      method, credentials: 'include',
      headers: body && !isForm ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? (isForm ? body : JSON.stringify(body)) : undefined,
    });
    if (res.status === 401) { window.location.assign('/login'); return { ok: false, data: {} }; }
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, data };
  } catch {
    return { ok: false, data: { message: 'Cannot reach the server. Nothing was changed.' } };
  }
}

function FormModal({ item, onClose, onSaved }) {
  const isNew = !item;
  const [f, setF] = useState({
    title: item?.title || '', summary: item?.summary || '', body: item?.body || '',
    publishAt: item?.publish_at || '', expiresAt: item?.expires_at || '',
    published: item ? item.status === 'published' : false,
  });
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(item?.image_url || null);
  const [removeImage, setRemoveImage] = useState(false);
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const onFile = (e) => {
    const picked = e.target.files[0];
    if (!picked) return;
    if (!/^image\/(jpeg|png)$/.test(picked.type)) { e.target.value = ''; return notify('The poster must be a JPG or PNG image.', 'Invalid file'); }
    if (picked.size > 5 * 1024 * 1024) { e.target.value = ''; return notify('File is too large. Maximum size is 5 MB.', 'Invalid file'); }
    setFile(picked); setRemoveImage(false); setPreview(URL.createObjectURL(picked));
  };
  const clearImage = () => { setFile(null); setPreview(null); setRemoveImage(true); };

  const save = async () => {
    if (busy) return;
    const fd = new FormData();
    fd.append('title', f.title);
    fd.append('summary', f.summary);
    fd.append('body', f.body);
    fd.append('publishAt', f.publishAt);
    fd.append('expiresAt', f.expiresAt);
    fd.append('status', f.published ? 'published' : 'draft');
    if (removeImage) fd.append('removeImage', 'true');
    if (file) fd.append('image', file);
    setBusy(true);
    const { ok, data } = await request(isNew ? 'POST' : 'PUT', isNew ? '/api/staff/announcements' : `/api/staff/announcements/${item.id}`, fd);
    setBusy(false);
    if (!ok) return notify(data.message || 'Could not save the announcement.', 'Not saved');
    onSaved();
  };

  return (
    <Modal title={isNew ? 'Add announcement' : 'Edit announcement'} wide onClose={onClose}
      footer={<>
        <button type="button" className={styles.btnGhost} onClick={onClose}>Cancel</button>
        <button type="button" className={styles.btn} disabled={busy} onClick={save}>
          <i className="fa-solid fa-floppy-disk" /> {busy ? 'Saving...' : 'Save'}
        </button>
      </>}>
      <div style={{ textAlign: 'left' }}>
        <div className={styles.formGrid} style={{ gridTemplateColumns: '1fr' }}>
          <label><span>Title</span><input className={styles.input} maxLength={150} value={f.title} onChange={set('title')} placeholder="Christmas Novena Mass Schedule" /></label>
          <label><span>Short summary (shown on the card)</span><input className={styles.input} maxLength={300} value={f.summary} onChange={set('summary')} /></label>
          <label><span>Complete details</span>
            <div className={styles.rejectBox} style={{ marginTop: 0 }}>
              <textarea style={{ minHeight: '9rem' }} maxLength={5000} value={f.body} onChange={set('body')} placeholder={'DEC 15-23 · 7:00 PM Mass (English)\nDEC 16-24 · 4:30 AM Mass (Tagalog)'} />
            </div>
          </label>
          <label><span>Poster / image (JPG or PNG, max 5 MB)</span><input type="file" accept=".jpg,.jpeg,.png" onChange={onFile} /></label>
          {preview && (
            <div>
              <img src={preview} alt="Poster preview" style={{ maxHeight: '16rem' }} />
              <div><button type="button" className={`${styles.btnDanger} ${styles.btnSm}`} style={{ marginTop: '0.5rem' }} onClick={clearImage}>Remove image</button></div>
            </div>
          )}
        </div>

        <h3 className={styles.sect}><i className="fa-regular fa-calendar" /> Schedule</h3>
        <div className={styles.formGrid}>
          <label><span>Publication date &amp; time (optional)</span><input className={styles.input} type="datetime-local" value={f.publishAt} onChange={set('publishAt')} /></label>
          <label><span>Expiration date &amp; time (optional)</span><input className={styles.input} type="datetime-local" value={f.expiresAt} onChange={set('expiresAt')} /></label>
        </div>
        <label style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', marginTop: '1rem', fontSize: '0.85rem' }}>
          <input type="checkbox" checked={f.published} onChange={(e) => setF({ ...f, published: e.target.checked })} style={{ accentColor: 'var(--gold-600)' }} />
          Publish (visible on the homepage within the dates above)
        </label>
        <p className={styles.note} style={{ marginTop: '0.75rem' }}>
          No publication date means the announcement will appear immediately once published. No expiration date means it will remain visible until unpublished.
        </p>
      </div>
    </Modal>
  );
}

export default function AnnouncementsPage() {
  const { data, error, loading, reload } = useApi('/api/staff/announcements');
  const [modal, setModal] = useState(null); // { item } (item undefined = new)
  const rows = data?.announcements || [];

  const togglePublish = async (a) => {
    const { ok, data: d } = await request('POST', `/api/staff/announcements/${a.id}/publish`, { published: a.status !== 'published' });
    if (!ok) return notify(d.message || 'Action failed.', 'Action failed');
    reload();
  };
  const del = async (a) => {
    if (!window.confirm(`Delete "${a.title}"? This cannot be undone.`)) return;
    const { ok, data: d } = await request('DELETE', `/api/staff/announcements/${a.id}`);
    if (!ok) return notify(d.message || 'Could not delete.', 'Action failed');
    reload();
  };

  return (
    <>
      <div className={styles.pageHead}>
        <div>
          <span className="eyebrow">Content</span>
          <h1>Announcements</h1>
          <p>Posters and notices shown on the public homepage. Latest first.</p>
        </div>
        <button type="button" className={styles.btn} onClick={() => setModal({})}><i className="fa-solid fa-plus" /> Add announcement</button>
      </div>

      {error && <p className={styles.note} style={{ marginBottom: '1rem' }}>{error}</p>}

      <div className={styles.tableWrap}>
        {loading ? <p className={styles.empty}>Loading...</p> : rows.length === 0 ? <p className={styles.empty}>No announcements yet.</p> : (
          <table className={styles.table}>
            <thead><tr><th>Poster</th><th>Title</th><th>Status</th><th>Publish</th><th>Expires</th><th>By</th><th /></tr></thead>
            <tbody>
              {rows.map((a) => (
                <tr key={a.id}>
                  <td>{a.image_url ? <img src={a.image_url} alt="" style={{ width: '3.5rem', height: '3.5rem', objectFit: 'cover', borderRadius: '0.4rem' }} /> : <span className={styles.muted}>—</span>}</td>
                  <td style={{ whiteSpace: 'normal', minWidth: '14rem' }}><b>{a.title}</b>{a.summary && <small className={styles.muted} style={{ display: 'block' }}>{a.summary}</small>}</td>
                  <td><Badge tone={STATE[a.state].tone}>{STATE[a.state].label}</Badge></td>
                  <td className={styles.muted}>{a.publish_at ? fmt(a.publish_at) : 'Immediately'}</td>
                  <td className={styles.muted}>{a.expires_at ? fmt(a.expires_at) : 'Never'}</td>
                  <td className={styles.muted}>{a.author || '—'}</td>
                  <td>
                    <button type="button" className={`${styles.btnGhost} ${styles.btnSm}`} onClick={() => setModal({ item: a })}>Edit</button>{' '}
                    <button type="button" className={`${a.status === 'published' ? styles.btnGhost : styles.btn} ${styles.btnSm}`} onClick={() => togglePublish(a)}>
                      {a.status === 'published' ? 'Unpublish' : 'Publish'}
                    </button>{' '}
                    <button type="button" className={`${styles.btnDanger} ${styles.btnSm}`} onClick={() => del(a)}>Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {modal && <FormModal key={modal.item?.id || 'new'} item={modal.item} onClose={() => setModal(null)} onSaved={() => { setModal(null); reload(); }} />}
    </>
  );
}