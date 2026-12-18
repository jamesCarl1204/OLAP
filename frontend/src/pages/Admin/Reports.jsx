import { useState } from 'react';
import { useApi } from '../Staff/data/useApi.js';
import { peso } from '../Staff/data/mock.js';
import styles from '../Staff/styles/Staff.module.css';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const monthLabel = (ym) => new Date(`${ym}-01T00:00:00`).toLocaleDateString('en-PH', { month: 'short', year: 'numeric' });
const dateLabel = (d) => new Date(`${d}T00:00:00`).toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' });

function Change({ value }) {
  if (value == null) return <span className={styles.muted}>—</span>;
  return <b style={{ color: value >= 0 ? '#166534' : '#991b1b' }}>{value >= 0 ? '▲' : '▼'} {Math.abs(value)}%</b>;
}
function Bars({ rows, label, value, fmt = (v) => v }) {
  const top = Math.max(1, ...rows.map(value));
  return (
    <div className={styles.bars}>
      {rows.map((r) => (
        <div key={label(r)} className={styles.bar}>
          <div><span>{label(r)}</span><b>{fmt(value(r))}</b></div>
          <div className={styles.track}><div className={styles.fill} style={{ width: `${(value(r) / top) * 100}%` }} /></div>
        </div>
      ))}
    </div>
  );
}
const Card = ({ icon, title, children }) => (
  <div className={styles.card} style={{ breakInside: 'avoid' }}><h2><i className={icon} /> {title}</h2>{children}</div>
);
const Table = ({ head, rows }) => (
  <div className={styles.tableWrap} style={{ boxShadow: 'none', marginTop: '1rem' }}>
    <table className={styles.table}>
      <thead><tr>{head.map((h) => <th key={h}>{h}</th>)}</tr></thead>
      <tbody>{rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}>{c}</td>)}</tr>)}</tbody>
    </table>
  </div>
);

export default function AdminReportsPage() {
  const [input, setInput] = useState({ from: '', to: '' });
  const [applied, setApplied] = useState({ from: '', to: '' });
  const [msg, setMsg] = useState('');
  const qs = new URLSearchParams(Object.entries(applied).filter(([, v]) => v)).toString();
  const { data: d, error, loading } = useApi(`/api/admin/reports${qs ? `?${qs}` : ''}`);

  const apply = () => {
    if (input.from && input.to && input.from > input.to) return setMsg('The "From" date must not be later than the "To" date.');
    setMsg(''); setApplied(input);
  };
  const reset = () => { setMsg(''); setInput({ from: '', to: '' }); setApplied({ from: '', to: '' }); };
  const exportQs = d ? `?from=${d.range.from}&to=${d.range.to}` : '';

  const t = d?.totals;
  const stats = d && [
    { icon: 'fa-solid fa-inbox', value: t.total, label: 'Total requests' },
    { icon: 'fa-solid fa-circle-check', value: t.processed, label: 'Processed' },
    { icon: 'fa-regular fa-clock', value: t.pending, label: 'Pending' },
    { icon: 'fa-solid fa-ban', value: t.rejected, label: 'Rejected' },
    { icon: 'fa-solid fa-peso-sign', value: peso(t.collected), label: 'Revenue (verified payments)' },
  ];
  const g = d?.demographics;
  const demo = g && [
    ['Certificate format', g.formats], ['Certificate purpose', g.purposes], ['Age of the person on the request', g.ageGroups],
    ["Parents' marriage (baptism)", g.parentsMarriage], ['Sex of the deceased (burial)', g.deceasedSex],
  ].filter(([, rows]) => rows.length > 0);

  return (
    <>
      <div className={styles.pageHead}>
        <div>
          <span className="eyebrow">Administration</span>
          <h1>Reports</h1>
          <p>Descriptive statistics from actual parish records. No forecasts or predictions.</p>
        </div>
        <div className={`${styles.row} no-print`} style={{ marginTop: 0 }}>
          <button type="button" className={styles.btnGhost} disabled={!d} onClick={() => window.print()}><i className="fa-solid fa-print" /> Print</button>
          <a className={styles.btnGhost} href={d ? `/api/admin/reports/export.pdf${exportQs}` : undefined} aria-disabled={!d}><i className="fa-solid fa-file-pdf" /> Export PDF</a>
          <a className={styles.btn} href={d ? `/api/admin/reports/export.xlsx${exportQs}` : undefined} aria-disabled={!d}><i className="fa-solid fa-file-excel" /> Export Excel</a>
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

          {t.total === 0 && t.collected === 0 ? <p className={styles.empty}>No records in this period.</p> : (
            <div className={styles.stack}>
              <Card icon="fa-solid fa-chart-column" title="Requests per service">
                <Bars rows={d.perService} label={(r) => r.label} value={(r) => r.total} />
                <Table head={['Service', 'Total', 'Pending', 'Processed', 'On hold', 'Rejected']}
                  rows={d.perService.map((r) => [<b key="l">{r.label}</b>, r.total, r.pending, r.processed, r.hold, r.rejected])} />
              </Card>

              {d.trend.length > 0 && (
                <Card icon="fa-solid fa-chart-line" title="Monthly trends">
                  <Bars rows={d.trend} label={(r) => monthLabel(r.ym)} value={(r) => r.total} />
                  <Table head={['Month', 'Certificates', 'Baptisms', 'Mass', 'Marriages', 'Burial & Mortuary', 'Total', 'vs previous']}
                    rows={d.trend.map((r) => [<b key="m">{monthLabel(r.ym)}</b>, r.certificates, r.baptisms, r.masses, r.marriages, r.funerals || 0, <b key="t">{r.total}</b>, <Change key="c" value={r.change} />])} />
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

              <Card icon="fa-solid fa-peso-sign" title="Revenue (verified payments only)">
                {d.revenue.monthly.length === 0 ? <p className={styles.empty}>No verified payments in this period.</p> : (
                  <>
                    <Bars rows={d.revenue.monthly} label={(r) => monthLabel(r.ym)} value={(r) => r.total} fmt={peso} />
                    <div className={styles.cols} style={{ marginTop: '1rem' }}>
                      <Table head={['Service', 'Payments', 'Revenue']} rows={d.revenue.byService.map((r) => [<b key="l">{r.label}</b>, r.n, peso(r.total)])} />
                      <Table head={['Method', 'Payments', 'Revenue']} rows={d.revenue.byMethod.map((r) => [<b key="l">{r.label}</b>, r.n, peso(r.total)])} />
                    </div>
                  </>
                )}
              </Card>

              <Card icon="fa-solid fa-users" title="Requester demographics (from submitted forms)">
                {demo.length === 0 ? <p className={styles.empty}>No data in this period.</p> : (
                  <div className={styles.cols}>
                    {demo.map(([title, rows]) => (
                      <div key={title}>
                        <h3 className={styles.sect} style={{ marginTop: 0 }}>{title}</h3>
                        <Bars rows={rows} label={(r) => r.label} value={(r) => r.n} />
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </div>
          )}
        </>
      )}
    </>
  );
}