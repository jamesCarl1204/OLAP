import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useApi } from '../Staff/data/useApi.js';
import { notify } from '../Staff/data/dialog.js';
import AnnouncementsPage from '../Staff/components/AnnouncementsPage.jsx';
import { call } from './data/admin.js';
import styles from '../Staff/styles/Staff.module.css';

const TABS = [
  ['fees', 'Service Fees'], ['booking', 'Booking Dates & Times'], ['mass', 'Mass Schedule'],
  ['announcements', 'Announcements'], ['gcash', 'GCash Payment'], ['privacy', 'Privacy Notice'], ['general', 'General & Session'],
];
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function Area({ label, hint, ...p }) {
  return (
    <label><span>{label}</span>
      <div className={styles.rejectBox} style={{ marginTop: 0 }}><textarea style={{ minHeight: '9rem' }} {...p} /></div>
      {hint && <small className={styles.muted}>{hint}</small>}
    </label>
  );
}

export default function SettingsPage() {
  const { data, error, loading, reload } = useApi('/api/admin/settings');
  const [params, setParams] = useSearchParams();
  const tab = TABS.some((t) => t[0] === params.get('tab')) ? params.get('tab') : 'fees';
  const [values, setValues] = useState({});
  const [types, setTypes] = useState([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!data) return;
    setValues(data.values);
    setTypes(data.baptismTypes.map((t) => ({ ...t, timesText: t.times.join('\n') })));
  }, [data]);

  const set = (k) => (e) => setValues({ ...values, [k]: e.target.value });
  const setType = (i, patch) => setTypes(types.map((t, n) => (n === i ? { ...t, ...patch } : t)));
  const toggleDay = (i, d) => {
    const w = types[i].weekdays;
    setType(i, { weekdays: w.includes(d) ? w.filter((x) => x !== d) : [...w, d].sort() });
  };

  const save = async (e) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    const body = {
      values,
      baptismTypes: types.map((t) => ({
        code: t.code, base: t.base, stipend: t.stipend, weekdays: t.weekdays,
        times: t.timesText.split(/\r?\n/).map((x) => x.trim()).filter(Boolean),
      })),
    };
    const { ok } = await call('PUT', '/api/admin/settings', body, 'Not saved');
    setBusy(false);
    if (ok) { notify('Settings saved. The request forms now use the new values.', 'Saved'); reload(); }
  };

  const sc = data?.schema;
  const fld = (f) => (
    <label key={f.key}><span>{f.label}</span>
      <input className={styles.input} type={f.type || 'text'} maxLength={255} value={values[f.key] ?? ''} onChange={set(f.key)} />
      {f.hint && <small className={styles.muted}>{f.hint}</small>}
    </label>
  );

  return (
    <>
      <div className={styles.pageHead}>
        <div>
          <span className="eyebrow">Administration</span>
          <h1>System Settings</h1>
          <p>Fees, booking schedules, payment details, privacy notice, and session timeout.</p>
        </div>
      </div>

      {error && <p className={styles.note} style={{ marginBottom: '1rem' }}>{error}</p>}

      <div style={{ overflowX: 'auto', marginBottom: '1rem' }}>
        <div className={styles.tabs}>
          {TABS.map(([id, label]) => (
            <button key={id} type="button" className={`${styles.tab} ${tab === id ? styles.on : ''}`} style={{ whiteSpace: 'nowrap' }}
              onClick={() => setParams({ tab: id })}>{label}</button>
          ))}
        </div>
      </div>

      {tab === 'announcements' ? <AnnouncementsPage /> : loading ? <p className={styles.empty}>Loading...</p> : sc && (
        <form className={styles.card} onSubmit={save}>
          {tab === 'fees' && (
            <>
              <h2><i className="fa-solid fa-peso-sign" /> Service fees</h2>
              <p className={styles.note} style={{ marginBottom: '1rem' }}>Any changes made here will take effect immediately and will be reflected in the request forms, including applicable fees.</p>
              <div className={styles.formGrid}>
                {sc.fees.map((f) => (
                  <label key={f.key}><span>{f.label} (₱)</span>
                    <input className={styles.input} type="number" min="0" step="0.01" value={values[f.key] ?? ''} onChange={set(f.key)} /></label>
                ))}
              </div>
              <h3 className={styles.sect}><i className="fa-solid fa-water" /> Baptism fees</h3>
              <div className={styles.tableWrap} style={{ boxShadow: 'none' }}>
                <table className={styles.table}>
                  <thead><tr><th>Baptism type</th><th>Base fee (₱)</th><th>Priest's stipend (₱)</th></tr></thead>
                  <tbody>
                    {types.map((t, i) => (
                      <tr key={t.code}>
                        <td><b>{t.title}</b></td>
                        <td><input className={styles.input} type="number" min="0" value={t.base} onChange={(e) => setType(i, { base: e.target.value })} /></td>
                        <td><input className={styles.input} type="number" min="0" value={t.stipend} onChange={(e) => setType(i, { stipend: e.target.value })} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}

          {tab === 'booking' && (
            <>
              <h2><i className="fa-regular fa-calendar" /> Available booking dates & times</h2>
              {types.map((t, i) => (
                <div key={t.code} style={{ marginBottom: '1.25rem' }}>
                  <h3 className={styles.sect}>{t.title}</h3>
                  <div className={styles.row} style={{ marginTop: 0 }}>
                    {DAYS.map((d, n) => (
                      <label key={d} style={{ display: 'flex', gap: '0.3rem', fontSize: '0.85rem' }}>
                        <input type="checkbox" checked={t.weekdays.includes(n)} onChange={() => toggleDay(i, n)} style={{ accentColor: 'var(--gold-600)' }} /> {d}
                      </label>
                    ))}
                  </div>
                  <div style={{ marginTop: '0.6rem' }}>
                    <Area label="Available times (one per line)" value={t.timesText} onChange={(e) => setType(i, { timesText: e.target.value })} style={{ minHeight: '5rem' }} />
                  </div>
                </div>
              ))}
              <Area label={sc.long.find((f) => f.key === 'blocked_dates').label} hint={sc.long.find((f) => f.key === 'blocked_dates').hint}
                value={values.blocked_dates ?? ''} onChange={set('blocked_dates')} />
            </>
          )}

          {tab === 'mass' && (
            <>
              <h2><i className="fa-solid fa-hands-praying" /> Mass schedule</h2>
              <Area label={sc.long.find((f) => f.key === 'mass_times').label} hint="These are the available time options in the Mass Intention form and the times accepted by the server."
                value={values.mass_times ?? ''} onChange={set('mass_times')} />
            </>
          )}

          {tab === 'gcash' && (
            <>
              <h2><i className="fa-solid fa-mobile-screen" /> GCash payment details</h2>
              <div className={styles.formGrid}>{sc.gcash.map(fld)}</div>
            </>
          )}

          {tab === 'privacy' && (
            <>
              <h2><i className="fa-solid fa-shield-halved" /> Privacy notice</h2>
              <Area label="Privacy notice text (shown beside the consent checkbox on request forms)" value={values.privacy_notice ?? ''} onChange={set('privacy_notice')} maxLength={5000} />
            </>
          )}

          {tab === 'general' && (
            <>
              <h2><i className="fa-solid fa-gear" /> Parish information</h2>
              <div className={styles.formGrid}>{sc.parish.map(fld)}</div>
              <h3 className={styles.sect}><i className="fa-solid fa-hourglass-half" /> Session timeout</h3>
              <div className={styles.formGrid}>
                <label><span>Auto sign-out after inactivity (minutes, {sc.session.min}–{sc.session.max})</span>
                  <input className={styles.input} type="number" min={sc.session.min} max={sc.session.max} value={values[sc.session.key] ?? ''} onChange={set(sc.session.key)} />
                  <small className={styles.muted}>Applies to new sign-ins. The "Remember me" option (7 days) is not affected.</small></label>
              </div>
            </>
          )}

          <div className={styles.row}>
            <button type="submit" className={styles.btn} disabled={busy}><i className="fa-solid fa-floppy-disk" /> {busy ? 'Saving...' : 'Save settings'}</button>
          </div>
        </form>
      )}
    </>
  );
}