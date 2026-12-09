import { useState } from 'react';
import Modal from './components/Modal.jsx';
import { useApi } from './data/useApi.js';
import { fmtDate } from './data/mock.js';
import styles from './styles/Staff.module.css';

const bpl = (r) => `${r.book_no} / ${r.page_no} / ${r.line_no}`;
const parents = (r) => `${r.father_name} & ${r.mother_name}`;

const TABS = [
  { id: 'baptism', label: 'Baptism' },
  { id: 'confirmation', label: 'Confirmation' },
  { id: 'marriage', label: 'Marriage' },
];

const COLS = {
  baptism: [
    ['Name', (r) => r.full_name], ['Parents', parents], ['Born', (r) => fmtDate(r.birth_date)],
    ['Baptized', (r) => fmtDate(r.event_date)], ['Officiant', (r) => r.officiant || '—'],
    ['Sponsors', (r) => (r.sponsors?.length ? r.sponsors.join(', ') : '—')], ['Book / Page / Line', bpl],
  ],
  confirmation: [
    ['Name', (r) => r.full_name], ['Parents', parents], ['Confirmed', (r) => fmtDate(r.event_date)],
    ['Officiant', (r) => r.officiant || '—'], ['Book / Page / Line', bpl],
  ],
  marriage: [
    ['Groom', (r) => r.groom_name], ['Bride', (r) => r.bride_name], ['Married', (r) => fmtDate(r.marriage_date)],
    ['Officiant', (r) => r.officiant], ['Witnesses', (r) => r.witnesses], ['Book / Page / Line', bpl],
  ],
};

const EMPTY = {
  full_name: '', father_name: '', mother_name: '', birth_date: '', birth_place: '',
  event_date: '', officiant: '', sponsors: '', book_no: '', page_no: '', line_no: '',
};

function AddRecord({ type, onClose, onSaved }) {
  const [f, setF] = useState(EMPTY);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const baptism = type === 'baptism';

  const save = async () => {
    if (busy) return;
    setBusy(true); setErr('');
    try {
      const res = await fetch('/api/staff/registry', {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ record_type: type, ...f }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) { setErr(d.message || 'Could not save the record.'); return; }
      onSaved();
    } catch {
      setErr('Cannot reach the server.');
    } finally {
      setBusy(false);
    }
  };

  const field = (k, label, props = {}) => (
    <label key={k}><span>{label}</span><input className={styles.input} value={f[k]} onChange={set(k)} {...props} /></label>
  );

  return (
    <Modal title={`Add ${baptism ? 'baptism' : 'confirmation'} record`} wide onClose={onClose}
      footer={<>
        <button type="button" className={styles.btnGhost} onClick={onClose}>Cancel</button>
        <button type="button" className={styles.btn} disabled={busy} onClick={save}><i className="fa-solid fa-floppy-disk" /> {busy ? 'Saving...' : 'Save record'}</button>
      </>}>
      <div style={{ textAlign: 'left' }}>
        {err && <p className={styles.note} style={{ marginBottom: '1rem', color: '#991b1b', background: '#fef2f2' }}>{err}</p>}
        <div className={styles.formGrid}>
          {field('full_name', 'Full name')}
          {field('event_date', baptism ? 'Date of baptism' : 'Date of confirmation', { type: 'date' })}
          {field('father_name', "Father's name")}
          {field('mother_name', "Mother's name (maiden)")}
          {baptism && field('birth_date', 'Date of birth', { type: 'date' })}
          {baptism && field('birth_place', 'Place of birth')}
          {field('officiant', 'Officiant (priest)')}
          {baptism && field('sponsors', 'Sponsors (separate with ;)')}
          {field('book_no', 'Book no.')}
          {field('page_no', 'Page no.')}
          {field('line_no', 'Line no.')}
        </div>
        <p className={styles.note} style={{ marginTop: '1rem' }}>Names are saved in uppercase so they match certificate requests.</p>
      </div>
    </Modal>
  );
}

export default function RecordsPage() {
  const { data, error, loading, reload } = useApi('/api/staff/records');
  const [tab, setTab] = useState('baptism');
  const [q, setQ] = useState('');
  const [adding, setAdding] = useState(false);
  const term = q.trim().toLowerCase();

  const registry = data?.registry || [];
  const source = tab === 'marriage' ? (data?.marriages || []) : registry.filter((r) => r.record_type === tab);
  const nameOf = (r) => (tab === 'marriage' ? `${r.groom_name} ${r.bride_name}` : r.full_name);
  const rows = source.filter((r) => !term || nameOf(r).toLowerCase().includes(term));
  const cols = COLS[tab];

  return (
    <>
      <div className={styles.pageHead}>
        <div>
          <span className="eyebrow">Registry</span>
          <h1>Sacramental Records</h1>
          <p>Search and manage the Baptism, Confirmation, and Marriage registers.</p>
        </div>
        {tab !== 'marriage' && (
          <button type="button" className={styles.btn} onClick={() => setAdding(true)}><i className="fa-solid fa-plus" /> Add record</button>
        )}
      </div>

      {error && <p className={styles.note} style={{ marginBottom: '1rem' }}>{error}</p>}

      <div className={styles.toolbar}>
        <div className={styles.tabs}>
          {TABS.map((t) => (
            <button key={t.id} type="button" className={`${styles.tab} ${tab === t.id ? styles.on : ''}`} onClick={() => setTab(t.id)}>{t.label}</button>
          ))}
        </div>
        <div className={styles.search}>
          <i className="fa-solid fa-magnifying-glass" />
          <input className={styles.input} placeholder="Search by name" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
      </div>

      <div className={styles.tableWrap}>
        {loading ? <p className={styles.empty}>Loading...</p> : rows.length === 0 ? <p className={styles.empty}>No records found.</p> : (
          <table className={styles.table}>
            <thead><tr>{cols.map(([h]) => <th key={h}>{h}</th>)}</tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>{cols.map(([h, get]) => <td key={h}>{get(r)}</td>)}</tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {tab === 'marriage' && <p className={styles.note} style={{ marginTop: '1rem' }}>Marriage records come from completed Marriage Bookings. Mark a booking as completed to list it here.</p>}
      {adding && <AddRecord type={tab} onClose={() => setAdding(false)} onSaved={() => { setAdding(false); reload(); }} />}
    </>
  );
}