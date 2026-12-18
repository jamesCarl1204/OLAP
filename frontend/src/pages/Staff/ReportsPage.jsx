import { useApi } from './data/useApi.js';
import { CERT_LABELS, peso } from './data/mock.js';
import styles from './styles/Staff.module.css';

const MODULES = [
  { key: 'certificates', label: 'Certificate requests', pending: ['submitted', 'payment_check', 'record_check'], done: ['ready', 'released', 'sent'] },
  { key: 'baptisms', label: 'Baptisms', pending: ['pending'], done: ['approved', 'completed'] },
  { key: 'masses', label: 'Mass Intentions', pending: ['pending'], done: ['approved', 'completed'] },
  { key: 'marriages', label: 'Marriage Bookings', pending: ['pending'], done: ['approved', 'completed'] },
    { key: 'funerals', label: 'Burial & Mortuary', pending: ['for_physical_submission', 'under_verification', 'processing', 'pending_payment'], done: ['confirmed', 'completed'] },
];
const count = (o, keys) => keys.reduce((t, k) => t + (o?.[k] || 0), 0);
const monthLabel = (ym) => new Date(`${ym}-01T00:00:00`).toLocaleDateString('en-PH', { month: 'short', year: 'numeric' });

export default function ReportsPage() {
  const { data, error, loading } = useApi('/api/staff/reports');

  if (loading) return <p className={styles.empty}>Loading...</p>;
  if (!data) return <p className={styles.note}>{error || 'No data.'}</p>;

  const rows = MODULES.map((m) => {
    const o = data.byModule[m.key] || {};
    return {
      ...m,
      total: Object.values(o).reduce((t, n) => t + n, 0),
      pendingN: count(o, m.pending), doneN: count(o, m.done),
      hold: count(o, ['on_hold']), rejected: count(o, ['rejected']),
    };
  });
  const sum = (k) => rows.reduce((t, r) => t + r[k], 0);
  const stats = [
    { icon: 'fa-solid fa-inbox', value: sum('total'), label: 'Total requests' },
    { icon: 'fa-solid fa-circle-check', value: sum('doneN'), label: 'Processed' },
    { icon: 'fa-regular fa-clock', value: sum('pendingN'), label: 'Pending' },
    { icon: 'fa-solid fa-ban', value: sum('rejected'), label: 'Rejected' },
  ];

  const monthTotals = data.months.map((m) => ({ ...m, total: m.certificates + m.baptisms + m.masses + m.marriages + (m.funerals || 0) }));
  const max = Math.max(1, ...monthTotals.map((m) => m.total));
  const pay = data.payments;

  return (
    <>
      <div className={styles.pageHead}>
        <div>
          <span className="eyebrow">Reports</span>
          <h1>Reports &amp; Statistics</h1>
          <p>Transaction summaries and request statistics (all time).</p>
        </div>
      </div>

      <div className={styles.stats}>
        {stats.map((s) => (
          <div key={s.label} className={styles.stat}>
            <span className={styles.statIcon}><i className={s.icon} /></span>
            <div><b>{s.value}</b><span>{s.label}</span></div>
          </div>
        ))}
      </div>

      <div className={styles.cols}>
        <div className={styles.stack}>
          <div className={styles.card}>
            <h2><i className="fa-solid fa-table-list" /> Requests by service</h2>
            <div className={styles.tableWrap} style={{ boxShadow: 'none' }}>
              <table className={styles.table}>
                <thead><tr><th>Service</th><th>Total</th><th>Pending</th><th>Processed</th><th>On hold</th><th>Rejected</th></tr></thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.key}>
                      <td><b>{r.label}</b></td><td>{r.total}</td><td>{r.pendingN}</td>
                      <td>{r.doneN}</td><td>{r.hold}</td><td>{r.rejected}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className={styles.card}>
            <h2><i className="fa-solid fa-chart-column" /> Requests per month (last 6 months)</h2>
            <div className={styles.bars}>
              {monthTotals.map((m) => (
                <div key={m.ym} className={styles.bar}>
                  <div><span>{monthLabel(m.ym)}</span><b>{m.total}</b></div>
                  <div className={styles.track}><div className={styles.fill} style={{ width: `${(m.total / max) * 100}%` }} /></div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className={styles.stack}>
          <div className={styles.card}>
            <h2><i className="fa-solid fa-peso-sign" /> Payments</h2>
            <div className={styles.kv} style={{ gridTemplateColumns: '1fr' }}>
              <div><small>Collected (verified / cash received)</small><strong>{peso(pay.collected)}</strong></div>
              <div><small>To collect on pickup</small><strong>{peso(pay.toCollect)}</strong></div>
              <div><small>GCash proofs to verify</small><strong>{pay.toVerify}</strong></div>
              <div><small>Rejected payments</small><strong>{pay.rejected}</strong></div>
            </div>
          </div>

          <div className={styles.card}>
            <h2><i className="fa-solid fa-stamp" /> Certificates by type</h2>
            {data.certTypes.length === 0 ? <p className={styles.empty}>No certificate requests yet.</p> : (
              <div className={styles.kv} style={{ gridTemplateColumns: '1fr' }}>
                {data.certTypes.map((t) => (
                  <div key={t.type}><small>{CERT_LABELS[t.type] || t.type}</small><strong>{t.n}</strong></div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}