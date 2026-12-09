import { SERVICES } from '../../data/services.js';
import ServiceCard from './ServiceCard.jsx';
import styles from './Services.module.css';

export default function Services() {
  return (
    <section id="services" className={styles.section}>
      <svg className={styles.wave} viewBox="0 0 1440 140" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 140V40C160 95 380 128 640 140Z" fill="#16263E" />
        <path d="M0 40C160 95 380 128 640 140" fill="none" stroke="#C5A467" strokeWidth="3" vectorEffect="non-scaling-stroke" />
        <path d="M1440 140V60C1280 80 1100 115 960 140Z" fill="#16263E" />
        <path d="M1440 60C1280 80 1100 115 960 140" fill="none" stroke="#C5A467" strokeWidth="3" vectorEffect="non-scaling-stroke" />
      </svg>

      <div className={styles.content}>
        <div className={styles.head}>
          <span className={styles.eyebrow}>Our Services</span>
          <h2>Certificates &amp; Bookings</h2>
          <p className={styles.subtitle}>
            Request and obtain your parish documents conveniently.
          </p>
        </div>

        <div className={styles.grid}>
          {SERVICES.map((service) => (
            <ServiceCard key={service.id} service={service} />
          ))}
        </div>
      </div>
    </section>
  );
}