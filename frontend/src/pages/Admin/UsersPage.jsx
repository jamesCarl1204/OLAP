import { useState } from 'react';
import { useOutletContext, useSearchParams } from 'react-router-dom';
import Modal from '../Staff/components/Modal.jsx';
import Badge from '../Staff/components/Badge.jsx';
import { useApi } from '../Staff/data/useApi.js';
import { fmtDateTime } from '../Staff/data/mock.js';
import { askText } from '../Staff/data/dialog.js';
import { call, ROLE_LABEL, ROLE_TONE } from './data/admin.js';
import styles from '../Staff/styles/Staff.module.css';

const ROLES = Object.keys(ROLE_LABEL);

function UserModal({ user, meId, onClose, onSaved }) {
  const isNew = !user;
  const [f, setF] = useState({ full_name: user?.full_name || '', email: user?.email || '', role: user?.role || 'staff', password: '' });
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const save = async () => {
    if (busy) return;
    setBusy(true);
    const { ok } = await call(isNew ? 'POST' : 'PUT', isNew ? '/api/admin/users' : `/api/admin/users/${user.id}`, f, 'Not saved');
    setBusy(false);
    if (ok) onSaved();
  };

  return (
    <Modal title={isNew ? 'Create account' : 'Edit account'} onClose={onClose}
      footer={<>
        <button type="button" className={styles.btnGhost} onClick={onClose}>Cancel</button>
        <button type="button" className={styles.btn} disabled={busy} onClick={save}><i className="fa-solid fa-floppy-disk" /> {busy ? 'Saving...' : 'Save'}</button>
      </>}>
      <div className={styles.formGrid} style={{ textAlign: 'left', gridTemplateColumns: '1fr' }}>
        <label><span>Full name</span><input className={styles.input} value={f.full_name} onChange={set('full_name')} /></label>
        <label><span>Email</span><input className={styles.input} type="email" value={f.email} onChange={set('email')} /></label>
        <label><span>Role</span>
          <select className={styles.select} value={f.role} onChange={set('role')} disabled={!isNew && user.id === meId}>
            {ROLES.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
          </select>
        </label>
        {isNew && <label><span>Temporary password (at least 8 characters)</span>
          <input className={styles.input} type="password" autoComplete="new-password" value={f.password} onChange={set('password')} /></label>}
      </div>
    </Modal>
  );
}

function PasswordModal({ user, onClose }) {
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const save = async () => {
    if (busy) return;
    setBusy(true);
    const { ok } = await call('POST', `/api/admin/users/${user.id}/password`, { password }, 'Not saved');
    setBusy(false);
    if (ok) onClose();
  };
  return (
    <Modal title={`Reset password · ${user.full_name}`} onClose={onClose}
      footer={<>
        <button type="button" className={styles.btnGhost} onClick={onClose}>Cancel</button>
        <button type="button" className={styles.btn} disabled={busy || password.length < 8} onClick={save}><i className="fa-solid fa-key" /> Set password</button>
      </>}>
      <div style={{ textAlign: 'left' }}>
        <label className={styles.signField}><span>New password (at least 8 characters)</span>
          <input className={styles.input} type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} /></label>
        <p className={styles.note}>Give this password to the user. They can change it from their profile.</p>
      </div>
    </Modal>
  );
}

