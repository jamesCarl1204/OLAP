import { useState } from 'react';
import { Link } from 'react-router-dom';
import { FUNERAL_SERVICES, SACRAMENTS, MORTUARY_RATE, MORTUARY_MAX_NIGHTS, GCASH } from '../../../../data/certificates.js';
import base from '../BaptismalRequest/BaptismalRequest.module.css';

const STEPS = ['Form', 'Payment', 'Done'];
const TODAY = new Date().toISOString().slice(0, 10);
const EMPTY = {
  deceasedName: '', age: '', sex: '', religion: '', familyOf: '', deathDate: '', deathTime: '', cause: '',
  burialDate: '', burialTime: '', burialPlace: '', sacraments: {},
  wakeDate: '', nights: '1',
  contactName: '', relation: '', contactAge: '', address: '', phone: '', email: '', consent: false,
};
const PAY_EMPTY = { method: '', gcashNumber: '', gcashName: '', gcashRef: '', proof: null };
const peso = (n) => `₱${n.toLocaleString('en-PH', { minimumFractionDigits: 2 })}`;
const phoneOk = (v) => /^(09|\+639)\d{9}$/.test(v.replace(/[\s-]/g, ''));

function Field({ label, hint, ...props }) {
  return (
    <label className={base.field}>
      <span>{label}</span>
      <input {...props} />
      {hint && <small>{hint}</small>}
    </label>
  );
}

