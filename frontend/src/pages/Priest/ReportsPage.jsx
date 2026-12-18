import { useState } from 'react';
import { useApi } from '../Staff/data/useApi.js';
import { peso } from '../Staff/data/mock.js';
import styles from '../Staff/styles/Staff.module.css';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const monthLabel = (ym) => new Date(`${ym}-01T00:00:00`).toLocaleDateString('en-PH', { month: 'short', year: 'numeric' });
const dateLabel = (d) => new Date(`${d}T00:00:00`).toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' });
const dur = (mins) => {
  if (mins == null) return '—';
  if (mins < 60) return `${Math.round(mins)} min`;
  if (mins < 2880) return `${(mins / 60).toFixed(1)} hrs`;
  return `${(mins / 1440).toFixed(1)} days`;
};
const METHOD = { gcash: 'GCash', pickup: 'Pay on pickup' };

function Change({ value }) {
  if (value == null) return <span className={styles.muted}>—</span>;
  return <b style={{ color: value >= 0 ? '#166534' : '#991b1b' }}>{value >= 0 ? '▲' : '▼'} {Math.abs(value)}%</b>;
}

function Bars({ rows, label, value, max }) {
  const top = max ?? Math.max(1, ...rows.map(value));
  return (
    <div className={styles.bars}>
      {rows.map((r) => (
        <div key={label(r)} className={styles.bar}>
          <div><span>{label(r)}</span><b>{value(r)}</b></div>
          <div className={styles.track}><div className={styles.fill} style={{ width: `${(value(r) / top) * 100}%` }} /></div>
        </div>
      ))}
    </div>
  );
}

const Card = ({ icon, title, children }) => (
  <div className={styles.card} style={{ breakInside: 'avoid' }}>
    <h2><i className={icon} /> {title}</h2>
    {children}
  </div>
);

