import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { SERVICES } from '../../../pages/Landing/data/services.js';
import styles from './Header.module.css';

export default function Header() {
  const [open, setOpen] = useState(false);
  const { pathname, hash } = useLocation();
  const close = () => setOpen(false);

  const isHome = pathname === '/' && (!hash || hash === '#home');
  const isContact = pathname === '/' && hash === '#contact';

  return (
    <header className={`${styles.header} ${pathname === '/' ? styles.overlay : ''}`}>
      <div className={styles.bar}>
        <Link to="/#home" className={styles.brand}>
          <span className={styles.logo}><span><i className="fa-solid fa-church" /></span></span>
          <span className={styles.brandText}>
            <strong>OLAP</strong>
            <small>Our Lady of the Airways Parish</small>
          </span>
        </Link>

        <nav className={styles.nav}>
          <Link to="/#home" className={isHome ? styles.active : ''}>
            <i className="fa-solid fa-house" /> Home
          </Link>
          <div className={styles.dropdown}>
            <button type="button" className={styles.dropBtn}>
              Services <i className="fa-solid fa-chevron-down" />
            </button>
            <div className={styles.menu}>
              <div className={styles.menuTitle}>Parish Services</div>
              {SERVICES.map((s) => (
                <Link key={s.id} to={s.to}>
                  <i className={s.icon} /> {s.navLabel}
                </Link>
              ))}
            </div>
          </div>
          <Link to="/#contact" className={isContact ? styles.active : ''}>Contact</Link>
        </nav>

        <div className={styles.actions}>
          <Link to="/request" className={styles.portalBtn}>
            <i className="fa-regular fa-calendar-check" /> Book Now
          </Link>
        </div>

        <button type="button" className={styles.burger} onClick={() => setOpen(!open)} aria-label="Menu">
          <i className={`fa-solid ${open ? 'fa-xmark' : 'fa-bars'}`} />
        </button>
      </div>

      {open && (
        <div className={styles.mobile}>
          <Link to="/#home" onClick={close}>Home</Link>
          <Link to="/request" onClick={close}>Services</Link>
          <Link to="/#contact" onClick={close}>Contact</Link>
          <Link to="/request" onClick={close} className={styles.mobilePortal}>
            <i className="fa-regular fa-calendar-check" /> Book Now
          </Link>
        </div>
      )}
    </header>
  );
}