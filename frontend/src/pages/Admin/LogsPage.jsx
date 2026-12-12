import { useState } from 'react';
import { useApi } from '../Staff/data/useApi.js';
import { fmtDateTime } from '../Staff/data/mock.js';
import { nice } from './data/admin.js';
import styles from '../Staff/styles/Staff.module.css';

export default function LogsPage() {
  const [q, setQ] = useState('');
  const [action, setAction] = useState('');
  const [page, setPage] = useState(1);
  const qs = new URLSearchParams({ page, ...(q.trim() && { q: q.trim() }), ...(action && { action }) }).toString();
  const { data, error, loading } = useApi(`/api/admin/logs?${qs}`);

  const pages = data ? Math.max(1, Math.ceil(data.total / data.size)) : 1;

  return (
    <>
      <div className={styles.pageHead}>
        <div>
          <span className="eyebrow">Administration</span>
          <h1>Activity Logs</h1>
          <p>{data ? `${data.total} entries` : 'Account activities and changes made in the system.'}</p>
        </div>
      </div>

      {error && <p className={styles.note} style={{ marginBottom: '1rem' }}>{error}</p>}

      <div className={styles.toolbar}>
        <div className={styles.search}>
          <i className="fa-solid fa-magnifying-glass" />
          <input className={styles.input} placeholder="Search user or details" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} />
        </div>
        <select className={styles.select} value={action} onChange={(e) => { setAction(e.target.value); setPage(1); }}>
          <option value="">All actions</option>
          {(data?.actions || []).map((a) => <option key={a} value={a}>{nice(a)}</option>)}
        </select>
      </div>

      <div className={styles.tableWrap}>
        {loading && !data ? <p className={styles.empty}>Loading...</p> : data?.rows.length === 0 ? <p className={styles.empty}>No log entries.</p> : (
          <table className={styles.table}>
            <thead><tr><th>When</th><th>User</th><th>Action</th><th>Details</th><th>IP</th></tr></thead>
            <tbody>
              {data?.rows.map((l) => (
                <tr key={l.id}>
                  <td className={styles.muted}>{fmtDateTime(l.created_at)}</td>
                  <td>{l.actor || <span className={styles.muted}>System / unknown</span>}</td>
                  <td><b>{nice(l.action)}</b></td>
                  <td style={{ whiteSpace: 'normal', minWidth: '16rem' }}>{l.details || '—'}</td>
                  <td className={styles.muted}>{l.ip || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className={styles.row} style={{ justifyContent: 'center', alignItems: 'center' }}>
        <button type="button" className={`${styles.btnGhost} ${styles.btnSm}`} disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
        <span className={styles.muted}>Page {page} of {pages}</span>
        <button type="button" className={`${styles.btnGhost} ${styles.btnSm}`} disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</button>
      </div>
    </>
  );
}
