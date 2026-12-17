import { useEffect, useState } from 'react';
import styles from './Announcements.module.css';

const day = (s) => new Date(s).toLocaleDateString('en-PH', { month: 'long', day: 'numeric', year: 'numeric' });

export default function Announcements() {
  const [items, setItems] = useState([]);
  const [open, setOpen] = useState(null);

  useEffect(() => {
    let alive = true;
    fetch('/api/announcements')
      .then((r) => (r.ok ? r.json() : { announcements: [] }))
      .then((d) => alive && setItems(d.announcements || []))
      .catch(() => {});
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && setOpen(null);
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = ''; };
  }, [open]);

  if (items.length === 0) return null; // walang published = walang section

  return (
    <section id="announcements" className={styles.section}>
      <div className="container">
        <div className={styles.head}>
          <span className="eyebrow">Parish News</span>
          <h2>Announcements</h2>
          <div className="divider" />
        </div>

        <div className={styles.grid}>
          {items.map((a) => (
            <button key={a.id} type="button" className={styles.card} onClick={() => setOpen(a)}>
              {a.image_url && <img src={a.image_url} alt={a.title} loading="lazy" />}
              <span className={styles.cardBody}>
                <time>{day(a.posted_at)}</time>
                <strong>{a.title}</strong>
                {a.summary && <small>{a.summary}</small>}
                <em>View details <i className="fa-solid fa-arrow-right" /></em>
              </span>
            </button>
          ))}
        </div>
      </div>

      {open && (
        <div className={styles.overlay} onClick={() => setOpen(null)}>
          <div className={styles.modal} role="dialog" aria-modal="true" aria-label={open.title} onClick={(e) => e.stopPropagation()}>
            <button type="button" className={styles.close} onClick={() => setOpen(null)} aria-label="Close"><i className="fa-solid fa-xmark" /></button>
            {open.image_url && <img className={styles.poster} src={open.image_url} alt={open.title} />}
            <div className={styles.detail}>
              <time>{day(open.posted_at)}</time>
              <h3>{open.title}</h3>
              {open.body ? <p>{open.body}</p> : open.summary && <p>{open.summary}</p>}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}