import Hero from './components/Hero/Hero.jsx';
import Services from './components/Services/Services.jsx';
import Contact from './components/Contact/Contact.jsx';
import styles from './LandingPage.module.css';
import background from '../../assets/background.png';
import serviceBackground from '../../assets/serviceBackground.png';
import Announcements from './components/Announcements/Announcements.jsx';

export default function LandingPage() {
  return (
    <>
      <div className={styles.showcase} style={{ '--parish-background': `url("${background}")` }}>
        <Hero />
      </div>
      <Announcements />
      <div className={styles.services} style={{ '--services-background': `url("${serviceBackground}")` }}>
        <Services />
      </div>
      <Contact />
    </>
  );
}