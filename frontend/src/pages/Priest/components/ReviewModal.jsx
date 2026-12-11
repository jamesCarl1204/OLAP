import { useState } from 'react';
import Modal from '../../Staff/components/Modal.jsx';
import Badge from '../../Staff/components/Badge.jsx';
import { PAYMENT_STATUS, peso, fmtDate, fmtDateTime } from '../../Staff/data/mock.js';
import { typeLabel, titleCase, approveItem, rejectItem } from '../data/priest.js';
import styles from '../../Staff/styles/Staff.module.css';

const SUBJECT = { certificate: 'Name on certificate', baptism: 'Child', mass: 'Person to be prayed for', marriage: 'Couple' };
const DETAIL = { certificate: 'Purpose', baptism: 'Baptism type', mass: 'Intention', marriage: 'Marriage type' };

function KV({ label, value }) {
  return <div><small>{label}</small><strong>{value || '—'}</strong></div>;
}

export default function ReviewModal({ item, onClose, onDone }) {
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
          <KV label={SUBJECT[item.kind]} value={item.subject} />
          <KV label={DETAIL[item.kind]} value={item.kind === 'marriage' ? titleCase(item.detail) : item.detail} />
          <KV label="Requester" value={item.requester} />
          <KV label="Email" value={item.email} />
          {item.sched_date && <KV label="Schedule" value={`${fmtDate(item.sched_date)} · ${item.sched_time}`} />}
          <KV label="Submitted" value={fmtDateTime(item.submitted_at)} />
          <KV label="Fee" value={item.fee == null ? 'Set by the parish' : peso(item.fee)} />
          <div>
            <small>Payment</small>
            <strong>{item.pay_method === 'gcash' ? 'GCash' : 'At the parish office'}</strong>{' '}
            <Badge tone={pay.tone}>{pay.label}</Badge>
          </div>
        </div>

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