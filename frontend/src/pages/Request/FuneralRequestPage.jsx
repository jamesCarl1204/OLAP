import FuneralRequest from './components/FuneralRequest/FuneralRequest.jsx';
import styles from './RequestPage.module.css';

export default function FuneralRequestPage({ service }) {
  return (
    <section className={styles.page}>
      <div className={styles.wrap}>
        <FuneralRequest service={service} />
      </div>
    </section>
  );
}