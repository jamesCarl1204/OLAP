import { useState } from 'react';
import Modal from './Modal.jsx';
import Badge from './Badge.jsx';
import { call } from '../../Admin/data/admin.js';
import { askText } from '../data/dialog.js';
import { FUNERAL_STATUS, FUNERAL_PAY, FUNERAL_LABEL, peso, fmtDate, fmtDateTime } from '../data/mock.js';
import { SACRAMENTS } from '../../../data/certificates.js';
import styles from '../styles/Staff.module.css';

const KV = ({ label, value }) => <div><small>{label}</small><strong>{value || '—'}</strong></div>;

export default function FuneralModal({ f, events, onClose, onChanged }) {
  const burial = f.service === 'burial';
  const pay = f.payment;
  const closed = ['completed', 'rejected', 'cancelled'].includes(f.status);
  const verifying = ['under_verification', 'processing', 'pending_payment'].includes(f.status);
  const [sched, setSched] = useState({ date: f.confirmed_date || '', time: f.confirmed_time || '', priest: f.assigned_priest || '' });
  const [amount, setAmount] = useState(f.fee_total ?? '');
  const [method, setMethod] = useState(pay.method || 'pickup');
  const [busy, setBusy] = useState(false);

  const run = async (action, body = {}) => {
    if (busy) return;
    setBusy(true);
    const { ok } = await call('POST', `/api/staff/funerals/${f.id}/${action}`, body);
    setBusy(false);
    if (ok) onChanged();
  };
  const withReason = async (action, message, title, required) => {
    const why = await askText(message, { title, required });
    if (why === null || why === undefined) return; // cancelled
    run(action, { reason: why.trim() });
  };

  return (
    <Modal title={`${FUNERAL_LABEL[f.service]} · ${f.reference_no}`} wide onClose={onClose}
      footer={<>
        <a className={styles.btnGhost} href={`/api/staff/funerals/${f.id}/form.pdf`} target="_blank" rel="noreferrer"><i className="fa-solid fa-print" /> Printable form</a>
        <button type="button" className={styles.btn} onClick={onClose}>Close</button>
      </>}>
      <div style={{ textAlign: 'left' }}>
        <div className={styles.cardHead}>
          <h2 style={{ fontSize: '1.3rem' }}>{f.deceased_name}</h2>
          <Badge tone={FUNERAL_STATUS[f.status].tone}>{FUNERAL_STATUS[f.status].label}</Badge>
        </div>
        {f.reject_reason && <p className={styles.note} style={{ marginBottom: '1rem' }}><b>Reason:</b> {f.reject_reason}</p>}

        <h3 className={styles.sect}><i className="fa-solid fa-user" /> Deceased</h3>
        <div className={styles.kv}>
          <KV label="Age" value={f.deceased_age} />
          {burial ? <KV label="Sex" value={f.deceased_sex} /> : <KV label="Religion" value={f.deceased_religion} />}
          <KV label={burial ? 'Husband/Wife / Parents' : 'Child / Spouse of'} value={f.family_of} />
          <KV label="Cause of death" value={f.death_cause} />
          <KV label="Date of death" value={`${fmtDate(f.death_date)}${f.death_time ? ` · ${f.death_time}` : ''}`} />
          {burial ? <>
            <KV label="Requested burial" value={`${fmtDate(f.burial_date)} · ${f.burial_time}`} />
            <KV label="Place of burial" value={f.burial_place} />
            <KV label="Sacraments" value={SACRAMENTS.filter((s) => f.sacraments[s.key]).map((s) => s.label).join(', ') || 'None marked'} />
          </> : <>
            <KV label="Wake" value={`${fmtDate(f.wake_date)} · ${f.wake_nights} nights`} />
            <KV label="Burial" value={fmtDate(f.burial_date)} />
          </>}
        </div>

        <h3 className={styles.sect}><i className="fa-solid fa-address-book" /> {burial ? 'Person responsible' : 'Family representative'}</h3>
        <div className={styles.kv}>
          <KV label="Name" value={f.contact.name} />
          {!burial && <KV label="Relasyon" value={`${f.contact.relation} (${f.contact.age} yrs old)`} />}
          <KV label="Contact number" value={f.contact.phone} />
          <KV label="Email" value={f.contact.email} />
          <KV label="Address" value={f.contact.address} />
        </div>

        <h3 className={styles.sect}><i className="fa-solid fa-file-circle-check" /> {burial ? 'Death Certificate' : 'Mortuary Service Agreement'}</h3>
        <div className={styles.cardHead} style={{ marginBottom: 0 }}>
          <span>{f.docs_verified ? 'Verified' : 'Not yet verified'}{burial ? ' (original is returned, photocopy is kept)' : ''}</span>
          <Badge tone={f.docs_verified ? 'ok' : 'muted'}>{f.docs_verified ? 'Verified' : 'Pending'}</Badge>
        </div>
        {!closed && !f.docs_verified && (
          <div className={styles.row}>
            {f.status === 'for_physical_submission'
              ? <button type="button" className={styles.btn} disabled={busy} onClick={() => run('receive-documents')}><i className="fa-solid fa-inbox" /> Printed form received</button>
              : <button type="button" className={styles.btn} disabled={busy} onClick={() => run('verify-docs')}><i className="fa-solid fa-circle-check" /> Mark {burial ? 'Death Certificate' : 'Mortuary Service Agreement'} verified</button>}
          </div>
        )}

        {!closed && (
          <>
            <h3 className={styles.sect}><i className="fa-solid fa-calendar-days" /> Schedule{burial ? ' & assigned priest' : ''}</h3>
            <div className={styles.formGrid}>
              <label><span>{burial ? 'Confirmed burial date' : 'Confirmed wake date'}</span><input className={styles.input} type="date" value={sched.date} onChange={(e) => setSched({ ...sched, date: e.target.value })} /></label>
              <label><span>Confirmed time</span><input className={styles.input} type="time" value={sched.time} onChange={(e) => setSched({ ...sched, time: e.target.value })} /></label>
              {burial && <label><span>Assigned priest</span><input className={styles.input} value={sched.priest} onChange={(e) => setSched({ ...sched, priest: e.target.value })} /></label>}
            </div>
            <div className={styles.row}>
              <button type="button" className={styles.btnGhost} disabled={busy} onClick={() => run('update-details', sched)}><i className="fa-solid fa-floppy-disk" /> Save schedule</button>
            </div>
          </>
        )}
        {closed && f.confirmed_date && <div className={styles.kv} style={{ marginTop: '0.75rem' }}><KV label="Schedule" value={`${fmtDate(f.confirmed_date)} · ${f.confirmed_time}`} />{burial && <KV label="Priest" value={f.assigned_priest} />}</div>}

        <h3 className={styles.sect}><i className="fa-solid fa-money-check-dollar" /> Payment</h3>
        <div className={styles.cardHead} style={{ marginBottom: '0.6rem' }}>
          <strong>{f.fee_total == null ? 'Fee not set yet' : peso(f.fee_total)}</strong>
          <Badge tone={FUNERAL_PAY[pay.status].tone}>{FUNERAL_PAY[pay.status].label}</Badge>
        </div>
        <div className={styles.kv}>
          <KV label="Method" value={pay.method === 'gcash' ? 'GCash' : 'Cash on Hand'} />
          {pay.method === 'gcash' && <KV label="Sender" value={pay.sender_account_name ? `${pay.sender_account_name} · ${pay.sender_gcash_number}` : null} />}
          {pay.gcash_ref && <KV label="GCash reference" value={pay.gcash_ref} />}
        </div>
        {pay.reject_reason && <p className={styles.note} style={{ marginTop: '0.6rem' }}><b>Rejected:</b> {pay.reject_reason}</p>}
        {pay.proof && <p style={{ marginTop: '0.6rem', fontSize: '0.8rem' }}><i className="fa-solid fa-paperclip" /> {pay.proof.name} · <a href={pay.proof.url} target="_blank" rel="noreferrer" style={{ color: 'var(--gold-700)', fontWeight: 700 }}>View proof</a></p>}
        {!closed && pay.status !== 'paid' && (
          <>
            <div className={styles.formGrid} style={{ marginTop: '0.75rem' }}>
              <label><span>Amount received (₱){burial ? ' · required for burial' : ''}</span><input className={styles.input} type="number" min="0" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} /></label>
              <label><span>Received as</span>
                <select className={styles.select} value={method} onChange={(e) => setMethod(e.target.value)}>
                  <option value="gcash">GCash</option><option value="pickup">Cash on Hand</option>
                </select></label>
            </div>
            <div className={styles.row}>
              <button type="button" className={styles.btn} disabled={busy} onClick={() => run('verify-payment', { amount, method })}>
                <i className="fa-solid fa-circle-check" /> {method === 'gcash' ? 'Verify GCash payment' : 'Record cash received'}
              </button>
              {pay.status === 'for_verification' && (
                <button type="button" className={styles.btnDanger} disabled={busy} onClick={() => withReason('reject-payment', 'Reason for rejecting this proof of payment (sent by email):', 'Reject payment', true)}>
                  <i className="fa-solid fa-circle-xmark" /> Reject proof
                </button>
              )}
            </div>
          </>
        )}

        {!closed && (
          <>
            <h3 className={styles.sect}><i className="fa-solid fa-bolt" /> Request status</h3>
            <div className={styles.row} style={{ marginTop: 0 }}>
              {f.status === 'under_verification' && <button type="button" className={styles.btnGhost} disabled={busy} onClick={() => run('set-status', { to: 'processing' })}>Start processing</button>}
              {['under_verification', 'processing'].includes(f.status) && <button type="button" className={styles.btnGhost} disabled={busy} onClick={() => run('set-status', { to: 'pending_payment' })}>Mark pending payment</button>}
              {f.status === 'pending_payment' && <button type="button" className={styles.btnGhost} disabled={busy} onClick={() => run('set-status', { to: 'processing' })}>Back to processing</button>}
              {verifying && <button type="button" className={styles.btn} disabled={busy} onClick={() => run('confirm')}><i className="fa-solid fa-circle-check" /> Confirm request</button>}
              {f.status === 'confirmed' && <button type="button" className={styles.btn} disabled={busy} onClick={() => run('complete')}><i className="fa-solid fa-flag-checkered" /> Mark completed (service conducted)</button>}
              <button type="button" className={styles.btnDanger} disabled={busy} onClick={() => withReason('reject', 'Reason for rejecting this request (sent by email):', 'Reject request', true)}><i className="fa-solid fa-ban" /> Reject</button>
              <button type="button" className={styles.btnGhost} disabled={busy} onClick={() => withReason('cancel', 'Reason for cancelling (optional):', 'Cancel request', false)}>Cancel request</button>
            </div>
            {verifying && <p className={styles.note} style={{ marginTop: '0.6rem' }}>Confirm needs: {burial ? 'verified Death Certificate, confirmed schedule, assigned priest' : 'verified Mortuary Service Agreement'} and a recorded payment.</p>}
          </>
        )}

        <h3 className={styles.sect}><i className="fa-solid fa-clock-rotate-left" /> Activity</h3>
        <ul className={styles.timeline}>
          {[...events].reverse().map((e, i) => <li key={i}>{e.note}<small>{e.actor} · {fmtDateTime(e.at)}</small></li>)}
        </ul>
      </div>
    </Modal>
  );
}