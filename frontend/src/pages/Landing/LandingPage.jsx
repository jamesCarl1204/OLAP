import Hero from './components/Hero/Hero.jsx';
import About from './components/About/About.jsx';
import Services from './components/Services/Services.jsx';
import Contact from './components/Contact/Contact.jsx';
import styles from './LandingPage.module.css';
import background from '../../assets/background.png';

export default function LandingPage() {
  return (
    <>
      <main
        className={styles.showcase}
        style={{ '--parish-background': `url("${background}")` }}
      >
        <Hero />
        <Services />
      </main>
      <About />
      <Contact />
    </>
  );
}
