import { useEffect, useState } from 'react';
import { useApi } from '../Staff/data/useApi.js';
import { notify } from '../Staff/data/dialog.js';
import { call } from './data/admin.js';
import styles from '../Staff/styles/Staff.module.css';

export default function SettingsPage() {
  const { data, error, loading, reload } = useApi('/api/admin/settings');
  const [values, setValues] = useState({});
  const [busy, setBusy] = useState(false);

  useEffect(() => { if (data) setValues(data.values); }, [data]);

  const save = async (e) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    const { ok } = await call('PUT', '/api/admin/settings', { values }, 'Not saved');
    setBusy(false);
    if (ok) { notify('System settings were saved.', 'Saved'); reload(); }
  };

  return (
    <>
      <div className={styles.pageHead}>
        <div>
          <span className="eyebrow">Administration</span>
          <h1>System Settings</h1>
          <p>Parish information and system configuration.</p>
        </div>
      </div>

      {error && <p className={styles.note} style={{ marginBottom: '1rem' }}>{error}</p>}
      {loading ? <p className={styles.empty}>Loading...</p> : (
        <form className={styles.card} onSubmit={save}>
          <div className={styles.formGrid}>
            {data?.fields.map((f) => (
              <label key={f.key}>
                <span>{f.label}</span>
                <input className={styles.input} type={f.type || 'text'} maxLength={255} value={values[f.key] ?? ''}
                  onChange={(e) => setValues({ ...values, [f.key]: e.target.value })} />
                {f.hint && <small className={styles.muted}>{f.hint}</small>}
              </label>
            ))}
          </div>
          <div className={styles.row}>
            <button type="submit" className={styles.btn} disabled={busy}><i className="fa-solid fa-floppy-disk" /> {busy ? 'Saving...' : 'Save settings'}</button>
          </div>
        </form>
      )}
    </>
  );
}
