import Hero from './components/Hero/Hero.jsx';
import Contact from './components/Contact/Contact.jsx';
import styles from './LandingPage.module.css';
import background from '../../assets/background.png';

export default function LandingPage() {
  return (
    <>
      <div className={styles.showcase} style={{ '--parish-background': `url("${background}")` }}>
        <Hero />
      </div>
      <Contact />
    </>
  );
}