import churchImg from '../Hero/image.png';
import { SERVICES } from '../../data/services.js';
import ServiceCard from './ServiceCard.jsx';
import styles from './Services.module.css';

export default function Services() {
  return (
    <section id="services" className={styles.section}>
      <div className={styles.bgMedia} aria-hidden="true">
        <img src={churchImg} alt="" />
        <div className={styles.bgWash} />
      </div>
      <div className={styles.bgOrb} aria-hidden="true" />

      <div className="container" style={{ position: 'relative', zIndex: 1 }}>
        <div className={styles.head}>
          <div>
            <span className={styles.eyebrow}>Our Services</span>
            <h2>Certificates &amp; Bookings</h2>
            <p className={styles.subtitle}>Request and obtain your parish documents conveniently.</p>
          </div>
          <div className={styles.notice}>
            <i className="fa-solid fa-circle-info" />
            <p><b>Parish Notice:</b> Requests and bookings are verified by parish staff. Reference numbers and updates are sent to your email.</p>
          </div>
        </div>

        <div className={styles.grid}>
          {SERVICES.map((s) => (
            <ServiceCard key={s.id} service={s} />
          ))}
        </div>
      </div>
    </section>
  );
}
