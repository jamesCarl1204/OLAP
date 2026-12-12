import { useState } from 'react';
import { actions } from '../data/store.js';
import { usePriestApproval } from '../data/usePriestApproval.js';
import styles from '../styles/Staff.module.css';

const OPEN = ['pending', 'on_hold'];

export default function MarriageActions({ booking }) {
  const [sched, setSched] = useState({ date: booking.confirmed_date || '', time: booking.confirmed_time || '' });
  const { approved: priestOk } = usePriestApproval('marriage', booking.id);
  const p = booking.payment || {};
  const id = booking.id;
  const open = OPEN.includes(booking.status);
  const gcash = p.method === 'gcash';
  const payOk = ['verified', 'paid_on_pickup'].includes(p.status);

  if (['completed', 'rejected'].includes(booking.status)) return null;

  return (
    <div style={{ marginTop: '1.25rem' }}>
      {open && (
        <div className={styles.formGrid}>
          <label><span>Confirmed date</span>
            <input className={styles.input} type="date" value={sched.date} onChange={(e) => setSched({ ...sched, date: e.target.value })} /></label>
          <label><span>Confirmed time</span>
            <input className={styles.input} value={sched.time} onChange={(e) => setSched({ ...sched, time: e.target.value })} /></label>
        </div>
      )}
      <div className={styles.row}>
        {open && gcash && ['pending', 'rejected'].includes(p.status) &&
          <button type="button" className={styles.btn} onClick={() => actions.verifyMarriagePayment(id)}><i className="fa-solid fa-circle-check" /> Verify payment</button>}
        {open && gcash && p.status === 'pending' &&
          <button type="button" className={styles.btnDanger} onClick={() => actions.rejectMarriagePayment(id)}><i className="fa-solid fa-circle-xmark" /> Reject payment</button>}
        {open && <button type="button" className={styles.btn} disabled={!payOk || !priestOk || !sched.date || !sched.time}
          onClick={() => actions.approveMarriage(id, sched)}><i className="fa-solid fa-paper-plane" /> Approve &amp; send email</button>}
        {booking.status === 'pending' && <button type="button" className={styles.btnGhost} onClick={() => actions.holdMarriage(id)}><i className="fa-solid fa-pause" /> Put on hold</button>}
        {booking.status === 'on_hold' && <button type="button" className={styles.btnGhost} onClick={() => actions.resumeMarriage(id)}><i className="fa-solid fa-rotate-right" /> Resume</button>}
        {open && <button type="button" className={styles.btnDanger} onClick={() => actions.rejectMarriage(id)}><i className="fa-solid fa-ban" /> Reject</button>}
        {booking.status === 'approved' && <button type="button" className={styles.btn} onClick={() => actions.completeMarriage(id)}><i className="fa-solid fa-circle-check" /> Mark completed</button>}
      </div>
      {open && !payOk && <p className={styles.note} style={{ marginTop: '0.6rem' }}>Approval needs a verified payment.</p>}
      {open && !priestOk && <p className={styles.note} style={{ marginTop: '0.6rem' }}>Waiting for the Parish Priest's approval.</p>}
    </div>
  );
}