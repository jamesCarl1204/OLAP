import { useState } from 'react';
import { useApi } from '../Staff/data/useApi.js';
import { fmtDateTime } from '../Staff/data/mock.js';
import { call, nice } from './data/admin.js';
import styles from '../Staff/styles/Staff.module.css';

const TONE = { queued: 'warn', sent: 'ok', failed: 'bad' };

export default function EmailsPage() {
  const [filters, setFilters] = useState({ q: '', status: '' });
  const qs = new URLSearchParams(Object.entries(filters).filter(([, value]) => value)).toString();
  const { data, error, loading, reload } = useApi(`/api/admin/emails${qs ? `?${qs}` : ''}`);

  const resend = async (id) => {
    const result = await call('POST', `/api/admin/emails/${id}/resend`, null, 'Email resend failed');
    if (result.ok) reload();
  };

  const counts = data?.counts || {};

  return (
    <>
      <div className={styles.pageHead}>
        <div>
          <span className="eyebrow">Administration</span>
          <h1>Email Outbox</h1>
          <p>View email delivery status and resend failed messages.</p>
        </div>
      </div>

      <div className={styles.stats}>
        {[
          ['Queued', counts.queued ?? 0],
          ['Sent', counts.sent ?? 0],
          ['Failed', counts.failed ?? 0],
        ].map(([label, value]) => (
          <div className={styles.stat} key={label}>
            <div><b>{value}</b><span>{label}</span></div>
          </div>
        ))}
      </div>

      <div className={styles.toolbar}>
        <div className={styles.search}>
          <i className="fa-solid fa-magnifying-glass" />
          <input
            className={styles.input}
            placeholder="Search recipient, subject, or reference"
            value={filters.q}
            onChange={(e) => setFilters({ ...filters, q: e.target.value })}
          />
        </div>
        <select
          className={styles.select}
          value={filters.status}
          onChange={(e) => setFilters({ ...filters, status: e.target.value })}
        >
          <option value="">All statuses</option>
          <option value="queued">Queued</option>
          <option value="sent">Sent</option>
          <option value="failed">Failed</option>
        </select>
      </div>

      {error && <p className={styles.note}>{error}</p>}

      <div className={styles.tableWrap}>
        {loading && !data ? <p className={styles.empty}>Loading...</p> : !data?.emails?.length ? (
          <p className={styles.empty}>No emails found.</p>
        ) : (
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Reference</th><th>Recipient</th><th>Template</th><th>Subject</th>
                <th>Status</th><th>Attempts</th><th>Queued</th><th>Sent</th><th />
              </tr>
            </thead>
            <tbody>
              {data.emails.map((email) => (
                <tr key={email.id}>
                  <td>{email.reference_no || '—'}</td>
                  <td>{email.to_email}</td>
                  <td>{nice(email.template_key)}</td>
                  <td style={{ whiteSpace: 'normal', minWidth: '12rem' }}>{email.subject || '—'}</td>
                  <td>
                    <span className={styles.status} data-tone={TONE[email.status]}>{nice(email.status)}</span>
                    {email.last_error && <small className={styles.muted} style={{ display: 'block' }}>{email.last_error}</small>}
                  </td>
                  <td>{email.attempts}</td>
                  <td className={styles.muted}>{fmtDateTime(email.queued_at)}</td>
                  <td className={styles.muted}>{fmtDateTime(email.sent_at)}</td>
                  <td>
                    {email.status === 'failed' && (
                      <button type="button" className={`${styles.btnGhost} ${styles.btnSm}`} onClick={() => resend(email.id)}>
                        <i className="fa-solid fa-rotate-right" /> Resend
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
