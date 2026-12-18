import { useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { useApi } from '../Staff/data/useApi.js';
import { fmtDateTime, peso } from '../Staff/data/mock.js';
import { askText } from '../Staff/data/dialog.js';
import Badge from '../Staff/components/Badge.jsx';
import ApproveModal from './components/ApproveModal.jsx';
import { call, nice, ROLE_LABEL } from './data/admin.js';
import styles from '../Staff/styles/Staff.module.css';

export default function AdminDashboardPage() {
  const { user, refreshCount } = useOutletContext();
  const { data, error, loading, reload } = useApi('/api/admin/dashboard');
  const [approving, setApproving] = useState(null);
  const s = data?.stats;

  const stats = [
    { icon: 'fa-solid fa-users', value: s?.total, label: 'Total Users', to: '/admin/users' },
    { icon: 'fa-solid fa-user-check', value: s?.active, label: 'Active Accounts', to: '/admin/users' },
    { icon: 'fa-solid fa-user-clock', value: s?.pendingAccounts, label: 'Pending Account Requests', to: '/admin/users?tab=requests' },
    { icon: 'fa-solid fa-inbox', value: s?.totalRequests, label: 'Total Requests', to: '/admin/reports' },
    { icon: 'fa-regular fa-clock', value: s?.pendingRequests, label: 'Pending Requests', to: '/admin/reports' },
    { icon: 'fa-solid fa-peso-sign', value: s ? peso(s.revenue) : null, label: 'Revenue This Month', to: '/admin/reports' },
    { icon: 'fa-solid fa-envelope-circle-check', value: s?.failedEmails, label: 'Failed Emails', to: '/admin/emails?status=failed' },
  ];

  const done = () => { reload(); refreshCount(); };
  const reject = async (r) => {
    const why = await askText(`Reason for rejecting the request of ${r.full_name}:`, { title: 'Reject account request' });
    if (!why || !why.trim()) return;
    const { ok } = await call('POST', `/api/admin/account-requests/${r.id}/reject`, { reason: why.trim() });
    if (ok) done();
  };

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

      <div className={styles.stats} style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(13rem, 1fr))' }}>
        {stats.map((x) => (
          <Link key={x.label} to={x.to} className={styles.stat}>
            <span className={styles.statIcon}><i className={x.icon} /></span>
            <div><b style={{ fontSize: typeof x.value === 'string' ? '1.35rem' : undefined }}>{loading ? '—' : x.value ?? 0}</b><span>{x.label}</span></div>
          </Link>
        ))}
      </div>

      <div className={styles.cols}>
        <div className={styles.stack}>
          <div className={styles.card}>
            <div className={styles.cardHead}>
              <h2><i className="fa-solid fa-user-clock" /> Pending account requests</h2>
              <Link to="/admin/users?tab=requests">View all</Link>
            </div>
            {(data?.accountRequests || []).length === 0 ? <p className={styles.empty}>No pending account requests.</p> : (
              <div className={styles.tableWrap} style={{ boxShadow: 'none' }}>
                <table className={styles.table}>
                  <thead><tr><th>Name</th><th>Email</th><th>Role asked</th><th>Submitted</th><th /></tr></thead>
                  <tbody>
                    {data.accountRequests.map((r) => (
                      <tr key={r.id}>
                        <td><b>{r.full_name}</b></td>
                        <td>{r.email}</td>
                        <td><Badge tone="info">{ROLE_LABEL[r.role_requested] || r.role_requested}</Badge></td>
                        <td className={styles.muted}>{fmtDateTime(r.created_at)}</td>
                        <td>
                          <button type="button" className={`${styles.btn} ${styles.btnSm}`} onClick={() => setApproving(r)}>Approve</button>{' '}
                          <button type="button" className={`${styles.btnDanger} ${styles.btnSm}`} onClick={() => reject(r)}>Reject</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className={styles.card}>
            <div className={styles.cardHead}>
              <h2><i className="fa-solid fa-table-list" /> Requests monitor</h2>
              <Link to="/admin/reports">Full reports</Link>
            </div>
            <div className={styles.tableWrap} style={{ boxShadow: 'none' }}>
              <table className={styles.table}>
                <thead><tr><th>Service</th><th>Total</th><th>Pending</th></tr></thead>
                <tbody>{(data?.requests || []).map((r) => <tr key={r.key}><td><b>{r.label}</b></td><td>{r.total}</td><td>{r.pending}</td></tr>)}</tbody>
              </table>
            </div>
          </div>

          <div className={styles.card}>
            <div className={styles.cardHead}>
              <h2><i className="fa-solid fa-clock-rotate-left" /> Recent activities</h2>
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
            <Link to="/admin/users?new=1" className={styles.btn}><i className="fa-solid fa-user-plus" /> Add User</Link>
            <Link to="/admin/logs" className={styles.btnGhost}><i className="fa-solid fa-clock-rotate-left" /> View Logs</Link>
            <Link to="/admin/reports" className={styles.btnGhost}><i className="fa-solid fa-chart-column" /> View Reports</Link>
            <Link to="/admin/settings" className={styles.btnGhost}><i className="fa-solid fa-gear" /> System Settings</Link>
          </div>
        </div>
      </div>

      {approving && <ApproveModal req={approving} onClose={() => setApproving(null)} onSaved={() => { setApproving(null); done(); }} />}
    </>
  );
}