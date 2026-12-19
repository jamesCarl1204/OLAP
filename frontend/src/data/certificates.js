// TODO: confirm all fees / payment rules with the parish. Values below are samples from the draft.
export const CERT_TYPES = [
  { id: 'baptismal', title: 'Baptismal Certificate', desc: 'Request a copy of a baptismal certificate.', icon: 'fa-solid fa-water-ladder', to: '/request/baptismal' },
  { id: 'confirmation', title: 'Confirmation Certificate', desc: 'Request a copy of a confirmation certificate.', icon: 'fa-solid fa-dove', to: '/request/confirmation' },
  { id: 'no-record-baptism', title: 'No Record of Baptism', desc: 'For individuals whose baptismal records cannot be found in the parish records.', icon: 'fa-solid fa-file-circle-xmark', to: '/request/no-record/baptism' },
  { id: 'no-record-confirmation', title: 'No Record of Confirmation', desc: 'For individuals whose confirmation records cannot be found in the parish records.', icon: 'fa-solid fa-file-circle-xmark', to: '/request/no-record/confirmation' },
];

export const FORMATS = [
  { id: 'hardcopy', title: 'Hardcopy – For Pickup', icon: 'fa-solid fa-stamp', fee: 100, payments: ['pickup', 'gcash'],
    desc: 'Receive a physical copy with the dry seal at the parish office.' },
  { id: 'digital', title: 'Digital Copy – E-Certificate', icon: 'fa-solid fa-envelope-open-text', fee: 100, payments: ['gcash'],
    desc: 'Receive an electronic certificate (with QR code) at your registered email.' },
];

export const PAYMENTS = {
  pickup: { title: 'Pay upon pickup', tag: 'Hardcopy only', icon: 'fa-solid fa-hand-holding-dollar',
    desc: 'Pay the certificate fee at the parish office when you claim it.' },
  gcash: { title: 'GCash', tag: 'Online payment', icon: 'fa-solid fa-mobile-screen',
    desc: 'Send the fee to the parish GCash account, then upload your proof of payment.' },
};

export const PURPOSES = [
  'Records / Personal Copy', 'First Communion', 'School Requirements',
  'Marriage', 'Travel / Visa', 'Late Registration of Birth Certificate',
];

// Confirmation: the fee depends on the purpose, not on the format.
export const CONFIRMATION_PURPOSES = [
  { id: 'records', label: 'Records / Personal Copy', fee: 100 },
  { id: 'marriage', label: 'Marriage', fee: 200 },
];

// No Record certificates. askBirth: only the baptism form asks for date / place of birth (per the draft).
export const NO_RECORD_TYPES = {
  baptism: { title: 'No Record of Baptism', askBirth: true },
  confirmation: { title: 'No Record of Confirmation', askBirth: true },

};
// TODO: fees for No Record certificates are not set yet. Sample amount only.
export let NO_RECORD_FEE = 100;

// TODO: replace with the parish's official GCash details (ideally from an API / config, not hardcoded)
export const GCASH = { number: '[parish official GCash number]', name: '[parish official account name]' };

// ---- Baptism Registration (per the draft process doc; confirm with the parish) ----
export let EXTRA_SPONSOR_FEE = 100;
// weekdays: 0 = Sunday ... 6 = Saturday. freeSponsors = number of sponsors included in the base fee.
export const BAPTISM_TYPES = [
  { id: 'special', title: 'Special Baptism', days: 'Tuesday to Saturday', weekdays: [2, 3, 4, 5, 6],
    times: ['11:00 AM', '2:00 PM'], base: 3500, stipend: 0, freeSponsors: 4,
    note: 'Includes the first two (2) pairs of sponsors (Godfather and Godmother).' },
  { id: 'common-sat', title: 'Common Baptism – Saturday', days: 'Saturday', weekdays: [6],
    times: ['10:00 AM'], base: 1200, stipend: 500, freeSponsors: 2,
    note: "₱1,200 first pair of sponsors + ₱500 priest's stipend." },
  { id: 'common-sun', title: 'Common Baptism – Sunday', days: 'Sunday', weekdays: [0],
    times: ['11:00 AM'], base: 1200, stipend: 0, freeSponsors: 2, maxAge: 7,
    note: 'First pair of sponsors included. Only children below seven (7) years old.' },
];

export function baptismFee(type, sponsorCount) {
  const extra = Math.max(0, sponsorCount - type.freeSponsors);
  const extraFee = extra * EXTRA_SPONSOR_FEE;
  return { base: type.base, stipend: type.stipend, extra, extraFee, total: type.base + type.stipend + extraFee };
}

export const BAPTISM_REQUIREMENTS = [
  'Baptismal Form – filled out by the parent/s.',
  'Birth Certificate – one (1) photocopy.',
  'Marriage Contract – one (1) photocopy (only if the parents are legally married).',
  'Certificate of No Record – required in case of late registration of the Birth Certificate.',
];
export const BAPTISM_REMINDERS = [
  'Parents are responsible for filling out the Baptismal Form.',
  'All required documents must be submitted upon registration.',
  'A Certificate of No Record is required in case of late registration of the Birth Certificate.',
  'Only children below seven (7) years old are allowed to be baptized on Sundays.',
  'NO REQUIREMENTS, NO BAPTISM.',
  'Parents must arrive at least one (1) hour before the scheduled baptism.',
];

