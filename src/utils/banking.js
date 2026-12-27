import { getErrorMessage } from '../services/errors';

// Values must match the backend AccountNumberType enum.
export const ACCOUNT_NUMBER_TYPES = [
  { value: 'ACCOUNT_NUMBER', label: 'Account Number' },
  { value: 'IBAN', label: 'IBAN' },
];

// Values must match the backend BankAccountType enum.
export const BANK_ACCOUNT_TYPES = [
  { value: 'CHECKING', label: 'Checking' },
  { value: 'SAVINGS', label: 'Savings' },
  { value: 'CURRENT', label: 'Current' },
  { value: 'BUSINESS', label: 'Business' },
];

// Values must match the backend PaymentMethod enum.
export const PAYMENT_METHODS = [
  { value: 'BANK_TRANSFER', label: 'Bank transfer' },
  { value: 'INTERNATIONAL_WIRE', label: 'International wire (SWIFT)' },
  { value: 'ACH', label: 'ACH (US)' },
  { value: 'SEPA', label: 'SEPA (EU)' },
];

// ISO 4217 codes offered for payouts. The backend accepts any valid ISO 4217 code.
export const CURRENCIES = [
  { value: 'USD', label: 'USD — US dollar' },
  { value: 'EUR', label: 'EUR — Euro' },
  { value: 'GBP', label: 'GBP — British pound' },
  { value: 'INR', label: 'INR — Indian rupee' },
  { value: 'CHF', label: 'CHF — Swiss franc' },
  { value: 'CAD', label: 'CAD — Canadian dollar' },
  { value: 'AUD', label: 'AUD — Australian dollar' },
  { value: 'JPY', label: 'JPY — Japanese yen' },
  { value: 'CNY', label: 'CNY — Chinese yuan' },
  { value: 'SGD', label: 'SGD — Singapore dollar' },
];

// Values must match the backend BankAccountStatus enum.
export const BANK_ACCOUNT_STATUSES = {
  PENDING_VERIFICATION: { label: 'Pending verification', className: 'bg-amber-50 text-amber-800 ring-amber-200' },
  VERIFIED: { label: 'Verified', className: 'bg-emerald-50 text-emerald-800 ring-emerald-200' },
  REJECTED: { label: 'Rejected', className: 'bg-red-50 text-red-800 ring-red-200' },
};

/** The backend only ever returns the last four characters, e.g. "********1234". */
export function maskAccountNumber(last4) {
  return `********${last4 ?? ''}`;
}

/** Same normalization the backend applies: no spaces or hyphens, upper case. */
export function normalizeAccountNumber(value) {
  return String(value ?? '').replace(/[\s-]/g, '').toUpperCase();
}

/** Same normalization the backend applies to a CIF / Customer ID: no spaces or hyphens, upper case, zeros kept. */
export function normalizeCustomerId(value) {
  return String(value ?? '').replace(/[\s-]/g, '').toUpperCase();
}

/** Groups an IBAN in blocks of four for reading; plain account numbers are shown as stored. */
export function formatAccountNumber(value, type) {
  return type === 'IBAN' ? value.replace(/(.{4})/g, '$1 ').trim() : value;
}

// Same rules as BankAccountService. Kept as strings everywhere so leading zeros are never lost.
export const ACCOUNT_NUMBER_PATTERN = /^[0-9]{4,34}$/;
export const INDIAN_ACCOUNT_NUMBER_PATTERN = /^[0-9]{9,18}$/;
export const MICR_PATTERN = /^[0-9]{9}$/;
// CIF / Customer ID formats vary by bank: letters and digits only, 32 is a storage bound, not a bank rule
export const CUSTOMER_ID_PATTERN = /^[A-Z0-9]{1,32}$/;
export const IBAN_PATTERN = /^[A-Z]{2}[0-9]{2}[A-Z0-9]{11,30}$/;
export const IFSC_PATTERN = /^[A-Z]{4}0[A-Z0-9]{6}$/;
export const SWIFT_PATTERN = /^[A-Z]{4}[A-Z]{2}[A-Z0-9]{2}([A-Z0-9]{3})?$/;

/** ISO 13616 mod-97 check, done in chunks so it never needs a big integer. */
export function isValidIban(value) {
  const iban = normalizeAccountNumber(value);
  if (!IBAN_PATTERN.test(iban)) return false;
  const digits = (iban.slice(4) + iban.slice(0, 4)).replace(/[A-Z]/g, (c) => String(c.charCodeAt(0) - 55));
  let remainder = 0;
  for (let i = 0; i < digits.length; i += 7) {
    remainder = Number(String(remainder) + digits.slice(i, i + 7)) % 97;
  }
  return remainder === 1;
}

/** Same rule as the backend: international when sent by wire, or when beneficiary and bank are in different countries. */
export function isInternationalTransfer({ paymentMethod, beneficiaryCountry, branchCountry }) {
  if (paymentMethod === 'INTERNATIONAL_WIRE') return true;
  return Boolean(beneficiaryCountry && branchCountry && beneficiaryCountry !== branchCountry);
}

/** One line per address for display; empty parts (rows saved before structured addresses) are skipped. */
export function formatAddress(address, countryName) {
  if (!address) return '';
  const cityLine = [address.city, address.state, address.postalCode].filter(Boolean).join(', ');
  return [address.street, cityLine, address.country && countryName(address.country)].filter(Boolean).join('\n');
}

const LOCAL_HOSTS = ['localhost', '127.0.0.1', '[::1]'];
export const INSECURE_TRANSPORT = 'INSECURE_TRANSPORT';

/**
 * Banking details may only travel over HTTPS. Plain http is allowed for a local development backend only.
 * Throws before anything is sent otherwise.
 */
export function assertSecureTransport(baseUrl) {
  const url = new URL(baseUrl, window.location.href);
  if (url.protocol === 'https:' || (url.protocol === 'http:' && LOCAL_HOSTS.includes(url.hostname))) return;
  const error = new Error('Banking API must use HTTPS');
  error.code = INSECURE_TRANSPORT;
  throw error;
}

/** getErrorMessage plus the HTTPS guard's error. */
export function bankingErrorMessage(error, overrides, fallback) {
  if (error?.code === INSECURE_TRANSPORT) {
    return 'Banking details can only be sent over a secure (HTTPS) connection. Nothing was sent.';
  }
  return getErrorMessage(error, overrides, fallback);
}
