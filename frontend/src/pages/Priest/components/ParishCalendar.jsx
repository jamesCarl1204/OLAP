import { useMemo, useState } from 'react';
import { useApi } from '../../Staff/data/useApi.js';
import { KIND_LABEL } from '../data/priest.js';
import styles from '../styles/Priest.module.css';

const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const pad = (n) => String(n).padStart(2, '0');
const keyOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export default function ParishCalendar() {
  const today = new Date();
  const [view, setView] = useState(new Date(today.getFullYear(), today.getMonth(), 1));
  const [picked, setPicked] = useState(keyOf(today));
  const month = `${view.getFullYear()}-${pad(view.getMonth() + 1)}`;
  const { data, error } = useApi(`/api/priest/calendar?month=${month}`);

  const byDay = useMemo(() => {
    const m = {};
    for (const e of data?.events || []) (m[e.date] ||= []).push(e);
    return m;
  }, [data]);

  // Only as many weeks as the month needs (5 or 6 rows).
  const cells = useMemo(() => {
    const days = new Date(view.getFullYear(), view.getMonth() + 1, 0).getDate();
    const total = Math.ceil((view.getDay() + days) / 7) * 7;
    return Array.from({ length: total }, (_, i) => new Date(view.getFullYear(), view.getMonth(), 1 - view.getDay() + i));
  }, [view]);

  const move = (n) => setView(new Date(view.getFullYear(), view.getMonth() + n, 1));
  const list = byDay[picked] || [];
  const todayKey = keyOf(today);

  return (
    <>
      <div className={styles.calNav}>
        <button type="button" onClick={() => move(-1)} aria-label="Previous month"><i className="fa-solid fa-chevron-left" /></button>
        <strong>{view.toLocaleDateString('en-PH', { month: 'long', year: 'numeric' })}</strong>
        <button type="button" onClick={() => move(1)} aria-label="Next month"><i className="fa-solid fa-chevron-right" /></button>
      </div>

      <div className={styles.calGrid}>
        {DOW.map((d) => <span key={d} className={styles.dow}>{d}</span>)}
        {cells.map((d) => {
          const k = keyOf(d);
          const ev = byDay[k] || [];
          const cls = [
            styles.day,
            d.getMonth() !== view.getMonth() ? styles.out : '',
            k === todayKey ? styles.today : '',
            k === picked ? styles.picked : '',
          ].join(' ');
          return (
            <button key={k} type="button" className={cls} onClick={() => setPicked(k)}
              aria-label={`${d.toDateString()}${ev.length ? `, ${ev.length} schedule(s)` : ''}`}>
              {d.getDate()}
              {ev.length > 0 && (
                <span className={`${styles.dot} ${ev.some((e) => e.status !== 'pending') ? '' : styles.dotPending}`} />
              )}
            </button>
          );
        })}
      </div>

      <div className={styles.legend}>
        <span><span className={styles.key} /> Confirmed</span>
        <span><span className={`${styles.key} ${styles.dotPending}`} /> Not yet confirmed</span>
      </div>

      <div className={styles.dayList}>
        {error && <p className={styles.empty}>{error}</p>}
        {!error && <p className={styles.dayEmpty}><b>{list.length}</b> event{list.length === 1 ? '' : 's'} scheduled on {new Date(`${picked}T00:00:00`).toLocaleDateString('en-PH', { month: 'long', day: 'numeric', year: 'numeric' })}.</p>}
         {list.map((e) => (
          <div key={`${e.kind}${e.id}`} className={styles.dayItem}>
            <time>{e.time || '—'}</time>
            <div>
              <b>{KIND_LABEL[e.kind]}</b> · {e.title}
              <small>{e.reference_no} · {e.status === 'pending' ? 'Not yet confirmed' : e.status}</small>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}