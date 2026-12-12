import { useState } from 'react';
import Modal from '../../Staff/components/Modal.jsx';
import Badge from '../../Staff/components/Badge.jsx';
import { useApi } from '../../Staff/data/useApi.js';
import { PAYMENT_STATUS, peso, fmtDate, fmtDateTime } from '../../Staff/data/mock.js';
import { typeLabel, approveItem, rejectItem } from '../data/priest.js';
import styles from '../../Staff/styles/Staff.module.css';

function KV({ label, value }) {
  return <div><small>{label}</small><strong>{value || '—'}</strong></div>;
}

export default function ReviewModal({ item, onClose, onDone }) {
  const { data, loading, error } = useApi(`/api/priest/approvals/${item.kind}/${item.id}`);
  const [rejecting, setRejecting] = useState(false);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const pay = PAYMENT_STATUS[item.pay_status] || { label: item.pay_status || '—', tone: 'muted' };
  const canReject = text.trim().length >= 3;

  const run = async (fn) => {
    if (busy) return;
    setBusy(true);
    const ok = await fn();
    setBusy(false);
    if (ok) { onDone(); onClose(); }
  };
  const approve = () => run(() => approveItem(item, text.trim()));
  const reject = () => canReject && run(() => rejectItem(item, text.trim()));
  const switchMode = (r) => { setRejecting(r); setText(''); };

  const footer = rejecting ? (
    <>
      <button type="button" className={styles.btnGhost} onClick={() => switchMode(false)}>Back</button>
      <button type="button" className={styles.btnDanger} disabled={!canReject || busy} onClick={reject}>
        <i className="fa-solid fa-circle-xmark" /> Confirm rejection
      </button>
    </>
  ) : (
    <>
      <button type="button" className={styles.btnDanger} onClick={() => switchMode(true)}>
        <i className="fa-solid fa-ban" /> Reject
      </button>
      <button type="button" className={styles.btn} disabled={busy} onClick={approve}>
        <i className="fa-solid fa-circle-check" /> {busy ? 'Approving...' : 'Approve'}
      </button>
    </>
  );

  return (
    <Modal title={`Review · ${item.reference_no}`} wide onClose={onClose} footer={footer}>
      <div style={{ textAlign: 'left' }}>
        <div className={styles.cardHead}>
          <h2 style={{ fontSize: '1.3rem' }}>{typeLabel(item)}</h2>
          <Badge tone="warn">Waiting for your approval</Badge>
        </div>

        <div className={styles.kv}>
          <KV label="Requester" value={item.requester} />
          <KV label="Email" value={item.email} />
          {item.sched_date && <KV label="Requested schedule" value={`${fmtDate(item.sched_date)} · ${item.sched_time}`} />}
          <KV label="Submitted" value={fmtDateTime(item.submitted_at)} />
          <KV label="Fee" value={item.fee == null ? 'Set by the parish' : peso(item.fee)} />
          <div>
            <small>Payment</small>
            <strong>{item.pay_method === 'gcash' ? 'GCash' : 'At the parish office'}</strong>{' '}
            <Badge tone={pay.tone}>{pay.label}</Badge>
          </div>
        </div>

        <h3 className={styles.sect}><i className="fa-solid fa-file-lines" /> Request form</h3>
        {loading && <p className={styles.note}>Loading details...</p>}
        {error && <p className={styles.note}>{error}</p>}
        {data && (
          <>
            <div className={styles.kv}>
              {data.fields.map((f) => <KV key={f.label} label={f.label} value={f.value} />)}
            </div>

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

        <p className={styles.note} style={{ marginTop: '1rem' }}>
          {item.kind === 'certificate'
            ? 'The record check is done. Approving lets the staff generate and release this certificate.'
            : 'Requirements and payment were checked by the staff. Approving lets them confirm the schedule and email the requester.'}
        </p>

        <div className={styles.rejectBox}>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={rejecting ? 'Reason for rejecting (emailed to the requester)' : 'Note for the staff (optional)'}
          />
        </div>
      </div>
    </Modal>
  );
}