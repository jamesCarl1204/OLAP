import { useState } from 'react';
import Badge from './components/Badge.jsx';
import FuneralModal from './components/FuneralModal.jsx';
import { useApi } from './data/useApi.js';
import { FUNERAL_STATUS, FUNERAL_PAY, FUNERAL_LABEL, fmtDate } from './data/mock.js';
import styles from './styles/Staff.module.css';

const IN_PROGRESS = ['for_physical_submission', 'under_verification', 'processing', 'pending_payment'];
const TABS = [
  { id: 'all', label: 'All', match: () => true },
  { id: 'open', label: 'In progress', match: (f) => IN_PROGRESS.includes(f.status) },
  { id: 'confirmed', label: 'Confirmed', match: (f) => f.status === 'confirmed' },
  { id: 'completed', label: 'Completed', match: (f) => f.status === 'completed' },
  { id: 'closed', label: 'Rejected / Cancelled', match: (f) => ['rejected', 'cancelled'].includes(f.status) },
];

export default function FuneralsPage() {
  const { data, error, loading, reload } = useApi('/api/staff/funerals');
  const [tab, setTab] = useState('open');
  const [q, setQ] = useState('');
  const [openId, setOpenId] = useState(null);

  const all = data?.funerals || [];
  const term = q.trim().toLowerCase();
  const current = TABS.find((t) => t.id === tab);
  const rows = all.filter(current.match)
    .filter((f) => !term || [f.reference_no, f.deceased_name, f.contact.name, f.contact.phone].some((v) => String(v || '').toLowerCase().includes(term)));
  const opened = all.find((f) => f.id === openId);

  return (
    <>
      <div className={styles.pageHead}>
        <div>
          <span className="eyebrow">Parish Services</span>
          <h1>Burial &amp; Mortuary</h1>
          <p>Verify the printed form, coordinate the schedule, record the payment, then confirm. Mark it completed after the service.</p>
        </div>
      </div>

      {error && <p className={styles.note} style={{ marginBottom: '1rem' }}>{error}</p>}

      <div className={styles.toolbar}>
        <div className={styles.tabs}>
          {TABS.map((t) => (
            <button key={t.id} type="button" className={`${styles.tab} ${tab === t.id ? styles.on : ''}`} onClick={() => setTab(t.id)}>
              {t.label} ({all.filter(t.match).length})
            </button>
          ))}
        </div>
        <div className={styles.search}>
          <i className="fa-solid fa-magnifying-glass" />
          <input className={styles.input} placeholder="Search reference, deceased, contact" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
      </div>

      <div className={styles.tableWrap}>
        {loading ? <p className={styles.empty}>Loading...</p> : rows.length === 0 ? <p className={styles.empty}>Nothing here.</p> : (
          <table className={styles.table}>
            <thead><tr><th>Reference</th><th>Service</th><th>Deceased</th><th>Contact</th><th>Schedule</th><th>Payment</th><th>Status</th><th>Submitted</th><th /></tr></thead>
            <tbody>
              {rows.map((f) => (
                <tr key={f.id}>
                  <td><button type="button" className={styles.ref} style={{ fontWeight: 700 }} onClick={() => setOpenId(f.id)}>{f.reference_no}</button></td>
                  <td>{FUNERAL_LABEL[f.service]}</td>
                  <td>{f.deceased_name}</td>
                  <td>{f.contact.name}<small className={styles.muted} style={{ display: 'block' }}>{f.contact.phone}</small></td>
                  <td>{f.confirmed_date ? `${fmtDate(f.confirmed_date)} · ${f.confirmed_time}` : <span className={styles.muted}>Not set</span>}</td>
                  <td><Badge tone={FUNERAL_PAY[f.payment.status].tone}>{FUNERAL_PAY[f.payment.status].label}</Badge></td>
                  <td><Badge tone={FUNERAL_STATUS[f.status].tone}>{FUNERAL_STATUS[f.status].label}</Badge></td>
                  <td className={styles.muted}>{fmtDate(f.submitted_at)}</td>
                  <td><button type="button" className={`${IN_PROGRESS.includes(f.status) ? styles.btn : styles.btnGhost} ${styles.btnSm}`} onClick={() => setOpenId(f.id)}><i className="fa-solid fa-eye" /> {IN_PROGRESS.includes(f.status) ? 'Process' : 'View'}</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {opened && <FuneralModal key={opened.id} f={opened} events={data.events[opened.id] || []} onClose={() => setOpenId(null)} onChanged={reload} />}
    </>
  );
}