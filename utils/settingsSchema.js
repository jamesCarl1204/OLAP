export const PARISH_FIELDS = [
  { key: 'parish_name', label: 'Parish name' },
  { key: 'parish_priest', label: 'Parish priest (signs certificates)', hint: 'Used on newly generated certificates.' },
  { key: 'parish_address', label: 'Parish address' },
  { key: 'parish_email', label: 'Parish email', type: 'email' },
  { key: 'parish_phone', label: 'Telephone / mobile' },
  { key: 'office_hours', label: 'Parish office hours' },
];
export const GCASH_FIELDS = [
  { key: 'gcash_number', label: 'Official GCash number' },
  { key: 'gcash_name', label: 'Official GCash account name' },
];
// def = default value when no setting has been saved yet
export const FEE_FIELDS = [
  { key: 'fee_baptismal', label: 'Baptismal Certificate', def: 100 },
  { key: 'fee_confirmation_records', label: 'Confirmation Certificate – Records / Personal Copy', def: 100 },
  { key: 'fee_confirmation_marriage', label: 'Confirmation Certificate – Marriage', def: 200 },
  { key: 'fee_no_record', label: 'Certificate of No Record (Baptism / Confirmation)', def: 100 },
  { key: 'fee_extra_sponsor', label: 'Baptism – extra sponsor (per head)', def: 100 },
  { key: 'fee_mortuary_night', label: 'Mortuary Service – per night', def: 5000 },
];
export const LONG_FIELDS = [
  { key: 'mass_times', label: 'Mass schedule – available Mass times (one per line)', max: 1000, hint: 'Example: 6:00 AM' },
  { key: 'blocked_dates', label: 'Unavailable dates (one per line, YYYY-MM-DD)', max: 3000, hint: 'Applies to Baptism and Mass Intention bookings.' },
  { key: 'privacy_notice', label: 'Privacy notice text', max: 5000 },
];
export const SESSION = { key: 'session_timeout_minutes', def: 30, min: 5, max: 1440 };

export const ALL_KEYS = [
  ...PARISH_FIELDS, ...GCASH_FIELDS, ...FEE_FIELDS, ...LONG_FIELDS, SESSION,
].map((f) => f.key);