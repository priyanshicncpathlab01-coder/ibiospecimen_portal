import { getErrorMessage } from '../services/errors';

// Values must match the backend CompanyRole enum. The company's owner is always a Company Admin.
export const COMPANY_ROLES = [
  { value: 'COMPANY_ADMIN', label: 'Company Admin', description: 'Full access, including inviting users and changing roles.' },
  { value: 'MANAGER', label: 'Manager', description: 'Works across the portal and can view the team list.' },
  { value: 'REQUEST_MANAGER', label: 'Request Manager', description: 'Creates and manages specimen requests.' },
  { value: 'BILLING_MANAGER', label: 'Billing Manager', description: 'Manages banking and payment details.' },
  { value: 'VIEWER', label: 'Viewer', description: 'Read-only access.' },
];

export const INVITATION_STATUSES = {
  PENDING: { label: 'Pending', className: 'bg-amber-50 text-amber-800 ring-amber-200' },
  ACCEPTED: { label: 'Accepted', className: 'bg-emerald-50 text-emerald-800 ring-emerald-200' },
  EXPIRED: { label: 'Expired', className: 'bg-slate-100 text-slate-600 ring-slate-200' },
};

export const ACCOUNT_STATUSES = {
  ACTIVE: { label: 'Active', className: 'bg-emerald-50 text-emerald-800 ring-emerald-200' },
  INACTIVE: { label: 'Inactive', className: 'bg-red-50 text-red-800 ring-red-200' },
};

export const roleLabel = (value) => COMPANY_ROLES.find((r) => r.value === value)?.label ?? value;

const DATE_FORMAT = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const DATE_TIME_FORMAT = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

export function formatDate(value, withTime = false) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return (withTime ? DATE_TIME_FORMAT : DATE_FORMAT).format(date);
}

/**
 * One list for the table: joined users first (owner, then by join date), then invitations that haven't been
 * accepted yet (an accepted invitation is already shown as its user).
 */
export function buildRows(users = [], invitations = []) {
  const userRows = users.map((user) => ({
    key: user.owner ? 'owner' : `user-${user.id}`,
    kind: 'user',
    ...user,
  }));
  const invitationRows = invitations
    .filter((inv) => inv.status !== 'ACCEPTED')
    .map((inv) => ({
      key: `invitation-${inv.id}`,
      kind: 'invitation',
      id: inv.id,
      owner: false,
      fullName: inv.fullName,
      email: inv.email,
      role: inv.role,
      invitationStatus: inv.status,
      accountStatus: null,
      joinedAt: null,
      invitation: inv,
    }));
  return [...userRows, ...invitationRows];
}

/**
 * Like getErrorMessage, but keeps the server's own explanation for 502/503 (email not configured / not delivered),
 * which getErrorMessage would otherwise replace with a generic "something went wrong".
 */
export function companyUsersErrorMessage(error, overrides = {}, fallback) {
  const status = error?.response?.status;
  const serverMessage = error?.response?.data?.message;
  if ((status === 502 || status === 503) && serverMessage && !overrides[status]) return serverMessage;
  return getErrorMessage(error, overrides, fallback);
}
