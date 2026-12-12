import { Link, useOutletContext } from 'react-router-dom';
import { useApi } from '../Staff/data/useApi.js';
import { fmtDateTime } from '../Staff/data/mock.js';
import { nice } from './data/admin.js';
import styles from '../Staff/styles/Staff.module.css';

export default function AdminDashboardPage() {
  const { user } = useOutletContext();
  const { data, error, loading } = useApi('/api/admin/dashboard');
  const s = data?.stats;

  const stats = [
    { icon: 'fa-solid fa-users', value: s?.total, label: 'Total users', to: '/admin/users' },
    { icon: 'fa-solid fa-user-check', value: s?.active, label: 'Active accounts', to: '/admin/users' },
    { icon: 'fa-solid fa-user-clock', value: s?.pendingRequests, label: 'Pending account requests', to: '/admin/users?tab=requests' },
    { icon: 'fa-solid fa-bolt', value: s?.activity24, label: 'System activity (24h)', to: '/admin/logs' },
  ];

  return (
    <>
      <div className={styles.pageHead}>
        <div>
          <span className="eyebrow">Administration</span>
          <h1>Welcome, {user?.full_name || 'Admin'}</h1>
          <p>System overview and monitoring.</p>
        </div>
      </div>

      {error && <p className={styles.note} style={{ marginBottom: '1rem' }}>{error}</p>}

      <div className={styles.stats}>
        {stats.map((x) => (
          <Link key={x.label} to={x.to} className={styles.stat}>
            <span className={styles.statIcon}><i className={x.icon} /></span>
            <div><b>{loading ? '—' : x.value ?? 0}</b><span>{x.label}</span></div>
          </Link>
        ))}
      </div>

      <div className={styles.cols}>
        <div className={styles.stack}>
          <div className={styles.card}>
            <div className={styles.cardHead}>
              <h2><i className="fa-solid fa-table-list" /> Requests monitor</h2>
              <Link to="/admin/reports">Full reports</Link>
            </div>
            <div className={styles.tableWrap} style={{ boxShadow: 'none' }}>
              <table className={styles.table}>
                <thead><tr><th>Service</th><th>Total</th><th>Pending</th></tr></thead>
                <tbody>
                  {(data?.requests || []).map((r) => <tr key={r.key}><td><b>{r.label}</b></td><td>{r.total}</td><td>{r.pending}</td></tr>)}
                </tbody>
              </table>
            </div>
          </div>

          <div className={styles.card}>
            <div className={styles.cardHead}>
              <h2><i className="fa-solid fa-clock-rotate-left" /> Recent system activity</h2>
              <Link to="/admin/logs">View all</Link>
            </div>
            {(data?.activities || []).length === 0 ? <p className={styles.empty}>No activity yet.</p> : (
              <ul className={styles.timeline}>
                {data.activities.map((e) => (
                  <li key={e.id}>{e.details || nice(e.action)}<small>{e.actor || 'System'} · {fmtDateTime(e.created_at)}</small></li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <div className={styles.card}>
          <h2><i className="fa-solid fa-bolt" /> Quick actions</h2>
          <div className={styles.actions}>
            <Link to="/admin/users" className={styles.btn}><i className="fa-solid fa-user-plus" /> Manage users</Link>
            <Link to="/admin/roles" className={styles.btnGhost}><i className="fa-solid fa-user-shield" /> Roles &amp; permissions</Link>
            <Link to="/admin/settings" className={styles.btnGhost}><i className="fa-solid fa-gear" /> System settings</Link>
            <Link to="/admin/backup" className={styles.btnGhost}><i className="fa-solid fa-database" /> Backup &amp; security</Link>
          </div>
        </div>
      </div>
    </>
  );
}
