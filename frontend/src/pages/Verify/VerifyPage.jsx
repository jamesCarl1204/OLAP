import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { CERT_LABELS, fmtDate } from '../Staff/data/mock.js';
import base from '../Request/components/BaptismalRequest/BaptismalRequest.module.css';
import styles from '../Request/RequestPage.module.css';

export default function VerifyPage() {
  const { token } = useParams();
  const [state, setState] = useState({ loading: true, data: null });

  useEffect(() => {
    let alive = true;
    fetch(`/api/verify/${encodeURIComponent(token)}`)
      .then(async (r) => ({ ok: r.ok, data: await r.json().catch(() => ({})) }))
      .then((r) => alive && setState({ loading: false, data: r.ok ? r.data : null }))
      .catch(() => alive && setState({ loading: false, data: null }));
    return () => { alive = false; };
  }, [token]);

  const d = state.data;
  return (
    <section className={styles.page}>
      <div className={styles.wrap}>
        <div className={base.card}>
          <div className={base.head}>
            <span className="eyebrow">Certificate Verification</span>
            <h1>Our Lady of the Airways Parish</h1>
          </div>
          {state.loading ? <p>Checking...</p> : d?.valid ? (
            <div className={base.success}>
              <span className={base.check}><i className="fa-solid fa-check" /></span>
              <h2>Valid certificate</h2>
              <div className={base.ref}><small>Certificate no.</small><strong>{d.certificate_no}</strong></div>
              <p><b>{d.name}</b><br />{CERT_LABELS[d.type] || d.type} · Issued {fmtDate(d.issued_at)}<br />Signed by {d.signed_by}</p>
            </div>
          ) : (
            <p className={base.error} role="alert">
              {d?.revoked ? 'This certificate was revoked.' : 'We could not find this certificate. It may be invalid or fake.'}
            </p>
          )}
          <Link to="/" className={base.primary}>Back to home</Link>
        </div>
      </div>
    </section>
  );
}