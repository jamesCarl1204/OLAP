import { useState } from 'react';
import { useApi } from '../Staff/data/useApi.js';
import { fmtDateTime } from '../Staff/data/mock.js';
import { nice } from './data/admin.js';
import styles from '../Staff/styles/Staff.module.css';

export default function LogsPage() {
  const [f, setF] = useState({ q: '', user: '', action: '', from: '', to: '' });
  const [page, setPage] = useState(1);
  const filterQs = new URLSearchParams(Object.entries(f).filter(([, v]) => v)).toString();
  const { data, error, loading } = useApi(`/api/admin/logs?${filterQs}${filterQs ? '&' : ''}page=${page}`);
  const pages = data ? Math.max(1, Math.ceil(data.total / data.size)) : 1;
  const upd = (k) => (e) => { setF({ ...f, [k]: e.target.value }); setPage(1); };
  const badRange = f.from && f.to && f.from > f.to;

  return (
    <>
      <div className={styles.pageHead}>
        <div>
          <span className="eyebrow">Administration</span>
          <h1>Activity Logs</h1>
          <p>{data ? `${data.total} entries` : 'Who did what, and when.'} · Read-only: walang puwedeng mag-edit o mag-delete, kahit Admin.</p>
        </div>
        <a className={styles.btn} href={`/api/admin/logs/export.pdf${filterQs ? `?${filterQs}` : ''}`}><i className="fa-solid fa-file-pdf" /> Export PDF</a>
      </div>

      {error && <p className={styles.note} style={{ marginBottom: '1rem' }}>{error}</p>}
      {badRange && <p className={styles.note} style={{ marginBottom: '1rem' }}>The "From" date must not be later than the "To" date.</p>}

      <div className={styles.toolbar}>
        <div className={styles.search}>
          <i className="fa-solid fa-magnifying-glass" />
          <input className={styles.input} placeholder="Search details or record" value={f.q} onChange={upd('q')} />
        </div>
        <select className={styles.select} value={f.user} onChange={upd('user')}>
          <option value="">All users</option>
          {(data?.users || []).map((u) => <option key={u.id} value={u.id}>{u.full_name}</option>)}
        </select>
        <select className={styles.select} value={f.action} onChange={upd('action')}>
          <option value="">All actions</option>
          {(data?.actions || []).map((a) => <option key={a} value={a}>{nice(a)}</option>)}
        </select>
        <input className={styles.input} type="date" value={f.from} onChange={upd('from')} aria-label="From date" />
        <input className={styles.input} type="date" value={f.to} onChange={upd('to')} aria-label="To date" />
      </div>

      <div className={styles.tableWrap}>
        {loading && !data ? <p className={styles.empty}>Loading...</p> : data?.rows.length === 0 ? <p className={styles.empty}>No log entries.</p> : (
          <table className={styles.table}>
            <thead><tr><th>Date / time</th><th>Who</th><th>Action</th><th>Record</th><th>Details</th><th>IP</th></tr></thead>
            <tbody>
              {data?.rows.map((l) => (
                <tr key={l.id}>
                  <td className={styles.muted}>{fmtDateTime(l.created_at)}</td>
                  <td>{l.actor || <span className={styles.muted}>System / unknown</span>}{l.actor_role && <small className={styles.muted} style={{ display: 'block' }}>{l.actor_role}</small>}</td>
                  <td><b>{nice(l.action)}</b></td>
                  <td>{l.target_type ? `${nice(l.target_type)}${l.target_id ? ` #${l.target_id}` : ''}` : '—'}</td>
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