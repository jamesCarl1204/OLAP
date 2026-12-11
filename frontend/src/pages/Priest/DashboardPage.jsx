import { useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { useApi } from '../Staff/data/useApi.js';
import { fmtDate, fmtDateTime } from '../Staff/data/mock.js';
import ReviewModal from './components/ReviewModal.jsx';
import ParishCalendar from './components/ParishCalendar.jsx';
import { typeLabel, titleCase, askAndReject } from './data/priest.js';
import styles from './styles/Priest.module.css';

const QUICK = [
  { to: '/priest/approvals', icon: 'fa-solid fa-circle-check', label: 'Approve Requests' },
  { to: '/priest/approvals?kind=certificate', icon: 'fa-solid fa-file-circle-check', label: 'Review Certificates' },
  { to: '/priest/requests?kind=bookings', icon: 'fa-regular fa-calendar-days', label: 'View Bookings' },
  { to: '/priest/reports', icon: 'fa-solid fa-chart-column', label: 'View Reports' },
];

export default function PriestDashboardPage() {
  const { user, refreshCount } = useOutletContext();
  const { data, error, loading, reload } = useApi('/api/priest/dashboard');
  const [reviewing, setReviewing] = useState(null);

  const done = () => { reload(); refreshCount(); };
  const reject = async (item) => { if (await askAndReject(item)) done(); };

  const s = data?.stats;
  const stats = [
    { label: 'Pending Approvals', value: s?.pending, icon: 'fa-solid fa-file-signature', to: '/priest/approvals', cta: 'View details' },
    { label: 'Approved Requests', value: s?.approved, icon: 'fa-solid fa-check', to: '/priest/requests?priest=approved', cta: 'View details' },
    { label: 'Upcoming Bookings', value: s?.upcoming, icon: 'fa-regular fa-calendar-days', to: '#calendar', cta: 'View calendar' },
    { label: 'Parish Reports', value: null, icon: 'fa-solid fa-chart-column', to: '/priest/reports', cta: 'View reports' },
  ];
  const pending = data?.pending || [];
  const activities = data?.activities || [];

  return (
    <>
      <section className={styles.welcome}>
        <div className={styles.hello}>
          <span className={styles.cross}><i className="fa-solid fa-cross" /></span>
          <div>
            <h1>Welcome, {user?.full_name ? titleCase(user.full_name) : 'Father'}!</h1>
            <p>Parish Priest Dashboard</p>
          </div>
        </div>
        <blockquote className={styles.quote}>“With God, all things are possible.”</blockquote>
      </section>

      {error && <p className={styles.alert}>{error}</p>}

      <div className={styles.stats}>
        {stats.map((st) => (
          <div key={st.label} className={styles.stat}>
            <span className={styles.statIcon}><i className={st.icon} /></span>
            <div>
              <small>{st.label}</small>
              {st.value !== null && <b>{loading ? '—' : st.value ?? 0}</b>}
              <Link to={st.to} className={styles.statLink}>{st.cta} <i className="fa-solid fa-arrow-right" /></Link>
            </div>
          </div>
        ))}
      </div>

      <div className={styles.cols}>
        <section className={styles.panel}>
          <div className={styles.panelHead}>
            <h2><i className="fa-solid fa-bell" /> Requests for Review</h2>
            <Link to="/priest/approvals">View all <i className="fa-solid fa-arrow-right" /></Link>
          </div>
          {loading ? <p className={styles.empty}>Loading...</p> : pending.length === 0 ? (
            <p className={styles.empty}>Nothing is waiting for your approval.</p>
          ) : (
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead><tr><th>Reference No.</th><th>Request Type</th><th>Requester</th><th>Date Submitted</th><th>Action</th></tr></thead>
                <tbody>
                  {pending.map((r) => (
                    <tr key={`${r.kind}${r.id}`}>
                      <td><b>{r.reference_no}</b></td>
                      <td>{typeLabel(r)}</td>
                      <td>{r.requester}</td>
                      <td>{fmtDate(r.submitted_at)}</td>
                      <td>
                        <div className={styles.rowActions}>
                          <button type="button" className={styles.review} onClick={() => setReviewing(r)}>Review</button>
                          <button type="button" className={styles.reject} onClick={() => reject(r)}>Reject</button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section id="calendar" className={styles.panel}>
          <div className={styles.panelHead}>
            <h2><i className="fa-regular fa-calendar" /> Parish Calendar</h2>
          </div>
          <ParishCalendar />
        </section>
      </div>

      <div className={styles.cols}>
        <section className={styles.panel}>
          <div className={styles.panelHead}>
            <h2><i className="fa-solid fa-clock-rotate-left" /> Recent Activities</h2>
            <Link to="/priest/requests">View all <i className="fa-solid fa-arrow-right" /></Link>
          </div>
          {loading ? <p className={styles.empty}>Loading...</p> : activities.length === 0 ? (
            <p className={styles.empty}>No activity yet.</p>
          ) : (
            <ul className={styles.activity}>
              {activities.map((a) => (
                <li key={a.id}>
                  <time>{fmtDateTime(a.at)}</time>
                  <span>
                    {a.note} {a.reference_no && <b>({a.reference_no})</b>}
                    <small>{a.role === 'priest' ? titleCase(a.actor) : a.actor}</small>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className={styles.panel}>
          <div className={styles.panelHead}><h2><i className="fa-solid fa-bolt" /> Quick Actions</h2></div>
          <div className={styles.quick}>
            {QUICK.map((q) => (
              <Link key={q.label} to={q.to} className={styles.quickTile}>
                <i className={q.icon} /> {q.label}
              </Link>
            ))}
          </div>
        </section>
      </div>

      {reviewing && <ReviewModal item={reviewing} onClose={() => setReviewing(null)} onDone={done} />}
    </>
  );
}