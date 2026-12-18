import { PRIVACY_NOTICE } from '../../../data/certificates.js';
import styles from './BaptismalRequest/BaptismalRequest.module.css';

export default function PrivacyConsent({ checked, onChange, additionalText = '' }) {
  const notice = PRIVACY_NOTICE?.trim();

  return (
    <label className={styles.consent}>
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span>
        {notice || 'I agree that the parish may use these details to process this request.'}
        {additionalText ? ` ${additionalText}` : ''}
      </span>
    </label>
  );
}
