import styles from './RequestPage.module.css';

const requirements = [
  'Please consult the Parish Office for the complete and updated marriage requirements.',
  'All submitted documents are subject to assessment and verification by parish staff.',
  'Wedding arrangements and schedules will be discussed personally at the Parish Office.',
];

export default function MarriageInquiryPage() {
  return (
    <section className={styles.page}>
      <div className={styles.wrap}>
        <div className={styles.head}>
          <span className="eyebrow">Parish Information</span>
          <h1>Marriage Inquiry</h1>
          <p>For marriage inquiries, requirements assessment, and wedding arrangements, please visit the Parish Office personally.</p>
        </div>
        <div className={styles.list}>
          <article className={styles.item} style={{ display: 'block' }}>
            <h2>Requirements and Important Reminders</h2>
            <ul>{requirements.map((item) => <li key={item}>{item}</li>)}</ul>
            <p style={{ marginTop: '1rem' }}>Online marriage booking is not available. No online booking form or reference number will be generated.</p>
          </article>
          <article className={styles.item} style={{ display: 'block' }}>
            <h2>Visit the Parish Office</h2>
            <p><strong>Address:</strong> Chapel Rd. cor. Aquino Ave., NAIA, Pasay City, Metro Manila</p>
            <p><strong>Office Hours:</strong> Tuesday – Sunday, 8:00 AM – 5:00 PM</p>
            <p><strong>Telephone:</strong> (02) 8851-4371</p>
            <p><strong>Mobile:</strong> 0956-3647788 / 0919-4639797</p>
            <p><strong>Walk-in Inquiries:</strong> Allowed</p>
          </article>
        </div>
      </div>
    </section>
  );
}