// service: 'burial' | 'mortuary'
export default function FuneralRequest({ service }) {
  const cfg = FUNERAL_SERVICES[service];
  const burial = service === 'burial';
  const [step, setStep] = useState(1);
  const [form, setForm] = useState(EMPTY);
  const [pay, setPay] = useState(PAY_EMPTY);
  const [error, setError] = useState('');
  const [done, setDone] = useState(null); // { reference_no, token }
  const [submitting, setSubmitting] = useState(false);

  const fee = burial ? null : (Number(form.nights) || 0) * MORTUARY_RATE;
  const go = (n) => { setError(''); setStep(n); window.scrollTo(0, 0); };
  const setText = (e) => setForm({ ...form, [e.target.name]: e.target.value });
  const setUpper = (e) => setForm({ ...form, [e.target.name]: e.target.value.toUpperCase() });
  const setSac = (k) => (e) => setForm({ ...form, sacraments: { ...form.sacraments, [k]: e.target.checked } });
  const setPayField = (e) => setPay({ ...pay, [e.target.name]: e.target.value });

  const submitForm = (e) => {
    e.preventDefault();
    if (form.deathDate > TODAY) return setError('Date of death cannot be in the future.');
    if (burial) {
      if (!form.sex) return setError('Select the sex of the deceased.');
      if (form.burialDate < form.deathDate) return setError('Date of burial cannot be earlier than the date of death.');
    } else {
      const n = Number(form.nights);
      if (!Number.isInteger(n) || n < 1 || n > MORTUARY_MAX_NIGHTS) return setError(`Number of nights must be 1 to ${MORTUARY_MAX_NIGHTS}.`);
      if (form.wakeDate < form.deathDate) return setError('Petsa ng pagbuburol cannot be earlier than the date of death.');
      if (form.burialDate < form.wakeDate) return setError('Petsa ng paglilibing cannot be earlier than the pagbuburol.');
    }
    if (!phoneOk(form.phone)) return setError('Enter a valid mobile number, e.g. 0917 123 4567.');
    if (!form.consent) return setError('Please agree to the data privacy notice to continue.');
    go(2);
  };

  const onProof = (e) => {
    const file = e.target.files[0];
    if (!file) return setPay({ ...pay, proof: null });
    if (!/^(image\/(jpeg|png)|application\/pdf)$/.test(file.type)) { e.target.value = ''; return setError('Proof of payment must be a JPG, PNG, or PDF file.'); }
    if (file.size > 5 * 1024 * 1024) { e.target.value = ''; return setError('File is too large. Maximum size is 5 MB.'); }
    setError('');
    setPay({ ...pay, proof: file });
  };

  const submitRequest = async (e) => {
    e.preventDefault();
    if (submitting) return;
    if (!pay.method) return setError('Select a payment method.');
    if (pay.method === 'gcash' && pay.proof && !phoneOk(pay.gcashNumber)) return setError("Enter the sender's GCash number.");

    setError('');
    setSubmitting(true);
    try {
      const fd = new FormData();
      const { sacraments, consent, ...rest } = form;
      Object.entries(rest).forEach(([k, v]) => fd.append(k, v));
      fd.append('sacraments', JSON.stringify(sacraments));
      fd.append('consent', String(consent));
      fd.append('method', pay.method);
      if (pay.method === 'gcash') {
        fd.append('gcashRef', pay.gcashRef);
        if (pay.proof) {
          fd.append('gcashNumber', pay.gcashNumber);
          fd.append('gcashName', pay.gcashName);
          fd.append('proof', pay.proof);
        }
      }
      const res = await fetch(`/api/requests/funeral/${service}`, { method: 'POST', body: fd });
      let data = {};
      try { data = await res.json(); } catch { /* non-JSON response */ }
      if (!res.ok) return setError(data.message || 'Could not submit your request. Please try again.');
      setDone(data);
      go(3);
    } catch {
      setError('Cannot reach the server. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className={base.card}>
      <div className={base.head}>
        <span className="eyebrow">Parish Services</span>
        <h1>{cfg.title}</h1>
      </div>

      <ol className={base.steps} style={{ gridTemplateColumns: 'repeat(3, 1fr)' }} aria-label="Progress">
        {STEPS.map((s, i) => (
          <li key={s} className={`${i + 1 === step ? base.cur : ''} ${i + 1 < step ? base.done : ''}`} aria-current={i + 1 === step ? 'step' : undefined}>
            <b>{i + 1 < step ? <i className="fa-solid fa-check" /> : i + 1}</b><span>{s}</span>
          </li>
        ))}
      </ol>

      {error && <p className={base.error} role="alert">{error}</p>}

      {/* 1. FORM */}
      {step === 1 && burial && (
        <form className={base.stack} onSubmit={submitForm}>
          <p className={base.note}>This follows the OLAP Burial Form. Names are converted to uppercase automatically.</p>
          <fieldset>
            <legend>Deceased Information</legend>
            <Field label="Name" name="deceasedName" value={form.deceasedName} onChange={setUpper} required autoComplete="off" />
            <div className={base.row2}>
              <Field label="Age" name="age" value={form.age} onChange={setText} inputMode="numeric" required />
              <div className={base.field}>
                <span>Sex</span>
                <div className={base.radios}>
                  {['MALE', 'FEMALE'].map((s) => (
                    <label key={s}><input type="radio" name="sex" value={s} checked={form.sex === s} onChange={setText} /> {s === 'MALE' ? 'Male' : 'Female'}</label>
                  ))}
                </div>
              </div>
            </div>
            <Field label="Husband/Wife / Parents" name="familyOf" value={form.familyOf} onChange={setUpper} required />
            <div className={base.row2}>
              <Field label="Date of Death" type="date" name="deathDate" value={form.deathDate} onChange={setText} max={TODAY} required />
              <Field label="Time of Death" type="time" name="deathTime" value={form.deathTime} onChange={setText} />
            </div>
            <Field label="Cause of Death" name="cause" value={form.cause} onChange={setUpper} required />
          </fieldset>

          <fieldset>
            <legend>Burial Details</legend>
            <div className={base.row2}>
              <Field label="Date of Burial" type="date" name="burialDate" value={form.burialDate} onChange={setText} min={TODAY} required />
              <Field label="Time of Burial" type="time" name="burialTime" value={form.burialTime} onChange={setText} required />
            </div>
            <Field label="Place of Burial" name="burialPlace" value={form.burialPlace} onChange={setUpper} required />
            <p className={base.note}>The Parish Office will confirm the final schedule and assign an available priest.</p>
          </fieldset>

          <fieldset>
            <legend>Sacraments received</legend>
            <div className={base.radios}>
              {SACRAMENTS.map((s) => (
                <label key={s.key}><input type="checkbox" checked={!!form.sacraments[s.key]} onChange={setSac(s.key)} /> {s.label}</label>
              ))}
            </div>
          </fieldset>

          <fieldset>
            <legend>Account / Contact Details</legend>
            <Field label="Person Responsible for Account" name="contactName" value={form.contactName} onChange={setUpper} required />
            <Field label="Address" name="address" value={form.address} onChange={setUpper} required />
            <Field label="Contact Number" type="tel" name="phone" value={form.phone} onChange={setText} placeholder="09XX XXX XXXX" required hint="Email updates are sent to this address." />
            <Field label="Email address" type="email" name="email" value={form.email} onChange={setText} required hint="Email updates are sent here." />
          </fieldset>

          <label className={base.consent}>
            <input type="checkbox" checked={form.consent} onChange={(e) => setForm({ ...form, consent: e.target.checked })} />
            <span>I agree that the parish may use these details to process this request.</span>
          </label>
          <div className={base.actions}>
            <Link to="/" className={base.back}>Cancel</Link>
            <button type="submit" className={base.primary}>Continue</button>
          </div>
        </form>
      )}

      {step === 1 && !burial && (
        <form className={base.stack} onSubmit={submitForm}>
          <p className={base.note}>This follows the OLAP Kasunduan sa Pagbuburol. Walang Death Certificate na kailangan sa serbisyong ito.</p>
          <fieldset>
            <legend>Namatay</legend>
            <Field label="Pangalan ng namatay" name="deceasedName" value={form.deceasedName} onChange={setUpper} required autoComplete="off" />
            <div className={base.row2}>
              <Field label="Gulang" name="age" value={form.age} onChange={setText} inputMode="numeric" required />
              <Field label="Relihiyon" name="religion" value={form.religion} onChange={setUpper} required />
            </div>
            <Field label="Anak / Asawa ni" name="familyOf" value={form.familyOf} onChange={setUpper} required />
            <Field label="Sanhi ng kamatayan" name="cause" value={form.cause} onChange={setUpper} required />
            <Field label="Petsa ng kamatayan" type="date" name="deathDate" value={form.deathDate} onChange={setText} max={TODAY} required />
          </fieldset>

          <fieldset>
            <legend>Pagbuburol at Paglilibing</legend>
            <div className={base.row2}>
              <Field label="Petsa ng pagbuburol" type="date" name="wakeDate" value={form.wakeDate} onChange={setText} required />
              <Field label="Ilang gabi" type="number" name="nights" min="1" max={MORTUARY_MAX_NIGHTS} value={form.nights} onChange={setText} required />
            </div>
            <Field label="Petsa ng paglilibing" type="date" name="burialDate" value={form.burialDate} onChange={setText} min={TODAY} required />
            <div className={base.summary} style={{ gridTemplateColumns: '1fr 1fr' }}>
              <div><small>Bayad bawat gabi</small><strong>{peso(MORTUARY_RATE)}</strong></div>
              <div><small>Kabuuang halaga</small><strong>{peso(fee)}</strong></div>
            </div>
          </fieldset>

          <fieldset>
            <legend>Contact Details</legend>
            <Field label="Kinatawan ng pamilya" name="contactName" value={form.contactName} onChange={setUpper} required />
            <div className={base.row2}>
              <Field label="Relasyon sa namatay" name="relation" value={form.relation} onChange={setUpper} required />
              <Field label="Gulang ng kinatawan" name="contactAge" value={form.contactAge} onChange={setText} inputMode="numeric" required />
            </div>
            <Field label="Contact number" type="tel" name="phone" value={form.phone} onChange={setText} placeholder="09XX XXX XXXX" required hint="Email updates are sent to this address." />
            <Field label="Email address" type="email" name="email" value={form.email} onChange={setText} required hint="Email updates are sent here." />
            <Field label="Address" name="address" value={form.address} onChange={setUpper} required />
          </fieldset>

          <label className={base.consent}>
            <input type="checkbox" checked={form.consent} onChange={(e) => setForm({ ...form, consent: e.target.checked })} />
            <span>I agree that the parish may use these details to process this request and I accept the terms of the Kasunduan (printed copy to be signed at the Parish Office).</span>
          </label>
          <div className={base.actions}>
            <Link to="/" className={base.back}>Cancel</Link>
            <button type="submit" className={base.primary}>Continue</button>
          </div>
        </form>
      )}

      {/* 2. PAYMENT */}
      {step === 2 && (
        <form className={base.stack} onSubmit={submitRequest}>
          <div className={base.summary}>
            <div><small>Service</small><strong>{cfg.title}</strong></div>
            <div><small>For</small><strong>{form.deceasedName}</strong></div>
            <div><small>Amount</small><strong>{burial ? 'Set by the parish' : peso(fee)}</strong></div>
          </div>
          <p className={base.lead}>How will you pay? Payment is verified or recorded by the Parish Office staff.</p>

          <label className={`${base.option} ${pay.method === 'pickup' ? base.picked : ''}`}>
            <input type="radio" name="method" value="pickup" checked={pay.method === 'pickup'} onChange={setPayField} />
            <span className={base.optIcon}><i className="fa-solid fa-hand-holding-dollar" /></span>
            <span className={base.optText}><strong>Cash on Hand</strong><small>Pay directly at the Parish Office. Staff will record your payment.</small></span>
          </label>
          <label className={`${base.option} ${pay.method === 'gcash' ? base.picked : ''}`}>
            <input type="radio" name="method" value="gcash" checked={pay.method === 'gcash'} onChange={setPayField} />
            <span className={base.optIcon}><i className="fa-solid fa-mobile-screen" /></span>
            <span className={base.optText}><strong>GCash</strong><small>Send the payment, then upload your proof of payment.</small></span>
          </label>

          {pay.method === 'gcash' && (
            <fieldset>
              <legend>GCash payment</legend>
              <div className={base.gcash}>
                <div><small>Send to</small><strong>{GCASH.number}</strong></div>
                <div><small>Account name</small><strong>{GCASH.name}</strong></div>
              </div>
              <Field label="GCash reference number (optional)" name="gcashRef" value={pay.gcashRef} onChange={setPayField} />
              <Field label="Proof of payment (optional now)" type="file" accept=".jpg,.jpeg,.png,.pdf" onChange={onProof}
                hint="JPG, PNG, or PDF. Max 5 MB. You can also upload it later using the link on the next page." />
              {pay.proof && (
                <>
                  <Field label="Sender's GCash number" type="tel" name="gcashNumber" value={pay.gcashNumber} onChange={setPayField} placeholder="09XX XXX XXXX" required />
                  <Field label="Sender's account name" name="gcashName" value={pay.gcashName} onChange={(e) => setPay({ ...pay, gcashName: e.target.value.toUpperCase() })} required />
                </>
              )}
            </fieldset>
          )}

          <div className={base.actions}>
            <button type="button" className={base.back} onClick={() => go(1)} disabled={submitting}>Back</button>
            <button type="submit" className={base.primary} disabled={submitting}>{submitting ? 'Submitting...' : 'Submit request'}</button>
          </div>
        </form>
      )}

      {/* 3. DONE */}
      {step === 3 && done && (
        <div className={base.success}>
          <span className={base.check}><i className="fa-solid fa-check" /></span>
          <h2>Request submitted</h2>
          <p>
            Your {cfg.title} request was submitted. We sent an update to <b>{form.email}</b>.
            Status: <b>For Physical Submission</b>.
          </p>
          <div className={base.ref}><small>Request reference number</small><strong>{done.reference_no}</strong></div>
          <a className={base.primary} href={`/api/requests/funeral/${done.reference_no}/form.pdf?t=${done.token}`} target="_blank" rel="noreferrer">
            <i className="fa-solid fa-file-pdf" />&nbsp; Download printable {cfg.formName} (PDF)
          </a>
          <p className={base.remind} style={{ background: '#fef3c7', padding: '0.75rem 1rem', borderRadius: '0.6rem', textAlign: 'left' }}>
            <b>Next steps:</b> Print the form and submit it personally to the Parish Office.
            {burial && ' Bring the ORIGINAL Death Certificate for verification only. It will be returned to you; the parish keeps a photocopy.'}
          </p>
          {pay.method === 'gcash' && (
            <Link to={`/funeral/payment?ref=${done.reference_no}&t=${done.token}`} className={base.back}>Upload / replace GCash proof of payment</Link>
          )}
          <p className={base.note}>Keep your reference number for follow-ups.</p>
          <Link to="/" className={base.primary}>Back to home</Link>
        </div>
      )}
    </div>
  );
}