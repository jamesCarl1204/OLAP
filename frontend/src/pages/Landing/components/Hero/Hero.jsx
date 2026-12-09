import styles from './Hero.module.css';

export default function Hero() {
  return (
    <section id="home" className={styles.hero}>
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

      <div className={styles.quickLinks}>
        <a href="#services" className={styles.quickLink}>
          <i className="fa-regular fa-calendar-check" />
          <span>Online Request</span>
        </a>
        <a href="/staff" className={styles.quickLink}>
          <i className="fa-solid fa-users-gear" />
          <span>Staff Access</span>
        </a>
        <a href="#contact" className={styles.quickLink}>
          <i className="fa-solid fa-circle-info" />
          <span>Parish Info</span>
        </a>
      </div>
    </section>
  );
}
