import { useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { useApi } from '../Staff/data/useApi.js';
import { fmtDateTime } from '../Staff/data/mock.js';
import { notify } from '../Staff/data/dialog.js';
import { send } from './data/priest.js';
import styles from '../Staff/styles/Staff.module.css';

function NameForm({ user, onSaved }) {
  const [name, setName] = useState(user.full_name || '');
  const [busy, setBusy] = useState(false);

  const save = async (e) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    const { ok, data } = await send('PUT', '/api/priest/profile', { full_name: name });
    setBusy(false);
    if (!ok) return notify(data.message || 'Could not save your name.', 'Not saved');
    onSaved(data.user);
    notify('Your name was saved. New certificates will use it as the signatory.', 'Profile saved');
  };

  return (
    <form className={styles.card} onSubmit={save}>
      <h2><i className="fa-solid fa-user" /> Account</h2>
      <div className={styles.formGrid}>
        <label><span>Full name (as signed on certificates)</span>
          <input className={styles.input} value={name} onChange={(e) => setName(e.target.value.toUpperCase())} required /></label>
        <label><span>Email</span><input className={styles.input} value={user.email} disabled /></label>
        <label><span>Role</span><input className={styles.input} value="Parish Priest" disabled /></label>
        <label><span>Last sign-in</span><input className={styles.input} value={fmtDateTime(user.last_login_at)} disabled /></label>
      </div>
      <div className={styles.row}>
        <button type="submit" className={styles.btn} disabled={busy}><i className="fa-solid fa-floppy-disk" /> {busy ? 'Saving...' : 'Save name'}</button>
      </div>
    </form>
  );
}

function PasswordForm() {
  const [f, setF] = useState({ current: '', next: '', again: '' });
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const save = async (e) => {
    e.preventDefault();
    if (busy) return;
    if (f.next !== f.again) return notify('The new passwords do not match.', 'Not saved');
    setBusy(true);
    const { ok, data } = await send('PUT', '/api/priest/profile/password', { current: f.current, next: f.next });
    setBusy(false);
    if (!ok) return notify(data.message || 'Could not change your password.', 'Not saved');
    setF({ current: '', next: '', again: '' });
    notify('Your password was changed.', 'Password changed');
  };

  return (
    <form className={styles.card} onSubmit={save}>
      <h2><i className="fa-solid fa-key" /> Change password</h2>
      <div className={styles.formGrid}>
        <label><span>Current password</span>
          <input className={styles.input} type="password" autoComplete="current-password" value={f.current} onChange={set('current')} required /></label>
        <span />
        <label><span>New password (at least 8 characters)</span>
          <input className={styles.input} type="password" autoComplete="new-password" minLength={8} value={f.next} onChange={set('next')} required /></label>
        <label><span>Repeat new password</span>
          <input className={styles.input} type="password" autoComplete="new-password" minLength={8} value={f.again} onChange={set('again')} required /></label>
      </div>
      <div className={styles.row}>
        <button type="submit" className={styles.btn} disabled={busy}><i className="fa-solid fa-lock" /> {busy ? 'Changing...' : 'Change password'}</button>
      </div>
    </form>
  );
}

export default function ProfilePage() {
  const { setUser } = useOutletContext();
  const { data, error, loading } = useApi('/api/priest/profile');

  return (
    <>
      <div className={styles.pageHead}>
        <div>
          <h1>Profile</h1>
          <p>Your account details and password.</p>
        </div>
      </div>
      {loading && <p className={styles.empty}>Loading...</p>}
      {error && <p className={styles.note}>{error}</p>}
      {data?.user && (
        <div className={styles.stack}>
          <NameForm key={data.user.id} user={data.user} onSaved={(u) => setUser((old) => ({ ...old, ...u }))} />
          <PasswordForm />
        </div>
      )}
    </>
  );
}