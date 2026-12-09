import LoginForm from './components/LoginForm/LoginForm.jsx';
import styles from './LoginPage.module.css';
import loginBg from '../../assets/loginBackground.png';

export default function LoginPage() {
  return (
    <section className={styles.page} style={{ '--login-bg': `url("${loginBg}")` }}>
      <svg className={styles.wave} viewBox="0 0 1440 140" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 140V40C160 95 380 128 640 140Z" fill="#16263E" />
        <path d="M0 40C160 95 380 128 640 140" fill="none" stroke="#C5A467" strokeWidth="3" vectorEffect="non-scaling-stroke" />
        <path d="M1440 140V60C1280 80 1100 115 960 140Z" fill="#16263E" />
        <path d="M1440 60C1280 80 1100 115 960 140" fill="none" stroke="#C5A467" strokeWidth="3" vectorEffect="non-scaling-stroke" />
      </svg>

      <div className={styles.wrap}>
        <LoginForm />
      </div>
    </section>
  );
}