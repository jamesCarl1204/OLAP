import * as A from '../models/adminModel.js';
import { FEE_FIELDS, SESSION, ALL_KEYS } from '../utils/settingsSchema.js';
import { bad, validDate } from '../utils/validate.js';

let cache = null;
let at = 0;
export async function getAll() {
  if (cache && Date.now() - at < 30000) return cache;
  cache = await A.getSettings(ALL_KEYS);
  at = Date.now();
  return cache;
}
export const clearSettingsCache = () => { cache = null; };

export const num = (v, d) => {
  const n = Number(v);
  return v !== undefined && v !== null && v !== '' && Number.isFinite(n) && n >= 0 ? n : d;
};
export const lines = (v) => String(v ?? '').split(/\r?\n/).map((x) => x.trim()).filter(Boolean);

export async function getFees() {
  const s = await getAll();
  return Object.fromEntries(FEE_FIELDS.map((f) => [f.key, num(s[f.key], f.def)]));
}
export async function sessionMinutes() {
  const n = Math.round(Number((await getAll())[SESSION.key]));
  return n >= SESSION.min && n <= SESSION.max ? n : SESSION.def;
}
export async function getMassTimes() { return [...new Set(lines((await getAll()).mass_times))]; }
export async function getBlockedDates() { return lines((await getAll()).blocked_dates).filter(validDate); }
export async function assertDateAvailable(date) {
  if ((await getBlockedDates()).includes(date)) bad('That date is not available. Please choose another date.');
}

const asArray = (v) => (typeof v === 'string' ? JSON.parse(v) : v) || [];

// Public endpoint (no login required): request forms read this configuration.
export async function publicConfig() {
  const [s, types, fees, massTimes, blockedDates] = await Promise.all([
    getAll(), A.listBaptismTypes(), getFees(), getMassTimes(), getBlockedDates(),
  ]);
  return {
    fees, massTimes, blockedDates,
    gcash: { number: s.gcash_number || '', name: s.gcash_name || '' },
    privacy: s.privacy_notice || '',
    baptismTypes: types.map((t) => ({
      id: t.code, base: Number(t.base_fee), stipend: Number(t.stipend),
      weekdays: asArray(t.weekdays), times: asArray(t.times),
    })),
  };
}