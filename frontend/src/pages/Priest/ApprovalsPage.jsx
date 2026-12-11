import { useState } from 'react';
import { useOutletContext, useSearchParams } from 'react-router-dom';
import Badge from '../Staff/components/Badge.jsx';
import ReviewModal from './components/ReviewModal.jsx';
import { useApi } from '../Staff/data/useApi.js';
import { PAYMENT_STATUS, fmtDate } from '../Staff/data/mock.js';
import { typeLabel, askAndReject } from './data/priest.js';
import styles from '../Staff/styles/Staff.module.css';

const TABS = [
  { id: 'all', label: 'All' },
  { id: 'certificate', label: 'Certificates' },
  { id: 'baptism', label: 'Baptisms' },
  { id: 'mass', label: 'Mass Intentions' },
  { id: 'marriage', label: 'Marriages' },
];

export default function ApprovalsPage() {
  const { refreshCount } = useOutletContext();
  const [params, setParams] = useSearchParams();
  const tab = TABS.some((t) => t.id === params.get('kind')) ? params.get('kind') : 'all';
  const [q, setQ] = useState('');
  const [reviewing, setReviewing] = useState(null);
  const { data, error, loading, reload } = useApi('/api/priest/approvals');

  const items = data?.items || [];
  const done = () => { reload(); refreshCount(); };
  const reject = async (item) => { if (await askAndReject(item)) done(); };

  const inTab = (i, t) => t === 'all' || i.kind === t;
  const term = q.trim().toLowerCase();
  const rows = items
    .filter((i) => inTab(i, tab))
    .filter((i) => !term || [i.reference_no, i.requester, i.subject].some((v) => String(v || '').toLowerCase().includes(term)));

  return (
    <>
      <div className={styles.pageHead}>
        <div>
          <h1>Approvals</h1>
          <p>Requests the staff has checked and now need your approval.</p>
        </div>
      </div>

      {error && <p className={styles.note} style={{ marginBottom: '1rem' }}>{error}</p>}

      <div className={styles.toolbar}>
        <div className={styles.tabs}>
          {TABS.map((t) => (
            <button key={t.id} type="button" className={`${styles.tab} ${tab === t.id ? styles.on : ''}`}
              onClick={() => setParams(t.id === 'all' ? {} : { kind: t.id })}>
              {t.label} ({items.filter((i) => inTab(i, t.id)).length})
            </button>
          ))}
        </div>
        <div className={styles.search}>
          <i className="fa-solid fa-magnifying-glass" />
          <input className={styles.input} placeholder="Search reference, name, or requester" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
      </div>

      <div className={styles.tableWrap}>
        {loading ? <p className={styles.empty}>Loading...</p> : rows.length === 0 ? (
          <p className={styles.empty}>Nothing is waiting for your approval here.</p>
        ) : (
          <table className={styles.table}>
            <thead><tr><th>Reference</th><th>Request type</th><th>For</th><th>Requester</th><th>Schedule</th><th>Payment</th><th>Submitted</th><th /></tr></thead>
            <tbody>
              {rows.map((r) => {
                const pay = PAYMENT_STATUS[r.pay_status] || { label: r.pay_status, tone: 'muted' };
                return (
                  <tr key={`${r.kind}${r.id}`}>
                    <td><button type="button" className={styles.ref} style={{ fontWeight: 700 }} onClick={() => setReviewing(r)}>{r.reference_no}</button></td>
                    <td>{typeLabel(r)}</td>
                    <td>{r.subject}</td>
                    <td>{r.requester}</td>
                    <td>{r.sched_date ? `${fmtDate(r.sched_date)} · ${r.sched_time}` : '—'}</td>
                    <td><Badge tone={pay.tone}>{pay.label}</Badge></td>
                    <td className={styles.muted}>{fmtDate(r.submitted_at)}</td>
                    <td>
                      <button type="button" className={`${styles.btn} ${styles.btnSm}`} onClick={() => setReviewing(r)}><i className="fa-solid fa-eye" /> Review</button>{' '}
                      <button type="button" className={`${styles.btnDanger} ${styles.btnSm}`} onClick={() => reject(r)}>Reject</button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {reviewing && <ReviewModal item={reviewing} onClose={() => setReviewing(null)} onDone={done} />}
    </>
  );
}