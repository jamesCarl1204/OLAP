import { useState } from 'react';
import Modal from '../../Staff/components/Modal.jsx';
import { call, ROLE_LABEL } from '../data/admin.js';
import styles from '../../Staff/styles/Staff.module.css';

const ROLES = Object.keys(ROLE_LABEL);

export default function ApproveModal({ req, onClose, onSaved }) {
  const [f, setF] = useState({ role: req.role_requested || 'staff', password: '' });
  const [busy, setBusy] = useState(false);

  const save = async () => {
    if (busy) return;
    setBusy(true);
    const { ok } = await call('POST', `/api/admin/account-requests/${req.id}/approve`, f, 'Not approved');
    setBusy(false);
    if (ok) onSaved();
  };

  return (
    <Modal title={`Approve -+ ${req.full_name}`} onClose={onClose}
      footer={<>
        <button type="button" className={styles.btnGhost} onClick={onClose}>Cancel</button>
        <button type="button" className={styles.btn} disabled={busy || f.password.length < 8} onClick={save}><i className="fa-solid fa-circle-check" /> Create account</button>
      </>}>
      <div className={styles.formGrid} style={{ textAlign: 'left', gridTemplateColumns: '1fr' }}>
        <p className={styles.note}>{req.email}{req.message ? ` -+ "${req.message}"` : ''}</p>
        <label><span>Role</span>
          <select className={styles.select} value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })}>
            {ROLES.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
          </select></label>
        <label><span>Temporary password (at least 8 characters)</span>
          <input className={styles.input} type="password" autoComplete="new-password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></label>
      </div>
    </Modal>
  );
}
