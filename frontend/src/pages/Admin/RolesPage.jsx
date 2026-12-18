import { useApi } from '../Staff/data/useApi.js';
import { call } from './data/admin.js';
import styles from '../Staff/styles/Staff.module.css';

export default function RolesPage() {
  const { data, error, loading, reload } = useApi('/api/admin/permissions');

  const toggle = async (role, permission, allowed) => {
    const { ok } = await call('PUT', '/api/admin/permissions', { role, permission, allowed }, 'Not saved');
    if (ok) reload();
  };

  return (
    <>
      <div className={styles.pageHead}>
        <div>
          <span className="eyebrow">Administration</span>
          <h1>Roles &amp; Permissions</h1>
          <p>Choose what each role is allowed to do. Admin always has full access.</p>
        </div>
      </div>

      {error && <p className={styles.note} style={{ marginBottom: '1rem' }}>{error}</p>}

      <div className={styles.tableWrap}>
        {loading ? <p className={styles.empty}>Loading...</p> : (
          <table className={styles.table}>
            <thead><tr><th>Permission</th><th>Admin</th><th>Staff</th><th>Parish Priest</th></tr></thead>
            <tbody>
              {data?.permissions.map((p) => (
                <tr key={p.key}>
                  <td><b>{p.label}</b><small className={styles.muted} style={{ display: 'block' }}>{p.key}</small></td>
                  <td><input type="checkbox" checked disabled aria-label={`Admin: ${p.label}`} style={{ accentColor: 'var(--gold-600)' }} /></td>
                  {['staff', 'priest'].map((role) => (
                    <td key={role}>
                      <input type="checkbox" style={{ accentColor: 'var(--gold-600)', cursor: 'pointer' }}
                        checked={!!data.roles[role][p.key]} aria-label={`${role}: ${p.label}`}
                        onChange={(e) => toggle(role, p.key, e.target.checked)} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      <p className={styles.note} style={{ marginTop: '1rem' }}>
        Changes are saved immediately and recorded in the Activity Logs. A permission only takes effect on routes that use <b>requirePermission()</b>.
      </p>

      <div className={styles.card} style={{ marginTop: '1.25rem' }}>
        <h2><i className="fa-solid fa-lock" /> Page access by role</h2>
        <div className={styles.tableWrap} style={{ boxShadow: 'none' }}>
          <table className={styles.table}>
            <thead><tr><th>Area</th><th>Admin</th><th>Staff</th><th>Parish Priest</th></tr></thead>
            <tbody>
              {[
                ['Admin panel: Users, Roles, Settings, Logs, Reports, Email Outbox', true, false, false],
                ['Staff portal: Requests, Payments, Certificates, Records, Funerals, Announcements', false, true, false],
                ['Priest portal: Approvals, Requests, Reports, Profile', false, false, true],
              ].map(([a, ...v]) => (
                <tr key={a}><td style={{ whiteSpace: 'normal' }}>{a}</td>{v.map((x, i) => <td key={i}>{x ? '✔' : '—'}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className={styles.note} style={{ marginTop: '0.75rem' }}>
          Access is enforced by both the UI (ProtectedRoute) and the server (requireRole), so restricted pages cannot be opened by entering their URLs directly.
        </p>
      </div>
    </>
  );
}
