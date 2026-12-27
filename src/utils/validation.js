// Client-side validation is for user feedback only. The backend must re-validate every field.

export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const PASSWORD_MIN_LENGTH = 12;
export const PASSWORD_MAX_LENGTH = 128;

export const emailRules = {
  required: 'Email address is required',
  maxLength: { value: 254, message: 'Email address is too long' },
  pattern: { value: EMAIL_PATTERN, message: 'Enter a valid email address' },
};

export const loginPasswordRules = {
  required: 'Password is required',
};

export function getPasswordChecks(password = '') {
  return [
    { id: 'length', label: `At least ${PASSWORD_MIN_LENGTH} characters`, met: password.length >= PASSWORD_MIN_LENGTH },
    { id: 'upper', label: 'One uppercase letter', met: /[A-Z]/.test(password) },
    { id: 'lower', label: 'One lowercase letter', met: /[a-z]/.test(password) },
    { id: 'number', label: 'One number', met: /\d/.test(password) },
    { id: 'symbol', label: 'One symbol', met: /[^A-Za-z0-9]/.test(password) },
  ];
}

export const newPasswordRules = {
  required: 'Password is required',
  maxLength: { value: PASSWORD_MAX_LENGTH, message: `Password must be at most ${PASSWORD_MAX_LENGTH} characters` },
  validate: (value) => getPasswordChecks(value).every((c) => c.met) || 'Password does not meet all requirements',
};

export const confirmPasswordRules = (getPassword) => ({
  required: 'Please confirm your password',
  validate: (value) => value === getPassword() || 'Passwords do not match',
});

export const nameRules = (label) => ({
  required: `${label} is required`,
  maxLength: { value: 80, message: `${label} must be at most 80 characters` },
  validate: (value) => value.trim().length > 0 || `${label} is required`,
});

export const phoneRules = {
  required: 'Phone number is required',
  validate: (value) => {
    const digits = value.replace(/[\s\-().]/g, '');
    if (!/^\d+$/.test(digits)) return 'Use digits only (spaces and dashes are fine)';
    if (digits.length < 4 || digits.length > 14) return 'Enter a valid phone number';
    return true;
  },
};

export const websiteRules = {
  maxLength: { value: 255, message: 'Website is too long' },
  validate: (value) => {
    if (!value?.trim()) return true;
    try {
      const url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
      return url.hostname.includes('.') || 'Enter a valid website, e.g. example.org';
    } catch {
      return 'Enter a valid website, e.g. example.org';
    }
  },
};

export function normalizeWebsite(value) {
  const trimmed = value?.trim();
  if (!trimmed) return null;
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

/** Builds an E.164-style number from a dial code (e.g. "+44") and a local number. */
export function toE164(dialCode, number) {
  const digits = number.replace(/\D/g, '').replace(/^0+/, '');
  return `${dialCode}${digits}`;
}
