import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import Badge from '../Staff/components/Badge.jsx';
import { useApi } from '../Staff/data/useApi.js';
import { fmtDate } from '../Staff/data/mock.js';
import { typeLabel, statusOf } from './data/priest.js';
import styles from '../Staff/styles/Staff.module.css';

const TABS = [
  { id: 'all', label: 'All' },
  { id: 'baptism', label: 'Baptisms' },
  { id: 'mass', label: 'Mass Intentions' },
  { id: 'marriage', label: 'Marriages' },
  { id: 'funeral', label: 'Burial & Mortuary' },
];
const inTab = (r, t) => t === 'all' || r.kind === t;

// Read-only list. Changes are made by the staff or in Approvals. Certificates are not shown (staff only).
export default function PriestRequestsPage() {
  const [params, setParams] = useSearchParams();
  const tab = TABS.some((t) => t.id === params.get('kind')) ? params.get('kind') : 'all';
  const onlyApproved = params.get('priest') === 'approved';
  const [q, setQ] = useState('');
  const { data, error, loading } = useApi('/api/priest/requests');

  const all = data?.requests || [];
  const term = q.trim().toLowerCase();
  const rows = all
    .filter((r) => inTab(r, tab))
    .filter((r) => !onlyApproved || r.priest_ok)
    .filter((r) => !term || [r.reference_no, r.subject, r.requester].some((v) => String(v || '').toLowerCase().includes(term)));

  const setTab = (id) => {
    const next = {};
    if (id !== 'all') next.kind = id;
    if (onlyApproved) next.priest = 'approved';
    setParams(next);
  };

  return (
    <>
      <div className={styles.pageHead}>
        <div>
          <h1>Requests</h1>
          <p>{rows.length} of {all.length} requests{onlyApproved ? ' approved by you' : ''}</p>
        </div>
        {onlyApproved && (
          <button type="button" className={styles.btnGhost} onClick={() => setParams(tab === 'all' ? {} : { kind: tab })}>Show all requests</button>
        )}
      </div>

      {error && <p className={styles.note} style={{ marginBottom: '1rem' }}>{error}</p>}

      <div className={styles.toolbar}>
        <div className={styles.tabs}>
          {TABS.map((t) => (
            <button key={t.id} type="button" className={`${styles.tab} ${tab === t.id ? styles.on : ''}`} onClick={() => setTab(t.id)}>{t.label}</button>
          ))}
        </div>
        <div className={styles.search}>
          <i className="fa-solid fa-magnifying-glass" />
          <input className={styles.input} placeholder="Search reference, name, or requester" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
      </div>

      <div className={styles.tableWrap}>
        {loading ? <p className={styles.empty}>Loading...</p> : rows.length === 0 ? <p className={styles.empty}>No requests match your filters.</p> : (
          <table className={styles.table}>
            <thead><tr><th>Reference</th><th>Request type</th><th>For</th><th>Requester</th><th>Status</th><th>Your approval</th><th>Submitted</th><th>Assigned priest</th></tr></thead>
            <tbody>
              {rows.map((r) => {
                const st = statusOf(r);
                return (
                  <tr key={`${r.kind}${r.id}`}>
                    <td><b>{r.reference_no}</b></td>
                    <td>{typeLabel(r)}</td>
                    <td>{r.subject}</td>
                    <td>{r.requester}</td>
                    <td><Badge tone={st.tone}>{st.label}</Badge></td>
                    <td>{r.priest_ok ? <Badge tone="ok">Approved</Badge> : <span className={styles.muted}>—</span>}</td>
                    <td className={styles.muted}>{fmtDate(r.submitted_at)}</td>
                    <td>{r.assigned_priest || <span className={styles.muted}>—</span>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
