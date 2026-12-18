import { useState } from 'react';
import { PRIVACY_NOTICE } from '../../../data/certificates.js';
import styles from './BaptismalRequest/BaptismalRequest.module.css';

export default function PrivacyConsent({
  checked,
  onChange,
  additionalText = '',
  children,
}) {
  const [open, setOpen] = useState(false);
  const notice = PRIVACY_NOTICE?.trim();

  return (
    <div>
      <label className={styles.consent}>
        <input
          type="checkbox"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
        />
        <span>
          {children || notice || 'I agree that the parish may use these details to process this request.'}
          {additionalText ? ` ${additionalText}` : ''}
          {notice && (
            <>
              {' '}
              <button
                type="button"
                style={{ textDecoration: 'underline' }}
                onClick={() => setOpen(!open)}
              >
                {open ? 'Hide' : 'Read'} privacy notice
              </button>
            </>
          )}
        </span>
      </label>

      {open && notice && (
        <p className={styles.note} style={{ whiteSpace: 'pre-wrap', marginTop: '0.5rem' }}>
          {notice}
        </p>
      )}
    </div>
  );
}