// ---- Mass Intention (Pamisa), per the draft process doc ----
export const MASS_TYPES = [
  { id: 'thanksgiving', title: 'Thanksgiving', desc: 'For blessings, achievements, and answered prayers.' },
  { id: 'dead', title: 'For the Dead / Eternal Repose', desc: 'Prayer for deceased loved ones.' },
  { id: 'good-health', title: 'Good Health', desc: 'Prayer for good health and protection.' },
  { id: 'healing', title: 'Healing', desc: 'Prayer for physical, emotional, and spiritual healing.' },
  { id: 'birthday', title: 'Birthday', desc: 'Thanksgiving and prayers for someone celebrating a birthday.' },
  { id: 'anniversary', title: 'Wedding Anniversary', desc: 'Thanksgiving and prayers for married couples.' },
  { id: 'special', title: 'Special Intentions', desc: 'For personal prayers and other special requests.' },
];

// TODO: Mass times and the offering amount must come from the parish. Placeholders only.
export let MASS_TIMES = ['6:15 AM', '12:00 PM', '5:00 PM'];
export const MASS_OFFERING_NOTE = 'The offering amount is set by the parish.';

// ---- Marriage Booking (per parish info; confirm times with the parish) ----
export const MARRIAGE_TYPES = [
  { id: 'ordinary', title: 'Ordinary Marriage', fee: 10000, desc: 'Marriage ceremony (1 hour).' },
  { id: 'special', title: 'Special Marriage', fee: 15000, desc: 'Marriage ceremony (1 hour) with flowers and singer.' },
];
// TODO: real wedding time slots from the parish. Placeholders only.
export const MARRIAGE_TIMES = ['[Time 1]', '[Time 2]', '[Time 3]'];
export const MARRIAGE_REQUIREMENTS = [
  "New copy of the Baptismal Certificate of the groom and the bride, with Annotation for Marriage Purposes.",
  "New copy of the Confirmation Certificate of the groom and the bride, with Annotation for Marriage Purposes.",
  'Marriage License, to be obtained from the Civil Registry of the city or town of either the bride or the groom.',
];
export const MARRIAGE_REMINDERS = [
  'The wedding must be booked at least one (1) month before the wedding date.',
  'Each wedding lasts one (1) hour.',
  'The requested schedule is not confirmed until the Parish Office approves it.',
  'All requirements must be submitted. NO REQUIREMENTS, NO WEDDING.',
];
// Earliest allowed wedding date: today + 1 month (local time, YYYY-MM-DD).
export function marriageMinDate() {
  const d = new Date();
  d.setMonth(d.getMonth() + 1);
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

// ---- Burial & Mortuary Services ----
export let MORTUARY_RATE = 5000;       // keep in sync with utils/funeral.js (server decides the real fee)
export const MORTUARY_MAX_NIGHTS = 14;
export const SACRAMENTS = [
  { key: 'baptism', label: 'Baptism' }, { key: 'confirmation', label: 'Confirmation' },
  { key: 'communion', label: 'Communion' }, { key: 'confession', label: 'Confession' },
  { key: 'marriage', label: 'Marriage' }, { key: 'extreme_unction', label: 'Extreme Unction' },
];
export const FUNERAL_SERVICES = {
  burial: { title: 'Burial Service', formName: 'Burial Form' },
  mortuary: { title: 'Mortuary Service', formName: 'Mortuary Service Agreement' },
};

// ---- Dynamic configuration from Admin Settings ----
export let PRIVACY_NOTICE = '';
export let BLOCKED_DATES = [];

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const money = (n) => `₱${Number(n).toLocaleString('en-PH')}`;
function daysLabel(w) {
  const d = [...w].sort();
  if (d.length === 1) return DAY_NAMES[d[0]];
  const run = d.every((x, i) => i === 0 || x === d[i - 1] + 1);
  return run ? `${DAY_NAMES[d[0]]} to ${DAY_NAMES[d.at(-1)]}` : d.map((x) => DAY_NAMES[x]).join(', ');
}

// Called before the app renders (see main.jsx).
export function applyConfig(c) {
  if (!c) return;
  const f = c.fees || {};
  if (f.fee_baptismal != null) FORMATS.forEach((x) => { x.fee = f.fee_baptismal; });
  CONFIRMATION_PURPOSES.forEach((p) => {
    if (p.id === 'records' && f.fee_confirmation_records != null) p.fee = f.fee_confirmation_records;
    if (p.id === 'marriage' && f.fee_confirmation_marriage != null) p.fee = f.fee_confirmation_marriage;
  });
  if (f.fee_no_record != null) NO_RECORD_FEE = f.fee_no_record;
  if (f.fee_extra_sponsor != null) EXTRA_SPONSOR_FEE = f.fee_extra_sponsor;
  if (f.fee_mortuary_night != null) MORTUARY_RATE = f.fee_mortuary_night;

  for (const t of c.baptismTypes || []) {
    const bt = BAPTISM_TYPES.find((x) => x.id === t.id);
    if (!bt) continue;
    Object.assign(bt, { base: t.base, stipend: t.stipend, weekdays: t.weekdays, times: t.times, days: daysLabel(t.weekdays) });
    if (bt.id === 'common-sat') bt.note = `${money(t.base)} first pair of sponsors + ${money(t.stipend)} priest's stipend.`;
  }
  const configuredMassTimes = (c.massTimes || []).filter((t) => t && !/^\\[mass time \\d+\\]$/i.test(String(t).trim()));
  if (configuredMassTimes.length) MASS_TIMES = configuredMassTimes;
  if (c.gcash?.number) GCASH.number = c.gcash.number;
  if (c.gcash?.name) GCASH.name = c.gcash.name;
  PRIVACY_NOTICE = c.privacy || '';
  BLOCKED_DATES = Array.isArray(c.blockedDates) ? c.blockedDates.filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)) : [];
}


export const todayLocal = () => {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Manila', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(new Date());
  const date = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${date.year}-${date.month}-${date.day}`;
};