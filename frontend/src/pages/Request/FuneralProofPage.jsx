import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { GCASH } from '../../data/certificates.js';
import base from './components/BaptismalRequest/BaptismalRequest.module.css';
import styles from './RequestPage.module.css';

export default function FuneralProofPage() {
  const [params] = useSearchParams();
  const ref = params.get('ref') || '';
  const token = params.get('t') || '';
  const [f, setF] = useState({ gcashNumber: '', gcashName: '', gcashRef: '', proof: null });
  const [error, setError] = useState('');
  const [ok, setOk] = useState(false);
  const [busy, setBusy] = useState(false);

  const onFile = (e) => {
    const file = e.target.files[0];
    if (file && (!/^(image\/(jpeg|png)|application\/pdf)$/.test(file.type) || file.size > 5 * 1024 * 1024)) {
      e.target.value = '';
      return setError('File must be a JPG, PNG, or PDF, 5 MB at most.');
    }
    setError('');
    setF({ ...f, proof: file || null });
  };

  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    if (!f.proof) return setError('Upload your proof of payment.');
    if (!/^(09\\d{9}|639\\d{9})$/.test(f.gcashNumber.replace(/[\\s-]/g, ''))) return setError("Enter a valid GCash number, e.g. 0917 123 4567 or 639171234567.");
    setBusy(true); setError('');
    try {
      const fd = new FormData();
      fd.append('gcashNumber', f.gcashNumber); fd.append('gcashName', f.gcashName);
      fd.append('gcashRef', f.gcashRef); fd.append('proof', f.proof);
      const res = await fetch(`/api/requests/funeral/${encodeURIComponent(ref)}/proof?t=${encodeURIComponent(token)}`, { method: 'POST', body: fd });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return setError(data.message || 'Could not upload. Please try again.');
      setOk(true);
    } catch {
      setError('Cannot reach the server. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className={styles.page}>
      <div className={styles.wrap}>
        <div className={base.card}>
          <div className={base.head}>
            <span className="eyebrow">Payment</span>
            <h1>Upload proof of payment</h1>
          </div>
          {!ref || !token ? <p className={base.error}>This link is incomplete. Please use the link from your email.</p> : ok ? (
            <div className={base.success}>
              <span className={base.check}><i className="fa-solid fa-check" /></span>
              <h2>Proof uploaded</h2>
              <p>Staff will verify your payment. We will notify you by email.</p>
              <Link to="/" className={base.primary}>Back to home</Link>
            </div>
          ) : (
            <form className={base.stack} onSubmit={submit}>
              <p className={base.note}>Request <b>{ref}</b></p>
              {error && <p className={base.error} role="alert">{error}</p>}
              <div className={base.gcash}>
                <div><small>Send to</small><strong>{GCASH.number}</strong></div>
                <div><small>Account name</small><strong>{GCASH.name}</strong></div>
              </div>
              <label className={base.field}><span>Sender's GCash number</span>
                <input type="tel" value={f.gcashNumber} onChange={(e) => setF({ ...f, gcashNumber: e.target.value })} placeholder="09XXXXXXXXX or 639XXXXXXXXX" required /></label>
              <label className={base.field}><span>Sender's account name</span>
                <input value={f.gcashName} onChange={(e) => setF({ ...f, gcashName: e.target.value.toUpperCase() })} required /></label>
              <label className={base.field}><span>GCash reference number (optional)</span>
                <input value={f.gcashRef} onChange={(e) => setF({ ...f, gcashRef: e.target.value })} /></label>
              <label className={base.field}><span>Proof of payment</span>
                <input type="file" accept=".jpg,.jpeg,.png,.pdf" onChange={onFile} required /><small>JPG, PNG, or PDF. Max 5 MB.</small></label>
              <div className={base.actions}>
                <Link to="/" className={base.back}>Cancel</Link>
                <button type="submit" className={base.primary} disabled={busy}>{busy ? 'Uploading...' : 'Upload'}</button>
              </div>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}