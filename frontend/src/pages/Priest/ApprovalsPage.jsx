import { useState } from 'react';
import { useOutletContext, useSearchParams } from 'react-router-dom';
import Badge from '../Staff/components/Badge.jsx';
import ReviewModal from './components/ReviewModal.jsx';
import { useApi } from '../Staff/data/useApi.js';
import { PAYMENT_STATUS, fmtDate } from '../Staff/data/mock.js';
import { typeLabel, waitingDays, isOverdue } from './data/priest.js';
import styles from '../Staff/styles/Staff.module.css';

const TABS = [
  { id: 'all', label: 'All' },
  { id: 'baptism', label: 'Baptisms' },
  { id: 'mass', label: 'Mass Intentions' },
  { id: 'marriage', label: 'Marriages' },
  { id: 'funeral', label: 'Funeral' },
  { id: 'blessing', label: 'Blessing' },
];

export default function ApprovalsPage() {
  const { refreshCount } = useOutletContext();
  const [params, setParams] = useSearchParams();
  const tab = TABS.some((t) => t.id === params.get('kind')) ? params.get('kind') : 'all';
  const [q, setQ] = useState('');
  const [reviewing, setReviewing] = useState(null); // { item, mode }
  const { data, error, loading, reload } = useApi('/api/priest/approvals');

  const items = data?.items || [];
  const done = () => { reload(); refreshCount(); };
  const inTab = (i, t) => t === 'all' || i.kind === t;
  const term = q.trim().toLowerCase();
  const rows = items
    .filter((i) => inTab(i, tab))
    .filter((i) => !term || [i.reference_no, i.requester, i.subject].some((v) => String(v || '').toLowerCase().includes(term)));
  const open = (item, mode) => setReviewing({ item, mode });

  return (
    <>
      <div className={styles.pageHead}>
        <div>
          <h1>Approvals</h1>
          <p>Requests that need your authorization, signature, or personal appointment. Red rows have been waiting 3 days or more.</p>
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
          <p className={styles.empty}>
            {['funeral', 'blessing'].includes(tab) ? 'There are no requests of this type yet.' : 'Nothing is waiting for your approval here.'}
          </p>
        ) : (
          <table className={styles.table}>
            <thead><tr><th>Reference</th><th>Request type</th><th>For</th><th>Requester</th><th>Schedule</th><th>Payment</th><th>Submitted</th><th>Waiting</th><th /></tr></thead>
            <tbody>
              {rows.map((r) => {
                const pay = PAYMENT_STATUS[r.pay_status] || { label: r.pay_status, tone: 'muted' };
                const late = isOverdue(r);
                return (
                  <tr key={`${r.kind}${r.id}`} style={late ? { background: '#fef2f2' } : undefined}>
                    <td><button type="button" className={styles.ref} style={{ fontWeight: 700, color: late ? '#991b1b' : undefined }} onClick={() => open(r, 'view')}>{r.reference_no}</button></td>
                    <td>{typeLabel(r)}</td>
                    <td>{r.subject}</td>
                    <td>{r.requester}</td>
                    <td>{r.sched_date ? `${fmtDate(r.sched_date)} · ${r.sched_time}` : '—'}</td>
                    <td><Badge tone={pay.tone}>{pay.label}</Badge></td>
                    <td className={styles.muted}>{fmtDate(r.submitted_at)}</td>
                    <td>{late ? <Badge tone="bad">{waitingDays(r)} days</Badge> : <span className={styles.muted}>{waitingDays(r)} d</span>}</td>
                    <td>
                      <button type="button" className={`${styles.btnGhost} ${styles.btnSm}`} onClick={() => open(r, 'view')}><i className="fa-solid fa-eye" /> Review</button>{' '}
                      <button type="button" className={`${styles.btn} ${styles.btnSm}`} onClick={() => open(r, 'approve')}>Approve</button>{' '}
                      <button type="button" className={`${styles.btnDanger} ${styles.btnSm}`} onClick={() => open(r, 'reject')}>Reject</button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {reviewing && <ReviewModal key={`${reviewing.item.kind}${reviewing.item.id}`} item={reviewing.item} initialMode={reviewing.mode}
        onClose={() => setReviewing(null)} onDone={done} />}
    </>
  );
}
