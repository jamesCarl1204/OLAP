import churchImg from './image.png';
import styles from './Hero.module.css';

export default function Hero() {
  return (
    <section id="home" className={styles.hero}>
      <div className={styles.bgMedia} aria-hidden="true">
        <img src={churchImg} alt="" />
        <div className={styles.bgWash} />
      </div>

      <div className={styles.glowLeft} aria-hidden="true" />
      <div className={styles.glowRight} aria-hidden="true" />

      <svg className={styles.wave} viewBox="0 0 1440 220" preserveAspectRatio="none" aria-hidden="true">
        <path
          d="M0,152 C360,210 720,96 1120,118 C1280,127 1370,96 1440,62 L1440,220 L0,220 Z"
          fill="rgba(197, 164, 103, 0.28)"
        />
        <path
          d="M0,178 C400,218 820,124 1180,145 C1320,153 1392,126 1440,98 L1440,220 L0,220 Z"
          fill="#16263E"
          opacity="0.92"
        />
        <path
          d="M0,198 C440,224 880,154 1240,174 C1350,180 1405,164 1440,148 L1440,220 L0,220 Z"
          fill="#FAF8F5"
        />
      </svg>

      <div className={`container ${styles.inner}`}>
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
            Welcome to the digital portal of Our Lady of the Airways Parish. Explore parish services,
            submit requests, and inquire about marriage bookings and appointments.
          </p>

          <div className={styles.cta}>
            <a href="#services" className={styles.primary}>
              <span>Explore Services</span> <i className="fa-solid fa-arrow-right" />
            </a>
            <a href="#about" className={styles.secondary}>
              <span>Learn More</span>
            </a>
          </div>
        </div>

        <div className={styles.bar}>
          <a href="#services" className={styles.barItem}>
            <span className={styles.barIcon}><i className="fa-regular fa-calendar-check" /></span>
            <span>Online Request</span>
          </a>
          <a href="#about" className={styles.barItem}>
            <span className={styles.barIcon}><i className="fa-solid fa-users-gear" /></span>
            <span>Staff Access</span>
          </a>
          <a href="#contact" className={styles.barItem}>
            <span className={styles.barIcon}><i className="fa-solid fa-circle-info" /></span>
            <span>Parish Info</span>
          </a>
        </div>
      </div>
    </section>
  );
}