export default function PriestReportsPage() {
  const [input, setInput] = useState({ from: '', to: '' });
  const [applied, setApplied] = useState({ from: '', to: '' });
  const qs = new URLSearchParams({ ...(applied.from && { from: applied.from }), ...(applied.to && { to: applied.to }) }).toString();
  const { data, error, loading } = useApi(`/api/priest/reports${qs ? `?${qs}` : ''}`);
  const [msg, setMsg] = useState('');

  const apply = () => {
    if (input.from && input.to && input.from > input.to) return setMsg('The "From" date must not be later than the "To" date.');
    setMsg('');
    setApplied(input);
  };
  const reset = () => { setMsg(''); setInput({ from: '', to: '' }); setApplied({ from: '', to: '' }); };

  // Print and Export PDF use the same page, so the report is identical on screen, on paper, and in the PDF.
  const printReport = () => {
    const old = document.title;
    document.title = `Parish Report ${data?.range.from} to ${data?.range.to}`;
    window.print();
    setTimeout(() => { document.title = old; }, 500);
  };

  const d = data;
  const t = d?.totals;
  const stats = d && [
    { icon: 'fa-solid fa-inbox', value: t.total, label: 'Total requests' },
    { icon: 'fa-solid fa-circle-check', value: t.processed, label: 'Processed' },
    { icon: 'fa-regular fa-clock', value: t.pending, label: 'Pending' },
    { icon: 'fa-solid fa-ban', value: t.rejected, label: 'Rejected' },
    { icon: 'fa-solid fa-peso-sign', value: peso(t.collected), label: 'Collected (verified payments)' },
  ];

  return (
    <>
      <div className={styles.pageHead}>
        <div>
          <h1>Parish Reports</h1>
          <p>Descriptive statistics from the parish records. No forecasts or predictions.</p>
        </div>
        <div className={`${styles.row} no-print`} style={{ marginTop: 0 }}>
          <button type="button" className={styles.btnGhost} disabled={!d} onClick={printReport}><i className="fa-solid fa-print" /> Print</button>
          <button type="button" className={styles.btn} disabled={!d} onClick={printReport} title="Choose “Save as PDF” as the printer"><i className="fa-solid fa-file-pdf" /> Export PDF</button>
        </div>
      </div>

      <div className={`${styles.toolbar} no-print`}>
        <label className={styles.signField} style={{ marginBottom: 0 }}><span>From</span>
          <input className={styles.input} type="date" value={input.from} onChange={(e) => setInput({ ...input, from: e.target.value })} /></label>
        <label className={styles.signField} style={{ marginBottom: 0 }}><span>To</span>
          <input className={styles.input} type="date" value={input.to} onChange={(e) => setInput({ ...input, to: e.target.value })} /></label>
        <button type="button" className={styles.btn} style={{ alignSelf: 'flex-end' }} onClick={apply}>Apply</button>
        <button type="button" className={styles.btnGhost} style={{ alignSelf: 'flex-end' }} onClick={reset}>Last 6 months</button>
      </div>
      {msg && <p className={styles.note} style={{ marginBottom: '1rem' }}>{msg}</p>}
      {error && <p className={styles.note} style={{ marginBottom: '1rem' }}>{error}</p>}
      {loading && !d && <p className={styles.empty}>Loading...</p>}

      {d && (
        <>
          <div className="print-only" style={{ marginBottom: '1rem' }}>
            <b>Our Lady of the Airways Parish</b> · Parish Report<br />
            Period: {dateLabel(d.range.from)} to {dateLabel(d.range.to)} · Generated {new Date().toLocaleDateString('en-PH', { year: 'numeric', month: 'long', day: 'numeric' })}
          </div>
          <p className={`${styles.note} no-print`} style={{ marginBottom: '1rem' }}>Showing {dateLabel(d.range.from)} – {dateLabel(d.range.to)}</p>

          <div className={styles.stats} style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(11rem, 1fr))' }}>
            {stats.map((s) => (
              <div key={s.label} className={styles.stat}>
                <span className={styles.statIcon}><i className={s.icon} /></span>
                <div><b style={{ fontSize: typeof s.value === 'string' ? '1.2rem' : undefined }}>{s.value}</b><span>{s.label}</span></div>
              </div>
            ))}
          </div>

          <div className={styles.stack}>
            {t.total > 0 && (
              <Card icon="fa-solid fa-chart-column" title="Requests per service">
                <Bars rows={d.perService} label={(r) => r.label} value={(r) => r.total} />
                <div className={styles.tableWrap} style={{ boxShadow: 'none', marginTop: '1rem' }}>
                  <table className={styles.table}>
                    <thead><tr><th>Service</th><th>Total</th><th>Pending</th><th>Processed</th><th>On hold</th><th>Rejected</th></tr></thead>
                    <tbody>{d.perService.map((r) => <tr key={r.key}><td><b>{r.label}</b></td><td>{r.total}</td><td>{r.pending}</td><td>{r.processed}</td><td>{r.hold}</td><td>{r.rejected}</td></tr>)}</tbody>
                  </table>
                </div>
              </Card>
            )}

            {d.trend.length > 0 && (
              <Card icon="fa-solid fa-chart-line" title="Monthly trend and month-to-month comparison">
                <Bars rows={d.trend} label={(r) => monthLabel(r.ym)} value={(r) => r.total} />
                <div className={styles.tableWrap} style={{ boxShadow: 'none', marginTop: '1rem' }}>
                  <table className={styles.table}>
                    <thead><tr><th>Month</th><th>Certificates</th><th>Baptisms</th><th>Mass</th><th>Marriages</th><th>Total</th><th>vs previous month</th><th>Marriages</th><th>Funerals</th></tr></thead>
                    <tbody>{d.trend.map((r) => (
                      <tr key={r.ym}><td><b>{monthLabel(r.ym)}</b></td><td>{r.certificates}</td><td>{r.baptisms}</td><td>{r.masses}</td><td>{r.marriages}</td><td><b>{r.total}</b></td><td><Change value={r.change} /></td><td>{r.marriages}</td><td>{r.funerals}</td> </tr>
                    ))}</tbody>
                  </table>
                </div>
              </Card>
            )}

            {d.peak.rows.length > 0 && (
              <Card icon="fa-solid fa-fire" title="Peak seasons (requests by calendar month)">
                <div className={styles.tableWrap} style={{ boxShadow: 'none' }}>
                  <table className={styles.table}>
                    <thead><tr><th>Service</th>{MONTHS.map((m) => <th key={m}>{m}</th>)}</tr></thead>
                    <tbody>{d.peak.rows.map((r) => (
                      <tr key={r.key}>
                        <td><b>{r.label}</b></td>
                        {r.counts.map((c, i) => (
                          <td key={i} style={{ textAlign: 'center', background: c ? `rgba(197,164,103,${0.15 + 0.85 * (c / r.max)})` : undefined, fontWeight: c === r.max ? 700 : 400 }}>{c || ''}</td>
                        ))}
                      </tr>
                    ))}</tbody>
                  </table>
                </div>
                <p className={styles.note} style={{ marginTop: '0.75rem' }}>Darker cells are busier months. Several years in the range are added together.</p>
              </Card>
            )}

            {d.sacraments.monthly.length > 0 && (
              <Card icon="fa-solid fa-book-bible" title="Sacramental counts">
                <div className={styles.cols}>
                  <div className={styles.tableWrap} style={{ boxShadow: 'none' }}>
                    <table className={styles.table}>
                      <thead><tr><th>Year</th><th>Baptisms</th><th>Confirmations</th><th>Marriages</th></tr></thead>
                      <tbody>{d.sacraments.yearly.map((r) => <tr key={r.year}><td><b>{r.year}</b></td><td>{r.baptism}</td><td>{r.confirmation}</td><td>{r.marriage}</td></tr>)}</tbody>
                    </table>
                  </div>
                  <div className={styles.tableWrap} style={{ boxShadow: 'none' }}>
                    <table className={styles.table}>
                      <thead><tr><th>Month</th><th>Baptisms</th><th>Confirmations</th><th>Marriages</th></tr></thead>
                      <tbody>{d.sacraments.monthly.map((r) => <tr key={r.ym}><td><b>{monthLabel(r.ym)}</b></td><td>{r.baptism}</td><td>{r.confirmation}</td><td>{r.marriage}</td></tr>)}</tbody>
                    </table>
                  </div>
                </div>
                <p className={styles.note} style={{ marginTop: '0.75rem' }}>Baptisms and confirmations come from the sacramental registry (by date of the sacrament). Marriages are completed bookings. Funerals are not recorded in the system yet.</p>
              </Card>
            )}

            {d.mass.byType.length > 0 && (
              <Card icon="fa-solid fa-hands-praying" title="Mass Intentions by type">
                <Bars rows={d.mass.byType} label={(r) => r.title} value={(r) => r.n} />
                {d.mass.peakMonths.length > 0 && (
                  <p className={styles.note} style={{ marginTop: '0.75rem' }}>
                    Peak periods: {d.mass.peakMonths.map((m) => `${monthLabel(m.ym)} (${m.n})`).join(', ')}
                  </p>
                )}
              </Card>
            )}

            {d.workload.length > 0 && (
              <Card icon="fa-regular fa-calendar-days" title="Upcoming workload (next 30 days from today)">
                <div className={styles.tableWrap} style={{ boxShadow: 'none' }}>
                  <table className={styles.table}>
                    <thead><tr><th>Date</th><th>Baptisms</th><th>Weddings</th><th>Total</th></tr></thead>
                    <tbody>{d.workload.map((r) => <tr key={r.date}><td><b>{dateLabel(r.date)}</b></td><td>{r.baptism}</td><td>{r.marriage}</td><td>{r.total}</td></tr>)}</tbody>
                  </table>
                </div>
              </Card>
            )}

            <div className={styles.cols}>
              {(d.approval.count > 0 || d.approval.waitingNow > 0) && (
                <Card icon="fa-solid fa-hourglass-half" title="Approval waiting time">
                  <div className={styles.kv}>
                    <div><small>Average (submission to approval)</small><strong>{dur(d.approval.avgMins)}</strong></div>
                    <div><small>Longest (submission to approval)</small><strong>{dur(d.approval.maxMins)}</strong></div>
                    <div><small>Approved in this period</small><strong>{d.approval.count}</strong></div>
                    <div><small>Waiting now / longest waiting</small><strong>{d.approval.waitingNow} / {dur(d.approval.longestWaitingMins)}</strong></div>
                  </div>
                </Card>
              )}

              {d.processing.length > 0 && (
                <Card icon="fa-solid fa-gears" title="Processing time per service">
                  <div className={styles.tableWrap} style={{ boxShadow: 'none' }}>
                    <table className={styles.table}>
                      <thead><tr><th>Service</th><th>Completed</th><th>Avg. days</th></tr></thead>
                      <tbody>{d.processing.map((r) => <tr key={r.key}><td><b>{r.label}</b></td><td>{r.count}</td><td>{r.avgDays.toFixed(1)}</td></tr>)}</tbody>
                    </table>
                  </div>
                  <p className={styles.note} style={{ marginTop: '0.75rem' }}>Days from submission to completion. For baptisms and weddings, completion is marked after the event.</p>
                </Card>
              )}
            </div>

            <div className={styles.cols}>
              {d.payments.length > 0 && (
                <Card icon="fa-solid fa-money-check-dollar" title="Payment method summary">
                  <div className={styles.tableWrap} style={{ boxShadow: 'none' }}>
                    <table className={styles.table}>
                      <thead><tr><th>Method</th><th>Count</th><th>Share</th></tr></thead>
                      <tbody>{d.payments.map((p) => <tr key={p.method}><td><b>{METHOD[p.method] || p.method}</b></td><td>{p.n}</td><td>{p.pct}%</td></tr>)}</tbody>
                    </table>
                  </div>
                </Card>
              )}

              {d.rejections.length > 0 && (
                <Card icon="fa-solid fa-ban" title="Rejection summary">
                  <div className={styles.tableWrap} style={{ boxShadow: 'none' }}>
                    <table className={styles.table}>
                      <thead><tr><th>Reason</th><th>Count</th></tr></thead>
                      <tbody>{d.rejections.map((r) => <tr key={r.reason}><td style={{ whiteSpace: 'normal' }}>{r.reason}</td><td>{r.n}</td></tr>)}</tbody>
                    </table>
                  </div>
                  <p className={styles.note} style={{ marginTop: '0.75rem' }}>Reasons are grouped by exact wording.</p>
                </Card>
              )}
            </div>

            {t.total === 0 && <p className={styles.empty}>No requests were submitted in this period.</p>}
          </div>
        </>
      )}
    </>
  );
}
