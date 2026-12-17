import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import styles from './AnnouncementsPage.module.css';

const day = (s) => new Date(s).toLocaleDateString('en-PH', { month: 'long', day: 'numeric', year: 'numeric' });

// Fixed values so the lights look the same on every render.
const SPARKS = Array.from({ length: 16 }, (_, i) => ({
  left: (i * 53) % 100,
  size: 4 + ((i * 7) % 10),
  delay: (i * 0.9) % 9,
  dur: 9 + ((i * 3) % 8),
  dx: ((i * 17) % 60) - 30,
}));

function Lights() {
  return (
    <div className={styles.lights} aria-hidden="true">
      {SPARKS.map((s, i) => (
        <span key={i} className={styles.spark}
          style={{ left: `${s.left}%`, width: s.size, height: s.size, animationDelay: `${s.delay}s`, animationDuration: `${s.dur}s`, '--dx': `${s.dx}px` }} />
      ))}
      <span className={styles.sweep} />
    </div>
  );
}

// Spotlight that follows the mouse.
const spot = (e) => {
  const r = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty('--mx', `${e.clientX - r.left}px`);
  e.currentTarget.style.setProperty('--my', `${e.clientY - r.top}px`);
};

export default function AnnouncementsPage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [cat, setCat] = useState('All');
  const [open, setOpen] = useState(null);
  const [toast, setToast] = useState('');
  const [params, setParams] = useSearchParams();

  useEffect(() => {
    let alive = true;
    fetch('/api/announcements')
      .then((r) => (r.ok ? r.json() : { announcements: [] }))
      .then((d) => alive && setItems(d.announcements || []))
      .catch(() => {})
      .finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, []);

  // Shared link: /announcements?id=5 opens that announcement.
  useEffect(() => {
    const id = Number(params.get('id'));
    if (id && items.length) setOpen(items.find((a) => a.id === id) || null);
  }, [params, items]);

  const close = () => { setOpen(null); if (params.get('id')) setParams({}); };

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && close();
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = ''; };
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  // "category" is optional. The pills only appear if the API sends it.
  const cats = useMemo(() => ['All', ...new Set(items.map((a) => a.category).filter(Boolean))], [items]);
  const shown = items.filter((a) => cat === 'All' || a.category === cat);
  const featured = shown.find((a) => a.pinned) || shown[0];
  const rest = shown.filter((a) => a !== featured);

  const share = async (a) => {
    const url = `${window.location.origin}/announcements?id=${a.id}`;
    try {
      if (navigator.share) await navigator.share({ title: a.title, url });
      else {
        await navigator.clipboard.writeText(url);
        setToast('Link copied!');
        setTimeout(() => setToast(''), 2000);
      }
    } catch { /* cancelled */ }
  };

  return (
    <section className={styles.page}>
      <div className={styles.glowA} aria-hidden="true" />
      <div className={styles.glowB} aria-hidden="true" />

      <div className={styles.wrap}>
        <header className={`${styles.head} ${styles.reveal}`}>
          <span className={styles.eyebrow}>Live Parish Bulletin</span>
          <h1>Parish Announcements</h1>
          <p>Stay updated with the latest Mass schedules, liturgical celebrations, community outreach, and office advisories from Our Lady of the Airways Parish—accessible anytime with no login required.</p>
        </header>

        {loading && <p className={styles.empty}>Loading announcements...</p>}
        {!loading && items.length === 0 && <p className={styles.empty}>No announcements at the moment. Please check back soon.</p>}

        {featured && (
          <article className={`${styles.featured} ${styles.reveal}`} style={{ '--i': 1 }} onMouseMove={spot}>
            <div className={styles.poster}>
              {featured.image_url ? (
                <>
                  <div className={styles.posterBlur} style={{ backgroundImage: `url("${featured.image_url}")` }} />
                  <img className={styles.posterImg} src={featured.image_url} alt={featured.title} />
                </>
              ) : (
                <div className={styles.posterFallback}>
                  <small>Our Lady of the Airways Parish</small>
                  <h2>{featured.title}</h2>
                </div>
              )}
              <Lights />
              <span className={styles.star} aria-hidden="true">★</span>
            </div>

            <div className={styles.info}>
              <div className={styles.badges}>
                <span className={styles.pinned}>★ {featured.pinned ? 'Featured • Pinned' : 'Latest'}</span>
                {featured.category && <span className={styles.tag}>{featured.category}</span>}
              </div>
              <time>{day(featured.posted_at)}</time>
              <h2>{featured.title}</h2>
              {(featured.summary || featured.body) && <p>{featured.summary || featured.body}</p>}
              <div className={styles.actions}>
                <button type="button" className={styles.primary} onClick={() => setOpen(featured)}>
                  <i className="fa-regular fa-eye" /> View Full Details
                </button>
                <button type="button" className={styles.ghost} onClick={() => share(featured)}>
                  <i className="fa-solid fa-share-nodes" /> Share
                </button>
              </div>
            </div>
          </article>
        )}

        {items.length > 0 && (
          <div className={`${styles.bar} ${styles.reveal}`} style={{ '--i': 2 }}>
            <div className={styles.pills}>
              {cats.length > 1 && cats.map((c) => (
                <button key={c} type="button" className={`${styles.pill} ${cat === c ? styles.on : ''}`} onClick={() => setCat(c)}>{c}</button>
              ))}
            </div>
            <span className={styles.count}>Showing {shown.length} announcement{shown.length === 1 ? '' : 's'}</span>
          </div>
        )}

        {rest.length > 0 && (
          <div className={styles.grid}>
            {rest.map((a, i) => (
              <button key={a.id} type="button" className={`${styles.card} ${styles.reveal}`} style={{ '--i': i + 3 }}
                onClick={() => setOpen(a)} onMouseMove={spot}>
                <span className={styles.thumb}>
                  {a.image_url ? <img src={a.image_url} alt={a.title} loading="lazy" /> : <span className={styles.thumbFallback}><i className="fa-solid fa-church" /></span>}
                  <Lights />
                </span>
                <span className={styles.cardBody}>
                  <time>{day(a.posted_at)}</time>
                  <strong>{a.title}</strong>
                  {a.summary && <small>{a.summary}</small>}
                  <em>View details <i className="fa-solid fa-arrow-right" /></em>
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      {open && (
        <div className={styles.overlay} onClick={close}>
          <div className={styles.modal} role="dialog" aria-modal="true" aria-label={open.title} onClick={(e) => e.stopPropagation()}>
            <button type="button" className={styles.close} onClick={close} aria-label="Close"><i className="fa-solid fa-xmark" /></button>
            {open.image_url && <img className={styles.modalPoster} src={open.image_url} alt={open.title} />}
            <div className={styles.detail}>
              <time>{day(open.posted_at)}</time>
              <h3>{open.title}</h3>
              {(open.body || open.summary) && <p>{open.body || open.summary}</p>}
              <button type="button" className={styles.ghost} onClick={() => share(open)}><i className="fa-solid fa-share-nodes" /> Share</button>
            </div>
          </div>
        </div>
      )}

      {toast && <div className={styles.toast} role="status">{toast}</div>}
    </section>
  );
}