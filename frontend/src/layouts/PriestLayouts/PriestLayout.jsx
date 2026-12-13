import { useCallback, useEffect, useState } from 'react';
import { NavLink, Outlet, Link, useOutletContext } from 'react-router-dom';
import DialogHost from '../../pages/Staff/components/DialogHost.jsx';
import { titleCase } from '../../pages/Priest/data/priest.js';
// Same sidebar look as the staff portal.
import styles from '../StaffLayout/StaffLayout.module.css';

const NAV = [
  { to: '/priest', label: 'Dashboard', icon: 'fa-solid fa-house', end: true },
  { to: '/priest/approvals', label: 'Approvals', icon: 'fa-solid fa-file-signature', count: true },
  { to: '/priest/requests', label: 'Requests', icon: 'fa-solid fa-inbox' },
  { to: '/priest/reports', label: 'Parish Reports', icon: 'fa-solid fa-chart-column' },
  { to: '/priest/profile', label: 'Profile', icon: 'fa-solid fa-user' },
];

const initials = (name) => String(name || 'Priest')
  .replace(/^(REV\.?|FR\.?)\s*/gi, '').replace(/^(REV\.?|FR\.?)\s*/gi, '')
  .split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();

export default function PriestLayout() {
  const auth = useOutletContext(); // { user } from ProtectedRoute
  const [user, setUser] = useState(auth?.user || null);
  const [pending, setPending] = useState(0);
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  const refreshCount = useCallback(async () => {
    try {
      const res = await fetch('/api/priest/approvals', { credentials: 'include' });
      if (res.ok) setPending((await res.json()).items.length);
    } catch { /* offline: keep the old count */ }
  }, []);
  useEffect(() => {
    refreshCount();
    const t = setInterval(refreshCount, 60000); // new requests show up without a reload
    return () => clearInterval(t);
  }, [refreshCount]);

  const signOut = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' });
    } finally {
      window.location.assign('/login');
    }
  };

  return (
    <div className={styles.shell}>
      <aside className={`${styles.side} ${open ? styles.open : ''}`}>
        <Link to="/priest" className={styles.brand} onClick={close}>
          <span className={styles.logo}><i className="fa-solid fa-church" /></span>
          <span><strong>OLAP</strong><small>Parish Priest</small></span>
        </Link>

        <nav className={styles.nav}>
          {NAV.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.end} onClick={close}
              className={({ isActive }) => `${styles.link} ${isActive ? styles.active : ''}`}>
              <i className={n.icon} /> {n.label}
              {n.count && pending > 0 && <span className={styles.count}>{pending}</span>}
            </NavLink>
          ))}
        </nav>

        <div className={styles.user}>
          <span className={styles.avatar}>{initials(user?.full_name)}</span>
          <div>
            <strong>{user?.full_name ? titleCase(user.full_name) : 'Parish Priest'}</strong>
            <a href="/login" onClick={(e) => { e.preventDefault(); signOut(); }}>
              <i className="fa-solid fa-right-from-bracket" /> Sign out
            </a>
          </div>
        </div>
      </aside>

      {open && <div className={styles.backdrop} onClick={close} />}

      <div className={`${styles.main} app-main`}>
        <header className={styles.top}>
          <button className={styles.burger} onClick={() => setOpen(true)} aria-label="Open menu">
            <i className="fa-solid fa-bars" />
          </button>
          <span className={styles.topTitle}>Our Lady of the Airways Parish</span>
          <span className={styles.site}>
            {new Date().toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' })}
          </span>
        </header>
        <div className={styles.content}>
          <Outlet context={{ user, setUser, pending, refreshCount }} />
        </div>
      </div>
      <DialogHost />
    </div>
  );
}