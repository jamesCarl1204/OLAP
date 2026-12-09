import { Link } from 'react-router-dom';
import Badge from './components/Badge.jsx';
import { useStaff } from './data/store.js';
import { useApi } from './data/useApi.js';
import { STATUS, CERT_LABELS, fmtDate, peso } from './data/mock.js';
import styles from './styles/Dashboard.module.css';

const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
};

const REQ_APPROVED = ['ready', 'released', 'sent'];
const REQ_PENDING = ['submitted', 'payment_check', 'record_check'];
const SVC_APPROVED = ['approved', 'completed'];

export default function DashboardPage() {
  const { requests, emails, baptisms, masses, marriages } = useStaff();
  const { data: report } = useApi('/api/staff/reports');
  const pay = report?.payments;
  const services = [...baptisms, ...masses, ...marriages];

  const total = requests.length + services.length;
  const approved = requests.filter((r) => REQ_APPROVED.includes(r.status)).length
    + services.filter((s) => SVC_APPROVED.includes(s.status)).length;
  const pending = requests.filter((r) => REQ_PENDING.includes(r.status)).length
    + services.filter((s) => s.status === 'pending').length;
  const failed = emails.filter((e) => e.status === 'failed').length;

  const stats = [
    { label: 'Total Requests', value: total, icon: 'fa-solid fa-file-lines', tone: styles.blue },
    { label: 'Processed', value: approved, icon: 'fa-solid fa-check', tone: styles.purple },
    { label: 'Pending', value: pending, icon: 'fa-regular fa-clock', tone: styles.gold },
  ];

  const recent = [...requests].sort((a, b) => b.submitted_at.localeCompare(a.submitted_at)).slice(0, 5);
  const today = new Date().toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' });

  return (
    <>
      <div className={styles.head}>
        <div>
          <h1>{greeting()}, Staff!</h1>
          <p>Here&apos;s what&apos;s happening in your parish today.</p>
        </div>
        <div className={styles.headRight}>
          <span className={styles.datePill}><i className="fa-regular fa-calendar" /> {today}</span>
          <Link to="/staff/emails" className={styles.bell} aria-label="Email outbox">
            <i className="fa-regular fa-bell" />
            {failed > 0 && <span className={styles.dot} />}
          </Link>
        </div>
      </div>

      <div className={styles.stats}>
        {stats.map((s) => (
          <div key={s.label} className={styles.stat}>
            <span className={`${styles.statIcon} ${s.tone}`}><i className={s.icon} /></span>
            <div><small>{s.label}</small><b>{s.value}</b></div>
          </div>
        ))}
      </div>

      <div className={styles.cols}>
        <section className={styles.panel}>
          <div className={styles.panelHead}>
            <h2>Recent Requests</h2>
            <Link to="/staff/requests">View All <i className="fa-solid fa-arrow-right" /></Link>
          </div>
          {recent.length === 0 ? <p className={styles.empty}>No requests yet.</p> : (
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead><tr><th>Reference No.</th><th>Request Type</th><th>Date</th><th>Status</th></tr></thead>
                <tbody>
                  {recent.map((r) => (
                    <tr key={r.id}>
                      <td><Link to={`/staff/requests/${r.id}`}>{r.reference_no}</Link></td>
                      <td>{CERT_LABELS[r.certificate_type]}</td>
                      <td>{fmtDate(r.submitted_at)}</td>
                      <td><Badge tone={STATUS[r.status].tone}>{STATUS[r.status].label}</Badge></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <div className={styles.side}>
          <section className={styles.panel}>
            <div className={styles.panelHead}><h2>Quick Actions</h2></div>
            <div className={styles.actions}>
              <Link to="/staff/requests" className={styles.action}><i className="fa-solid fa-gear" /> Process Request</Link>
              <Link to="/staff/payments" className={styles.action}><i className="fa-solid fa-money-check-dollar" /> Verify Payment</Link>
              <Link to="/staff/certificates" className={styles.action}><i className="fa-solid fa-file-circle-plus" /> Generate Certificate</Link>
              <Link to="/staff/reports" className={styles.action}><i className="fa-solid fa-chart-column" /> View Reports</Link>
            </div>
            {failed > 0 && (
              <p className={styles.alert}>
                <b>{failed}</b> email failed to send. <Link to="/staff/emails">Check the outbox</Link>
              </p>
            )}
          </section>

          <section className={styles.panel}>
            <div className={styles.panelHead}><h2>Payments</h2><Link to="/staff/payments">Open</Link></div>
            <div className={styles.payGrid}>
              <div><small>Collected</small><strong>{pay ? peso(pay.collected) : '—'}</strong></div>
              <div><small>To collect on pickup</small><strong>{pay ? peso(pay.toCollect) : '—'}</strong></div>
              <div><small>GCash to verify</small><strong>{pay ? pay.toVerify : '—'}</strong></div>
              <div><small>Rejected proofs</small><strong>{pay ? pay.rejected : '—'}</strong></div>
            </div>
          </section>
        </div>
      </div>
    </>
  );
}