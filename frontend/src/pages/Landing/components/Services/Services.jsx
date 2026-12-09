import { SERVICES } from '../../data/services.js';
import ServiceCard from './ServiceCard.jsx';
import styles from './Services.module.css';

export default function Services() {
  return (
    <section id="services" className={styles.section}>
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
