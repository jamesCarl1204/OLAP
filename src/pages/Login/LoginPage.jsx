import LoginForm from './components/LoginForm/LoginForm.jsx';
import styles from './LoginPage.module.css';

export default function LoginPage() {
  return (
    <section className={styles.page}>
      <div className={styles.wrap}>
        <LoginForm />
      </div>
    </section>
  );
}