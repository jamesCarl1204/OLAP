import { useState } from 'react';
import { Link } from 'react-router-dom';
import Badge from './components/Badge.jsx';
import ProofModal from './components/ProofModal.jsx';
import { useStaff, actions } from './data/store.js';
import { useApi } from './data/useApi.js';
import { STATUS, PAYMENT_STATUS, peso, fmtDate } from './data/mock.js';
import styles from './styles/Staff.module.css';

const money = (n) => (n == null ? '—' : peso(n));

/* ---------------- certificate requests ---------------- */
const CERT_TABS = [
  { id: 'all', label: 'All' },
  { id: 'review', label: 'To verify' },
  { id: 'verified', label: 'Verified' },
  { id: 'rejected', label: 'Rejected' },
  { id: 'pickup', label: 'Pay on pickup' },
];

function CertificatePayments() {
  const { requests } = useStaff();
  const [tab, setTab] = useState('all');
  const [openId, setOpenId] = useState(null);

  const rows = requests.filter((r) => {
    if (tab === 'review') return r.status === 'payment_check';
    if (tab === 'verified') return r.payment.status === 'verified';
    if (tab === 'rejected') return r.payment.status === 'rejected';
    if (tab === 'pickup') return r.payment.method === 'pickup';
    return true;
  });

  return (
    <>
      <div className={styles.toolbar}>
        <div className={styles.tabs}>
          {CERT_TABS.map((t) => (
            <button key={t.id} type="button" className={`${styles.tab} ${tab === t.id ? styles.on : ''}`} onClick={() => setTab(t.id)}>{t.label}</button>
          ))}
        </div>
      </div>

      <div className={styles.tableWrap}>
        {rows.length === 0 ? <p className={styles.empty}>Nothing here.</p> : (
          <table className={styles.table}>
            <thead><tr><th>Reference</th><th>Name</th><th>Format</th><th>Method</th><th>Amount</th><th>Proof</th><th>Payment</th><th>Request</th><th>Submitted</th><th /></tr></thead>
            <tbody>
              {rows.map((r) => {
                const p = r.payment;
                return (
                  <tr key={r.id}>
                    <td><Link className={styles.ref} to={`/staff/requests/${r.id}`}>{r.reference_no}</Link></td>
                    <td>{r.subject_name}</td>
                    <td>{r.format === 'digital' ? 'Digital' : 'Hardcopy'}</td>
                    <td><span className={styles.methodCell}><i className={p.method === 'gcash' ? 'fa-solid fa-mobile-screen' : 'fa-solid fa-hand-holding-dollar'} /> {p.method === 'gcash' ? 'GCash' : 'Pay on pickup'}</span></td>
                    <td><b>{peso(r.fee_amount)}</b></td>
                    <td>
                      {p.proof
                        ? <button type="button" className={styles.thumbSm} onClick={() => setOpenId(r.id)} aria-label="View proof">
                            {p.proof.type === 'image' ? <img src={p.proof.url} alt="" /> : <i className="fa-solid fa-file-pdf" />}
                          </button>
                        : <span className={styles.muted}>—</span>}
                    </td>
                    <td><Badge tone={PAYMENT_STATUS[p.status].tone}>{PAYMENT_STATUS[p.status].label}</Badge></td>
                    <td><Badge tone={STATUS[r.status].tone}>{STATUS[r.status].label}</Badge></td>
                    <td className={styles.muted}>{fmtDate(r.submitted_at)}</td>
                    <td>
                      {p.proof && (
                        <button type="button" className={`${r.status === 'payment_check' ? styles.btn : styles.btnGhost} ${styles.btnSm}`} onClick={() => setOpenId(r.id)}>
                          <i className="fa-solid fa-eye" /> {r.status === 'payment_check' ? 'Review' : 'View'}
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
      {openId && <ProofModal id={openId} onClose={() => setOpenId(null)} />}
    </>
  );
}

/* ---------------- baptism / mass / marriage ---------------- */
const KIND = {
  baptism: { label: 'Baptism', page: '/staff/baptisms', verify: (id) => actions.verifyBaptismPayment(id) },
  mass: { label: 'Mass Intention', page: '/staff/masses', verify: (id) => actions.markMassPaid(id) },
  marriage: { label: 'Marriage', page: '/staff/marriages', verify: (id) => actions.verifyMarriagePayment(id) },
    funeral: { label: 'Burial / Mortuary', page: '/staff/funerals', verify: () => {} },
};
const SVC_TABS = [
  { id: 'review', label: 'To verify', match: (p) => p.status === 'pending' },
  { id: 'verified', label: 'Verified', match: (p) => p.status === 'verified' },
  { id: 'rejected', label: 'Rejected', match: (p) => p.status === 'rejected' },
  { id: 'pickup', label: 'Pay on pickup', match: (p) => p.status === 'paid_on_pickup' },
  { id: 'all', label: 'All', match: () => true },
];

function ServicePayments() {
  const { data, error, loading, reload } = useApi('/api/staff/payments');
  const [tab, setTab] = useState('review');
  const all = data?.payments || [];
  const current = SVC_TABS.find((t) => t.id === tab);
  const rows = all.filter(current.match);

  const verify = async (p) => { await KIND[p.kind].verify(p.ref_id); reload(); };

  if (loading) return <p className={styles.empty}>Loading...</p>;
  return (
    <>
      {error && <p className={styles.note}>{error}</p>}
      <div className={styles.toolbar}>
        <div className={styles.tabs}>
          {SVC_TABS.map((t) => (
            <button key={t.id} type="button" className={`${styles.tab} ${tab === t.id ? styles.on : ''}`} onClick={() => setTab(t.id)}>
              {t.label} ({all.filter(t.match).length})
            </button>
          ))}
        </div>
      </div>

      <div className={styles.tableWrap}>
        {rows.length === 0 ? <p className={styles.empty}>Nothing here.</p> : (
          <table className={styles.table}>
            <thead><tr><th>Reference</th><th>Service</th><th>Name</th><th>Method</th><th>Amount</th><th>Sender / Ref.</th><th>Proof</th><th>Payment</th><th>Submitted</th><th /></tr></thead>
            <tbody>
              {rows.map((p) => (
                <tr key={p.id}>
                  <td><Link className={styles.ref} to={KIND[p.kind].page}>{p.reference_no}</Link></td>
                  <td>{KIND[p.kind].label}</td>
                  <td>{p.name}</td>
                  <td><span className={styles.methodCell}><i className={p.method === 'gcash' ? 'fa-solid fa-mobile-screen' : 'fa-solid fa-hand-holding-dollar'} /> {p.method === 'gcash' ? 'GCash' : 'Cash'}</span></td>
                  <td><b>{money(p.amount)}</b></td>
                  <td className={styles.muted}>{p.sender || p.gcash_ref || '—'}</td>
                  <td>{p.proof_url ? <a className={styles.link} href={p.proof_url} target="_blank" rel="noreferrer">View</a> : <span className={styles.muted}>—</span>}</td>
                  <td><Badge tone={PAYMENT_STATUS[p.status].tone}>{PAYMENT_STATUS[p.status].label}</Badge></td>
                  <td className={styles.muted}>{fmtDate(p.submitted_at)}</td>
                  <td>
                    {p.status === 'pending' && p.kind !== 'funeral'
                      ? <button type="button" className={`${styles.btn} ${styles.btnSm}`} onClick={() => verify(p)}><i className="fa-solid fa-circle-check" /> {p.method === 'gcash' ? 'Verify' : 'Record cash'}</button>
                      : <Link className={`${styles.btnGhost} ${styles.btnSm}`} to={KIND[p.kind].page}>Open</Link>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      <p className={styles.note} style={{ marginTop: '1rem' }}>To reject a payment, open the request from its page and give a reason (the requester is emailed).</p>
    </>
  );
}

/* ---------------- page ---------------- */
export default function PaymentsPage() {
  const { requests } = useStaff();
  const [scope, setScope] = useState('certificates');

  const sum = (f) => requests.filter(f).reduce((t, r) => t + r.fee_amount, 0);
  const stats = [
    { icon: 'fa-solid fa-hourglass-half', value: requests.filter((r) => r.status === 'payment_check').length, label: 'Certificate proofs to verify' },
    { icon: 'fa-solid fa-circle-check', value: peso(sum((r) => r.payment.status === 'verified')), label: 'Certificates collected' },
    { icon: 'fa-solid fa-hand-holding-dollar', value: peso(sum((r) => r.payment.status === 'paid_on_pickup' && !['released', 'rejected'].includes(r.status))), label: 'To collect on pickup' },
    { icon: 'fa-solid fa-circle-xmark', value: requests.filter((r) => r.payment.status === 'rejected').length, label: 'Rejected proofs' },
  ];

  return (
    <>
      <div className={styles.pageHead}>
        <div>
          <span className="eyebrow">Payments</span>
          <h1>Payments &amp; Proof of Payment</h1>
          <p>Verify GCash payments and record cash payments.</p>
        </div>
        <div className={styles.tabs}>
          <button type="button" className={`${styles.tab} ${scope === 'certificates' ? styles.on : ''}`} onClick={() => setScope('certificates')}>Certificates</button>
          <button type="button" className={`${styles.tab} ${scope === 'services' ? styles.on : ''}`} onClick={() => setScope('services')}>Baptism · Mass · Marriage</button>
        </div>
      </div>

      {scope === 'certificates' && (
        <div className={styles.stats}>
          {stats.map((s) => (
            <div key={s.label} className={styles.stat}>
              <span className={styles.statIcon}><i className={s.icon} /></span>
              <div><b style={{ fontSize: typeof s.value === 'string' ? '1.35rem' : undefined }}>{s.value}</b><span>{s.label}</span></div>
            </div>
          ))}
        </div>
      )}

      {scope === 'certificates' ? <CertificatePayments /> : <ServicePayments />}
    </>
  );
}