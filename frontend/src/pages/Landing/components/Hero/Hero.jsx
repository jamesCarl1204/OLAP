import { Link } from 'react-router-dom';
import styles from './Hero.module.css';
import bg from '../../../../assets/background.png';

export default function Hero() {
  return (
    <section id="home" className={styles.hero}>
      <svg className={styles.wave} viewBox="0 0 1440 140" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 140V40C160 95 380 128 640 140Z" fill="#16263E" />
        <path d="M0 40C160 95 380 128 640 140" fill="none" stroke="#C5A467" strokeWidth="3" vectorEffect="non-scaling-stroke" />
        <path d="M1440 140V60C1280 80 1100 115 960 140Z" fill="#16263E" />
        <path d="M1440 60C1280 80 1100 115 960 140" fill="none" stroke="#C5A467" strokeWidth="3" vectorEffect="non-scaling-stroke" />
      </svg>

      <div className={styles.content}>
        <div className={styles.badge}>
          <i className="fa-solid fa-cross" />
          <span>Our Lady of the Airways Parish</span>
        </div>

        <h1 className={styles.title}>
          Parish Records,<br />
          Marriage Bookings &amp;<br />
          <span className={styles.gold}>Certificate Requests</span>
        </h1>

        <p className={styles.desc}>
          Welcome to the digital portal of Our Lady of the Airways Parish.
          Explore parish services, submit requests, and inquire about
          marriage bookings and appointments.
        </p>

        <div className={styles.cta}>
          <a href="#services" className={styles.primary}>
            Explore Services <i className="fa-solid fa-arrow-right" />
          </a>
          <a href="#about" className={styles.secondary}>Learn More</a>
        </div>
      </div>
<img className={styles.mobileArt} src={bg} alt="" />
      <div className={styles.quickLinks}>
        <a href="#services" className={styles.quickLink}>
          <i className="fa-solid fa-calendar-check" />
          <span>Online Request</span>
        </a>
        <Link to="/staff" className={styles.quickLink}>
          <i className="fa-solid fa-users" />
          <span>Staff Access</span>
        </Link>
        <a href="#contact" className={styles.quickLink}>
          <i className="fa-solid fa-circle-info" />
          <span>Parish Info</span>
        </a>
      </div>
    </section>
  );
}