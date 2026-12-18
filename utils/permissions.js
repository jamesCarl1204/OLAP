export const PERMISSIONS = [
  { key: 'requests.manage',    label: 'Process certificate requests' },
  { key: 'payments.verify',    label: 'Verify / reject payments' },
  { key: 'certificates.issue', label: 'Generate and release certificates' },
  { key: 'baptisms.manage',    label: 'Manage baptism registrations' },
  { key: 'masses.manage',      label: 'Manage Mass Intentions' },
  { key: 'marriages.manage',   label: 'Manage marriage bookings' },
  { key: 'records.manage',     label: 'Manage sacramental records' },
  { key: 'reports.view',       label: 'View reports' },
  { key: 'emails.manage',      label: 'Manage the email outbox' },
  { key: 'approvals.decide',   label: 'Approve / reject (Parish Priest approval)' },
  { key: 'announcements.manage', label: 'Manage announcements' },
    { key: 'funerals.manage', label: 'Manage burial & mortuary services' },
];

const ALL = PERMISSIONS.map((p) => p.key);
export const DEFAULTS = {
  admin: ALL,
  staff: ALL.filter((k) => k !== 'approvals.decide'),
  priest: ['approvals.decide', 'reports.view'],
};

// rows: [{ role, permission, allowed }] from role_permissions. Missing rows use DEFAULTS.
export function effective(role, rows = []) {
  const out = Object.fromEntries(ALL.map((k) => [k, (DEFAULTS[role] || []).includes(k)]));
  if (role === 'admin') return out;
  for (const r of rows) if (r.role === role && r.permission in out) out[r.permission] = !!r.allowed;
  return out;
}