function ApproveModal({ req, onClose, onSaved }) {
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
    <Modal title={`Approve · ${req.full_name}`} onClose={onClose}
      footer={<>
        <button type="button" className={styles.btnGhost} onClick={onClose}>Cancel</button>
        <button type="button" className={styles.btn} disabled={busy || f.password.length < 8} onClick={save}><i className="fa-solid fa-circle-check" /> Create account</button>
      </>}>
      <div className={styles.formGrid} style={{ textAlign: 'left', gridTemplateColumns: '1fr' }}>
        <p className={styles.note}>{req.email}{req.message ? ` · "${req.message}"` : ''}</p>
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

function Users({ meId }) {
  const { data, error, loading, reload } = useApi('/api/admin/users');
  const [q, setQ] = useState('');
  const [role, setRole] = useState('');
  const [modal, setModal] = useState(null); // { type: 'edit'|'new'|'pass', user }
  const term = q.trim().toLowerCase();

  const rows = (data?.users || [])
    .filter((u) => !role || u.role === role)
    .filter((u) => !term || `${u.full_name} ${u.email}`.toLowerCase().includes(term));

  const toggle = async (u) => {
    const { ok } = await call('POST', `/api/admin/users/${u.id}/active`, { active: !u.is_active });
    if (ok) reload();
  };
  const saved = () => { setModal(null); reload(); };

  return (
    <>
      {error && <p className={styles.note} style={{ marginBottom: '1rem' }}>{error}</p>}
      <div className={styles.toolbar}>
        <div className={styles.search}>
          <i className="fa-solid fa-magnifying-glass" />
          <input className={styles.input} placeholder="Search name or email" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <select className={styles.select} value={role} onChange={(e) => setRole(e.target.value)}>
          <option value="">All roles</option>
          {ROLES.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
        </select>
        <button type="button" className={styles.btn} onClick={() => setModal({ type: 'new' })}><i className="fa-solid fa-user-plus" /> Create account</button>
      </div>

      <div className={styles.tableWrap}>
        {loading ? <p className={styles.empty}>Loading...</p> : rows.length === 0 ? <p className={styles.empty}>No accounts found.</p> : (
          <table className={styles.table}>
            <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th>Last sign-in</th><th /></tr></thead>
            <tbody>
              {rows.map((u) => (
                <tr key={u.id}>
                  <td><b>{u.full_name}</b>{u.id === meId && <span className={styles.muted}> (you)</span>}</td>
                  <td>{u.email}</td>
                  <td><Badge tone={ROLE_TONE[u.role]}>{ROLE_LABEL[u.role] || u.role}</Badge></td>
                  <td><Badge tone={u.is_active ? 'ok' : 'muted'}>{u.is_active ? 'Active' : 'Inactive'}</Badge></td>
                  <td className={styles.muted}>{fmtDateTime(u.last_login_at)}</td>
                  <td>
                    <button type="button" className={`${styles.btnGhost} ${styles.btnSm}`} onClick={() => setModal({ type: 'edit', user: u })}>Edit</button>{' '}
                    <button type="button" className={`${styles.btnGhost} ${styles.btnSm}`} onClick={() => setModal({ type: 'pass', user: u })}>Password</button>{' '}
                    {u.id !== meId && (
                      <button type="button" className={`${u.is_active ? styles.btnDanger : styles.btn} ${styles.btnSm}`} onClick={() => toggle(u)}>
                        {u.is_active ? 'Deactivate' : 'Activate'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {modal?.type === 'new' && <UserModal meId={meId} onClose={() => setModal(null)} onSaved={saved} />}
      {modal?.type === 'edit' && <UserModal key={modal.user.id} user={modal.user} meId={meId} onClose={() => setModal(null)} onSaved={saved} />}
      {modal?.type === 'pass' && <PasswordModal user={modal.user} onClose={() => setModal(null)} />}
    </>
  );
}

const REQ_TONE = { pending: 'warn', approved: 'ok', rejected: 'bad' };

function Requests({ onChanged }) {
  const { data, error, loading, reload } = useApi('/api/admin/account-requests');
  const [approving, setApproving] = useState(null);
  const rows = data?.requests || [];
  const done = () => { reload(); onChanged(); };

  const reject = async (r) => {
    const why = await askText(`Reason for rejecting the request of ${r.full_name}:`, { title: 'Reject account request' });
    if (!why || !why.trim()) return;
    const { ok } = await call('POST', `/api/admin/account-requests/${r.id}/reject`, { reason: why.trim() });
    if (ok) done();
  };

  return (
    <>
      {error && <p className={styles.note} style={{ marginBottom: '1rem' }}>{error}</p>}
      <div className={styles.tableWrap}>
        {loading ? <p className={styles.empty}>Loading...</p> : rows.length === 0 ? <p className={styles.empty}>No account requests.</p> : (
          <table className={styles.table}>
            <thead><tr><th>Name</th><th>Email</th><th>Role asked</th><th>Message</th><th>Status</th><th>Submitted</th><th /></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td><b>{r.full_name}</b></td>
                  <td>{r.email}</td>
                  <td>{ROLE_LABEL[r.role_requested] || r.role_requested}</td>
                  <td className={styles.muted}>{r.message || '—'}</td>
                  <td><Badge tone={REQ_TONE[r.status]}>{r.status}</Badge></td>
                  <td className={styles.muted}>{fmtDateTime(r.created_at)}</td>
                  <td>
                    {r.status === 'pending' && <>
                      <button type="button" className={`${styles.btn} ${styles.btnSm}`} onClick={() => setApproving(r)}>Approve</button>{' '}
                      <button type="button" className={`${styles.btnDanger} ${styles.btnSm}`} onClick={() => reject(r)}>Reject</button>
                    </>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      {approving && <ApproveModal req={approving} onClose={() => setApproving(null)} onSaved={() => { setApproving(null); done(); }} />}
    </>
  );
}

export default function UsersPage() {
  const { user, refreshCount } = useOutletContext();
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') === 'requests' ? 'requests' : 'users';

  return (
    <>
      <div className={styles.pageHead}>
        <div>
          <span className="eyebrow">Administration</span>
          <h1>User Management</h1>
          <p>Create, edit, deactivate, and manage Staff, Priest, and Admin accounts.</p>
        </div>
        <div className={styles.tabs}>
          <button type="button" className={`${styles.tab} ${tab === 'users' ? styles.on : ''}`} onClick={() => setParams({})}>Accounts</button>
          <button type="button" className={`${styles.tab} ${tab === 'requests' ? styles.on : ''}`} onClick={() => setParams({ tab: 'requests' })}>Account requests</button>
        </div>
      </div>
      {tab === 'users' ? <Users meId={user?.id} /> : <Requests onChanged={refreshCount} />}
    </>
  );
}
