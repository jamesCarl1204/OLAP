import { useState } from 'react';
import { Link } from 'react-router-dom';
import styles from './Hero.module.css';

const SERVICES = [
  { icon: 'fa-solid fa-droplet', lines: ['Baptismal', 'Certificate'], to: '/request/baptismal' },
  { icon: 'fa-solid fa-dove', lines: ['Confirmation', 'Certificate'], to: '/request/confirmation' },
  { icon: 'fa-solid fa-file-circle-xmark', lines: ['No Record of', 'Baptism / Confirmation'], to: '/request' },
  { icon: 'fa-solid fa-baby', lines: ['Baptism Registration'], to: '/register/baptism' },
  { icon: 'fa-solid fa-wine-glass', lines: ['Mass Intention'], to: '/register/mass-intention' },
  { icon: 'fa-solid fa-ring', lines: ['Church Wedding', 'Inquiry'], to: '/register/marriage' },
];

const STEPS = [
  { label: 'Submitted', icon: 'fa-solid fa-check' },
  { label: 'Under Review', icon: 'fa-regular fa-clock' },
  { label: 'Processing', icon: 'fa-solid fa-gear' },
  { label: 'Ready for Release', icon: 'fa-solid fa-check' },
];

// Maps the request status from the server to a step (0-3). Adjust to match your backend.
const STEP_OF = {
  submitted: 0,
  pending: 1, payment_check: 1, record_check: 1, on_hold: 1,
  approved: 2,
  ready: 3, released: 3, sent: 3, completed: 3,
};

function Tracker() {
  const [ref, setRef] = useState('');
  const [step, setStep] = useState(null);
  const [rejected, setRejected] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const track = async (e) => {
    e.preventDefault();
    const code = ref.trim();
    if (!code || loading) return;
    setLoading(true);
    setError('');
    try {
      // NOTE: this endpoint must be added to the backend. Expected response: { status: 'payment_check' }
      const res = await fetch(`/api/requests/track?ref=${encodeURIComponent(code)}`);
      let data = {};
      try { data = await res.json(); } catch { /* non-JSON response */ }
      if (!res.ok) {
        setStep(null);
        setRejected(false);
        setError(data.message || 'Reference number not found.');
        return;
      }
      setRejected(data.status === 'rejected');
      setStep(data.status === 'rejected' ? null : (STEP_OF[data.status] ?? 1));
    } catch {
      setError('Cannot reach the server. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const chip = error || (rejected ? 'Status: Rejected' : step !== null ? `Status: ${STEPS[step].label}` : 'Status: —');

  return (
    <div className={styles.track}>
      <form className={styles.trackForm} onSubmit={track}>
        <div className={styles.trackHead}>
          <span className={styles.trackIcon}><i className="fa-solid fa-magnifying-glass" /></span>
          <h2>Track Your Request</h2>
        </div>
        <div className={styles.trackRow}>
          <label className={styles.trackInput}>
            <i className="fa-regular fa-file-lines" />
            <input
              value={ref}
              onChange={(e) => setRef(e.target.value.toUpperCase())}
              placeholder="Enter your reference number (e.g. OLAP-2026-00001)"
              aria-label="Reference number"
            />
          </label>
          <button type="submit" className={styles.trackBtn} disabled={loading}>
            <i className={loading ? 'fa-solid fa-spinner fa-spin' : 'fa-solid fa-magnifying-glass'} />
            {loading ? 'Checking...' : 'Track Status'}
          </button>
        </div>
      </form>

      <div className={styles.trackSteps}>
        <ol className={styles.steps}>
          {STEPS.map((s, i) => {
            const state = step === null ? '' : i < step ? styles.done : i === step ? styles.cur : '';
            return (
              <li key={s.label} className={state}>
                <b><i className={s.icon} /></b>
                <span>{s.label}</span>
              </li>
            );
          })}
        </ol>
        <p className={`${styles.chip} ${error ? styles.chipErr : ''}`} role="status">{chip}</p>
      </div>
    </div>
  );
}

export default function Hero() {
  return (
    <section id="home" className={styles.hero}>
      <div className={styles.bgBlur} />
      <div className={styles.bgSharp} />
      <div className={styles.wash} />

      {/* blue + gold waves, full width, anchored to the bottom */}
      <svg className={styles.waves} viewBox="0 840 1586 152" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id="olapNavy" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#1F3352" />
            <stop offset="1" stopColor="#0F1B2D" />
          </linearGradient>
          <linearGradient id="olapGold" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#E5D3B3" />
            <stop offset="1" stopColor="#C5A467" />
          </linearGradient>
        </defs>
        {/* left */}
        <path d="M0 862 C 140 890, 300 945, 470 992 L430 992 C 280 965, 120 925, 0 893 Z" fill="url(#olapGold)" opacity="0.6" />
        <path d="M0 893 C 120 925, 280 965, 430 992 L0 992 Z" fill="url(#olapNavy)" />
        <path d="M0 862 C 140 890, 300 945, 470 992" fill="none" stroke="#C5A467" strokeWidth="3" vectorEffect="non-scaling-stroke" />
        <path d="M0 878 C 130 906, 290 958, 450 992" fill="none" stroke="#E5D3B3" strokeWidth="1.2" vectorEffect="non-scaling-stroke" />
        {/* right */}
        <path d="M1586 848 C 1450 862, 1300 925, 1185 992 L1215 992 C 1330 948, 1480 922, 1586 912 Z" fill="url(#olapGold)" opacity="0.6" />
        <path d="M1586 912 C 1480 922, 1330 948, 1215 992 L1586 992 Z" fill="url(#olapNavy)" />
        <path d="M1586 848 C 1450 862, 1300 925, 1185 992" fill="none" stroke="#C5A467" strokeWidth="3" vectorEffect="non-scaling-stroke" />
        <path d="M1586 866 C 1460 878, 1320 935, 1200 992" fill="none" stroke="#E5D3B3" strokeWidth="1.2" vectorEffect="non-scaling-stroke" />
      </svg>

      <div className={styles.stage}>
        <div className={styles.orn}>
          <span /><i className="fa-solid fa-cross" /><span />
        </div>
        <h1 className={styles.title}>
          Welcome to<br />OLAP Online Services
        </h1>
        <p className={styles.sub}>
          Request parish documents, book services,<br />and track your request online.
        </p>
        <span className={styles.rule} />

        <Tracker />

        <h2 className={styles.heading}><span /> Our Services <span /></h2>
        <div className={styles.services}>
          {SERVICES.map((s) => (
            <Link key={s.lines.join(' ')} to={s.to} className={styles.svc}>
              <span className={styles.svcIcon}><i className={s.icon} /></span>
              <span className={styles.svcText}>
                {s.lines.map((l) => <span key={l}>{l}</span>)}
              </span>
              <span className={styles.arrow}><i className="fa-solid fa-arrow-right" /></span>
            </Link>
          ))}
        </div>

        <aside className={styles.assist}>
          <i className={`fa-solid fa-headset ${styles.assistIcon}`} />
          <h3>Need assistance?</h3>
          <p>Contact the Parish Office.</p>
          <span className={styles.assistRule} />
          <Link to="/#contact" className={styles.touch}>
            <i className="fa-regular fa-envelope" /> Get in Touch
          </Link>
        </aside>

        <div className={styles.info}>
          <span className={styles.infoLine} />
          <i className="fa-solid fa-circle-info" />
          <span>You can submit a request without creating an account. Keep your reference number to track its status.</span>
          <span className={styles.infoLine} />
        </div>
      </div>
    </section>
  );
}