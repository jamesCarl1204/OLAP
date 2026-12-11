export const ROLES = {
  'Parish Staff': {
    label: 'Staff',
    footerLabel: 'Parish Staff Access',
    desc: 'Manage certificate requests, sacramental records, appointments, payments, and daily parish operations.',
  },
  'Parish Priest': {
    label: 'Priest',
    footerLabel: 'Parish Priest Access',
    desc: 'Review and approve requests that need the Parish Priest’s authorization.',
  },
};

export const ROLE_NAMES = Object.keys(ROLES);

// Where each account role lands after signing in.
export const HOME_BY_ROLE = { admin: '/staff', staff: '/staff', priest: '/priest' };