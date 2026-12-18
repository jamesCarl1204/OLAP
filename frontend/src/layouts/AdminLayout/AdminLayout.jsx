import { useCallback, useEffect, useState } from 'react';
import { NavLink, Outlet, Link, useOutletContext } from 'react-router-dom';
import DialogHost from '../../pages/Staff/components/DialogHost.jsx';
import styles from '../StaffLayout/StaffLayout.module.css';

const NAV = [
  { to: '/admin', label: 'Dashboard', icon: 'fa-solid fa-house', end: true },
  { to: '/admin/users', label: 'User Management', icon: 'fa-solid fa-users', badge: 'pendingAccounts' },
  { to: '/admin/roles', label: 'Roles & Permissions', icon: 'fa-solid fa-user-shield' },
  { to: '/admin/settings', label: 'System Settings', icon: 'fa-solid fa-gear' },
  { to: '/admin/logs', label: 'Activity Logs', icon: 'fa-solid fa-clock-rotate-left' },
  { to: '/admin/reports', label: 'Reports', icon: 'fa-solid fa-chart-column' },
  { to: '/admin/emails', label: 'Email Outbox', icon: 'fa-solid fa-envelope', badge: 'failedEmails' },
];

const initials = (name) => String(name || 'Admin').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();

export default function AdminLayout() {
  const auth = useOutletContext();
  const [counts, setCounts] = useState({});
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  const refreshCount = useCallback(async () => {
    try {
      // x-background: hindi nito pinapahaba ang session timeout
      const res = await fetch('/api/admin/dashboard', { credentials: 'include', headers: { 'x-background': '1' } });
      if (res.ok) setCounts((await res.json()).stats);
    } catch { /* offline */ }
  }, []);
  useEffect(() => {
    refreshCount();
    const t = setInterval(refreshCount, 60000);
    return () => clearInterval(t);
  }, [refreshCount]);

  const signOut = async () => {
    try { await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' }); }
    finally { window.location.assign('/login'); }
  };

  return (
    <div className={styles.shell}>
      <aside className={`${styles.side} ${open ? styles.open : ''}`}>
        <Link to="/admin" className={styles.brand} onClick={close}>
          <span className={styles.logo}><i className="fa-solid fa-church" /></span>
          <span><strong>OLAP</strong><small>Admin Panel</small></span>
        </Link>

        <nav className={styles.nav}>
          {NAV.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.end} onClick={close}
              className={({ isActive }) => `${styles.link} ${isActive ? styles.active : ''}`}>
              <i className={n.icon} /> {n.label}
              {n.badge && counts[n.badge] > 0 && <span className={styles.count}>{counts[n.badge]}</span>}
            </NavLink>
          ))}
        </nav>

        <div className={styles.user}>
          <span className={styles.avatar}>{initials(auth?.user?.full_name)}</span>
          <div>
            <strong>{auth?.user?.full_name || 'Administrator'}</strong>
            <a href="/login" onClick={(e) => { e.preventDefault(); signOut(); }}>
              <i className="fa-solid fa-right-from-bracket" /> Sign out
            </a>
          </div>
        </div>
      </aside>

      {open && <div className={styles.backdrop} onClick={close} />}

      {/* app-main: kailangan para sa print styles (global.css) */}
      <div className={`${styles.main} app-main`}>
        <header className={styles.top}>
          <button className={styles.burger} onClick={() => setOpen(true)} aria-label="Open menu"><i className="fa-solid fa-bars" /></button>
          <span className={styles.topTitle}>Our Lady of the Airways Parish</span>
          <span className={styles.site}>{new Date().toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' })}</span>
        </header>
        <div className={styles.content}>
          <Outlet context={{ user: auth?.user, refreshCount }} />
        </div>
      </div>
      <DialogHost />
    </div>
  );
}