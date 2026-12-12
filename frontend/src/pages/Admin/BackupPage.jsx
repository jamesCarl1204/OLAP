import { useState } from 'react';
import Badge from '../Staff/components/Badge.jsx';
import { useApi } from '../Staff/data/useApi.js';
import { fmtDateTime } from '../Staff/data/mock.js';
import { notify } from '../Staff/data/dialog.js';
import { call, bytes } from './data/admin.js';
import styles from '../Staff/styles/Staff.module.css';

const TONE = { done: 'ok', running: 'warn', failed: 'bad' };

export default function BackupPage() {
  const { data, error, loading, reload } = useApi('/api/admin/security');
  const [busy, setBusy] = useState(false);

  const backup = async () => {
    if (busy) return;
    setBusy(true);
    const { ok } = await call('POST', '/api/admin/backups', null, 'Backup failed');
    setBusy(false);
    if (ok) { notify('The backup was created and stored.', 'Backup done'); reload(); }
  };

  const s = data?.stats;
  const stats = [
    { icon: 'fa-solid fa-right-to-bracket', value: s?.logins24, label: 'Sign-ins (24h)' },
    { icon: 'fa-solid fa-triangle-exclamation', value: s?.failed24, label: 'Failed sign-ins (24h)' },
    { icon: 'fa-solid fa-user-slash', value: s?.inactive, label: 'Inactive accounts' },
    { icon: 'fa-solid fa-database', value: data ? bytes(data.database.totalBytes) : '—', label: 'Database size' },
  ];

  return (
    <>
      <div className={styles.pageHead}>
        <div>
          <span className="eyebrow">Administration</span>
          <h1>Backup &amp; Security</h1>
          <p>Monitor the database, security checks, and system backups.</p>
        </div>
        <button type="button" className={styles.btn} disabled={busy} onClick={backup}>
          <i className="fa-solid fa-cloud-arrow-up" /> {busy ? 'Backing up...' : 'Create backup now'}
        </button>
      </div>

      {error && <p className={styles.note} style={{ marginBottom: '1rem' }}>{error}</p>}
      {loading && <p className={styles.empty}>Loading...</p>}

      {data && (
        <>
          <div className={styles.stats}>
            {stats.map((x) => (
              <div key={x.label} className={styles.stat}>
                <span className={styles.statIcon}><i className={x.icon} /></span>
                <div><b style={{ fontSize: typeof x.value === 'string' ? '1.35rem' : undefined }}>{x.value ?? 0}</b><span>{x.label}</span></div>
              </div>
            ))}
          </div>

          <div className={styles.cols}>
            <div className={styles.stack}>
              <div className={styles.card}>
                <h2><i className="fa-solid fa-clock-rotate-left" /> Backups</h2>
                {data.backups.length === 0 ? <p className={styles.empty}>No backups yet.</p> : (
                  <div className={styles.tableWrap} style={{ boxShadow: 'none' }}>
                    <table className={styles.table}>
                      <thead><tr><th>Date</th><th>By</th><th>Size</th><th>Status</th><th /></tr></thead>
                      <tbody>
                        {data.backups.map((b) => (
                          <tr key={b.id}>
                            <td>{fmtDateTime(b.created_at)}</td>
                            <td className={styles.muted}>{b.created_by || '—'}</td>
                            <td>{b.size_bytes ? bytes(b.size_bytes) : '—'}</td>
                            <td><Badge tone={TONE[b.status]}>{b.status}</Badge></td>
                            <td>{b.status === 'done' && <a className={`${styles.btnGhost} ${styles.btnSm}`} href={`/api/admin/backups/${b.id}/download`}><i className="fa-solid fa-download" /> Download</a>}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
                <p className={styles.note} style={{ marginTop: '1rem' }}>
                  A backup is a JSON export of the database tables (password hashes are not included). Uploaded files stay in the storage bucket.
                  Keep downloaded backups private — they contain personal data.
                </p>
              </div>

              <div className={styles.card}>
                <h2><i className="fa-solid fa-database" /> Database tables</h2>
                <div className={styles.tableWrap} style={{ boxShadow: 'none' }}>
                  <table className={styles.table}>
                    <thead><tr><th>Table</th><th>Rows (approx.)</th><th>Size</th></tr></thead>
                    <tbody>{data.database.tables.map((t) => <tr key={t.name}><td><b>{t.name}</b></td><td>{t.rows}</td><td>{bytes(t.bytes)}</td></tr>)}</tbody>
                  </table>
                </div>
              </div>
            </div>

            <div className={styles.stack}>
              <div className={styles.card}>
                <h2><i className="fa-solid fa-shield-halved" /> Security checks</h2>
                <ul className={styles.timeline}>
                  {data.checks.map((c) => (
                    <li key={c.label}>
                      <Badge tone={c.ok ? 'ok' : 'warn'}>{c.ok ? 'OK' : 'Check'}</Badge> {c.label}
                    </li>
                  ))}
                </ul>
              </div>
              <div className={styles.card}>
                <h2><i className="fa-solid fa-user-clock" /> Latest sign-ins</h2>
                {data.recentLogins.length === 0 ? <p className={styles.empty}>No sign-ins yet.</p> : (
                  <ul className={styles.timeline}>
                    {data.recentLogins.map((u) => <li key={u.id}>{u.full_name}<small>{u.role} · {fmtDateTime(u.last_login_at)}</small></li>)}
                  </ul>
                )}
              </div>
            </div>
          </div>
        </>
      )}
    </>
  );
}
