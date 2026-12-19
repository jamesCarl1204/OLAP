import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import Badge from '../Staff/components/Badge.jsx';
import { useApi } from '../Staff/data/useApi.js';
import { fmtDateTime } from '../Staff/data/mock.js';
import { notify } from '../Staff/data/dialog.js';
import { call, nice } from './data/admin.js';
import styles from '../Staff/styles/Staff.module.css';

const TONE = { queued: 'warn', sent: 'ok', failed: 'bad' };
const TABS = [['', 'All'], ['sent', 'Sent'], ['failed', 'Failed'], ['queued', 'Queued']];

export default function AdminEmailsPage() {
  const [params, setParams] = useSearchParams();
  const status = TABS.some((t) => t[0] === params.get('status')) ? params.get('status') : '';
  const [q, setQ] = useState('');
  const [busyId, setBusyId] = useState(null);
  const { data, error, loading, reload } = useApi(`/api/admin/emails?status=${status}&q=${encodeURIComponent(q.trim())}`);
  const counts = data?.counts || {};
  const total = Object.values(counts).reduce((a, b) => a + b, 0);

  const resend = async (e) => {
    if (busyId) return;
    setBusyId(e.id);
    const { ok, data: r } = await call('POST', `/api/admin/emails/${e.id}/resend`, null, 'Resend failed');
    setBusyId(null);
    if (ok) {
      if (r.email.status === 'sent') notify(`The email to ${e.to_email} was sent successfully.`, 'Email sent');
      else notify(r.email.last_error || 'The email could not be sent. Check the error shown in the table.', 'Still not sent');
    }
    reload(); // the status in the list has been updated
  };

  return (
    <>
      <div className={styles.pageHead}>
        <div>
          <span className="eyebrow">Notifications</span>
          <h1>Email Outbox</h1>
          <p>Sent and failed emails to requesters. Resend a failed email once the cause is fixed.</p>
        </div>
      </div>

      {error && <p className={styles.note} style={{ marginBottom: '1rem' }}>{error}</p>}

      <div className={styles.toolbar}>
        <div className={styles.tabs}>
          {TABS.map(([id, label]) => (
            <button key={id} type="button" className={`${styles.tab} ${status === id ? styles.on : ''}`}
              onClick={() => setParams(id ? { status: id } : {})}>
              {label} ({id ? counts[id] || 0 : total})
            </button>
          ))}
        </div>
        <div className={styles.search}>
          <i className="fa-solid fa-magnifying-glass" />
          <input className={styles.input} placeholder="Search recipient or subject" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
      </div>

      <div className={styles.tableWrap}>
        {loading && !data ? <p className={styles.empty}>Loading...</p> : (data?.emails || []).length === 0 ? <p className={styles.empty}>No emails here.</p> : (
          <table className={styles.table}>
            <thead><tr><th>Recipient</th><th>Subject</th><th>Reference</th><th>Type</th><th>Status</th><th>Date</th><th /></tr></thead>
            <tbody>
              {data.emails.map((e) => (
                <tr key={e.id}>
                  <td>{e.to_email}</td>
                  <td style={{ whiteSpace: 'normal', minWidth: '14rem' }}>{e.subject}</td>
                  <td className={styles.muted}>{e.reference_no || '—'}</td>
                  <td className={styles.muted}>{nice(e.template_key)}</td>
                  <td style={{ whiteSpace: 'normal', minWidth: '12rem' }}>
                    <Badge tone={TONE[e.status]}>{e.status}</Badge>{e.attempts > 0 && <span className={styles.muted}> · {e.attempts} attempt(s)</span>}
                    {e.status !== 'sent' && e.last_error && <small style={{ display: 'block', color: '#991b1b' }}>{e.last_error}</small>}
                  </td>
                  <td className={styles.muted}>{fmtDateTime(e.sent_at || e.queued_at)}</td>
                  <td>
                    {e.status === 'failed' && (
                      <button type="button" className={`${styles.btn} ${styles.btnSm}`} disabled={busyId === e.id} onClick={() => resend(e)}>
                        <i className="fa-solid fa-rotate-right" /> {busyId === e.id ? 'Sending...' : 'Resend'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}