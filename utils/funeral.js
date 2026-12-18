export const LABEL = { burial: 'Burial Service', mortuary: 'Mortuary Service' };
export const FINAL = ['completed', 'rejected', 'cancelled'];
export const STATUS_LABEL = {
  submitted: 'Submitted', for_physical_submission: 'For Physical Submission', under_verification: 'Under Verification',
  processing: 'Processing', pending_payment: 'Pending Payment', confirmed: 'Confirmed',
  completed: 'Completed', rejected: 'Rejected', cancelled: 'Cancelled',
};
export const SACRAMENT_KEYS = ['baptism', 'confirmation', 'communion', 'confession', 'marriage', 'extreme_unction'];

// KASUNDUAN item 2. Keep in sync with MORTUARY_RATE in frontend/src/data/certificates.js
export const MORTUARY_RATE = 5000;
export const MORTUARY_MAX_NIGHTS = 14;

// Payment status shown to staff: unpaid | for_verification | paid | rejected
// (payments.status stays pending / verified / rejected, so no new DB values are needed)
export const payStatusOf = (r) => {
  if (r.pay_status === 'verified') return 'paid';
  if (r.pay_status === 'rejected') return 'rejected';
  return r.pay_method === 'gcash' && r.proof_file_id ? 'for_verification' : 'unpaid';
};

// Amount in Filipino words for the Kasunduan (key = thousands). Covers 1 to 14 nights.
const THOUSANDS = {
  5: 'LIMANG', 10: 'SAMPUNG', 15: 'LABINLIMANG', 20: 'DALAWAMPUNG', 25: "DALAWAMPU'T LIMANG",
  30: 'TATLUMPUNG', 35: "TATLUMPU'T LIMANG", 40: 'APATNAPUNG', 45: "APATNAPU'T LIMANG",
  50: 'LIMAMPUNG', 55: "LIMAMPU'T LIMANG", 60: 'ANIMNAPUNG', 65: "ANIMNAPU'T LIMANG", 70: 'PITUMPUNG',
};
export const totalInWords = (total) => (THOUSANDS[total / 1000] ? `${THOUSANDS[total / 1000]} LIBO` : '');