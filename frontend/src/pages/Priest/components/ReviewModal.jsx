import { useState } from 'react';
import Modal from '../../Staff/components/Modal.jsx';
import Badge from '../../Staff/components/Badge.jsx';
import { useApi } from '../../Staff/data/useApi.js';
import { PAYMENT_STATUS, peso, fmtDate, fmtDateTime } from '../../Staff/data/mock.js';
import { typeLabel, approveItem, rejectItem, waitingDays, isOverdue } from '../data/priest.js';
import { notify } from '../../Staff/data/dialog.js';
import { todayLocal } from '../../../data/certificates.js';
import styles from '../../Staff/styles/Staff.module.css';

function KV({ label, value }) {
  return <div><small>{label}</small><strong>{value || '—'}</strong></div>;
}
const TODAY = todayLocal();

// mode: 'view' | 'approve' | 'reject'. The details and payment status are always shown first.
export default function ReviewModal({ item, initialMode = 'view', onClose, onDone }) {
  const { data, loading, error } = useApi(`/api/priest/approvals/${item.kind}/${item.id}`);
  const [mode, setMode] = useState(initialMode);
  const [note, setNote] = useState('');
  const [reason, setReason] = useState('');
  const [appt, setAppt] = useState({ date: '', time: '' });
  const [busy, setBusy] = useState(false);
  const pay = PAYMENT_STATUS[item.pay_status] || { label: item.pay_status || '—', tone: 'muted' };
  const overdue = isOverdue(item);

  const run = async (fn) => {
    if (busy) return;
    setBusy(true);
    const ok = await fn();
    setBusy(false);
    if (ok) { onDone(); onClose(); }
  };

  const confirmApprove = () => {
    if ((appt.date || appt.time) && !(appt.date && appt.time)) return notify('Set both the date and the time of the appointment.', 'Incomplete appointment');
    return run(() => approveItem(item, { note: note.trim(), appointment_date: appt.date, appointment_time: appt.time.trim() }));
  };
  const confirmReject = () => reason.trim().length >= 3 && run(() => rejectItem(item, reason.trim()));

  let footer;
  if (mode === 'approve') {
    footer = <>
      <button type="button" className={styles.btnGhost} onClick={() => setMode('view')}>Back</button>
      <button type="button" className={styles.btn} disabled={busy} onClick={confirmApprove}><i className="fa-solid fa-circle-check" /> {busy ? 'Approving...' : 'Confirm approval'}</button>
    </>;
  } else if (mode === 'reject') {
    footer = <>
      <button type="button" className={styles.btnGhost} onClick={() => setMode('view')}>Back</button>
      <button type="button" className={styles.btnDanger} disabled={busy || reason.trim().length < 3} onClick={confirmReject}><i className="fa-solid fa-circle-xmark" /> Confirm rejection</button>
    </>;
  } else {
    footer = <>
      <button type="button" className={styles.btnDanger} onClick={() => setMode('reject')}><i className="fa-solid fa-ban" /> Reject</button>
      <button type="button" className={styles.btn} onClick={() => setMode('approve')}><i className="fa-solid fa-circle-check" /> Approve</button>
    </>;
  }

  return (
    <Modal title={`Review · ${item.reference_no}`} wide onClose={onClose} footer={footer}>
      <div style={{ textAlign: 'left' }}>
        <div className={styles.cardHead}>
          <h2 style={{ fontSize: '1.3rem' }}>{typeLabel(item)}{item.detail ? ` · ${item.detail}` : ''}</h2>
          <Badge tone={overdue ? 'bad' : 'warn'}>{overdue ? `Waiting ${waitingDays(item)} days` : 'Waiting for your approval'}</Badge>
        </div>

        <div className={styles.kv}>
          <KV label="Requester" value={item.requester} />
          <KV label="Email" value={item.email} />
          {item.sched_date && <KV label="Requested schedule" value={`${fmtDate(item.sched_date)} · ${item.sched_time}`} />}
          <KV label="Submitted" value={fmtDateTime(item.submitted_at)} />
          <KV label="Fee" value={item.fee == null ? 'Set by the parish' : peso(item.fee)} />
          <div>
            <small>Payment status</small>
            <strong>{item.pay_method === 'gcash' ? 'GCash' : 'At the parish office'}</strong>{' '}
            <Badge tone={pay.tone}>{pay.label}</Badge>
          </div>
        </div>

        <h3 className={styles.sect}><i className="fa-solid fa-file-lines" /> Request form</h3>
        {loading && <p className={styles.note}>Loading details...</p>}
        {error && <p className={styles.note}>{error}</p>}
        {data && (
          <>
            <div className={styles.kv}>{data.fields.map((f) => <KV key={f.label} label={f.label} value={f.value} />)}</div>
            {data.sponsors.length > 0 && (
              <>
                <h3 className={styles.sect}><i className="fa-solid fa-users" /> Sponsors ({data.sponsors.length})</h3>
                <table className={styles.mini}>
                  <thead><tr><th>#</th><th>Name</th><th>Address</th></tr></thead>
                  <tbody>{data.sponsors.map((s, i) => <tr key={i}><td>{i + 1}</td><td>{s.name}</td><td>{s.address}</td></tr>)}</tbody>
                </table>
              </>
            )}
            <h3 className={styles.sect}><i className="fa-solid fa-folder-open" /> Documents</h3>
            {data.files.length === 0 ? <p className={styles.note}>No uploaded documents.</p> : (
              <div className={styles.files}>
                {data.files.map((f) => (
                  <div key={f.url} className={styles.fileRow}>
                    <span><i className={`fa-solid ${f.image ? 'fa-image' : 'fa-file-pdf'}`} /> {f.label} · {f.name}</span>
                    <a href={f.url} target="_blank" rel="noreferrer">View</a>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {mode === 'approve' && (
          <>
            <h3 className={styles.sect}><i className="fa-solid fa-calendar-check" /> Appointment with the Parish Priest (optional)</h3>
            <div className={styles.formGrid}>
              <label><span>Date</span><input className={styles.input} type="date" min={TODAY} value={appt.date} onChange={(e) => setAppt({ ...appt, date: e.target.value })} /></label>
              <label><span>Time</span><input className={styles.input} placeholder="e.g. 3:00 PM" value={appt.time} onChange={(e) => setAppt({ ...appt, time: e.target.value })} /></label>
            </div>
            <div className={styles.rejectBox}>
              <textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={500}
                placeholder="Note for the requester (optional). Example: Please meet me at the Parish Priest's Office." />
            </div>
            <p className={styles.note} style={{ marginTop: '0.75rem' }}>The requester will be emailed with the appointment and your note.</p>
          </>
        )}
        {mode === 'reject' && (
          <div className={styles.rejectBox}>
            <textarea autoFocus value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500}
              placeholder="Reason for rejecting (required, emailed to the requester)" />
          </div>
        )}
        {mode === 'view' && (
          <p className={styles.note} style={{ marginTop: '1rem' }}>
            Requirements and payment were checked by the staff. Approving lets them confirm the schedule and email the requester.
          </p>
        )}
      </div>
    </Modal>
  );
}
