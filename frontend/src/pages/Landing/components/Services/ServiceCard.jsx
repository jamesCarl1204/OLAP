import { Link } from 'react-router-dom';
import styles from './ServiceCard.module.css';

export default function ServiceCard({ service }) {
  const { id, title, desc, icon, to } = service;

  const content = (
    <>
      <div className={styles.iconBox}>
        <i className={icon} />
      </div>
      <div className={styles.body}>
        <h3>{title}</h3>
        <p>{desc}</p>
      </div>
      <span className={styles.arrow} aria-hidden="true">
        <i className="fa-solid fa-arrow-right" />
      </span>
    </>
  );

  return to ? (
    <Link id={`service-${id}`} to={to} className={styles.card}>
      {content}
    </Link>
  ) : (
    <button id={`service-${id}`} type="button" className={styles.card}>
      {content}
    </button>
  );
}
