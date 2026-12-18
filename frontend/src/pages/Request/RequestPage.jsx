import { Link } from 'react-router-dom';
import { CERT_TYPES } from '../../data/certificates.js';
import styles from './RequestPage.module.css';

const OTHER_SERVICES = [
  { id: 'baptism-registration', title: 'Baptism Registration', desc: 'Register a child for an upcoming baptism schedule.', icon: 'fa-solid fa-water', to: '/register/baptism' },
  { id: 'mass-intention', title: 'Mass Intention (Pamisa)', desc: 'Submit an intention and choose your preferred Mass date and time.', icon: 'fa-solid fa-church', to: '/register/mass-intention' },
  { id: 'marriage-inquiry', title: 'Marriage Booking', desc: 'Send an inquiry to the Parish Office about booking a marriage ceremony.', icon: 'fa-solid fa-ring', to: '/marriage-inquiry' },
  { id: 'burial', title: 'Burial Service', desc: 'Submit a request for parish burial services.', icon: 'fa-solid fa-cross', to: '/register/burial' },
  { id: 'mortuary', title: 'Mortuary Service (Pagbuburol)', desc: 'Request use of the parish mortuary service.', icon: 'fa-solid fa-house', to: '/register/mortuary' },
];

function ServiceCard({ service }) {
  return (
    <Link key={service.id} to={service.to} className={styles.item}>
      <span className={styles.icon}><i className={service.icon} /></span>
      <div>
        <h3>{service.title}</h3>
        <p>{service.desc}</p>
      </div>
      <span className={`${styles.state} ${styles.on}`}>Available now</span>
    </Link>
  );
}

export default function RequestPage() {
  return (
    <section className={styles.page}>
      <div className={styles.wrap}>
        <div className={styles.head}>
          <span className="eyebrow">Parish Services</span>
          <h1>Choose a Parish Service</h1>
          <p>Browse the available parish services and select what you need.</p>
        </div>

        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>Certificate Requests</h2>
          <div className={styles.list}>
            {CERT_TYPES.map((c) => {
              const body = (
                <>
                  <span className={styles.icon}><i className={c.icon} /></span>
                  <div>
                    <h3>{c.title}</h3>
                    <p>{c.desc}</p>
                  </div>
                  <span className={`${styles.state} ${c.to ? styles.on : styles.soon}`}>
                    {c.to ? 'Available now' : 'Coming later'}
                  </span>
                </>
              );
              return c.to
                ? <Link key={c.id} to={c.to} className={styles.item}>{body}</Link>
                : <div key={c.id} className={`${styles.item} ${styles.off}`} aria-disabled="true">{body}</div>;
            })}
          </div>
        </section>

        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>Other Parish Services</h2>
          <div className={styles.list}>
            {OTHER_SERVICES.map((service) => <ServiceCard key={service.id} service={service} />)}
          </div>
        </section>
      </div>
    </section>
  );
}
