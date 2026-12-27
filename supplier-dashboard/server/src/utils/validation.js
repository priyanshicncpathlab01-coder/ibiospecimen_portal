import {
  SPECIMEN_TYPES,
  PRIORITIES,
  CLINICAL_DATA_OPTIONS,
  RESPONSE_TYPES,
  CURRENCIES,
} from '../constants.js';

// Same rules as client/src/utils/validation.js. The server never trusts the browser.

const squash = (s) => String(s).toLowerCase().replace(/[^a-z0-9]/g, '');

export function matchOption(value, options) {
  if (value === undefined || value === null) return null;
  const key = squash(value);
  if (!key) return null;
  return options.find((o) => squash(o) === key) || null;
}

const isBlank = (v) => v === undefined || v === null || String(v).trim() === '';

export function isRealDate(ymd) {
  if (typeof ymd !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return false;
  const [y, m, d] = ymd.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

// "Yesterday" in UTC: tolerates users in time zones ahead of the server.
function earliestAllowedDeadline() {
  const dt = new Date();
  dt.setUTCDate(dt.getUTCDate() - 1);
  return dt.toISOString().slice(0, 10);
}

export function parsePaired(value) {
  if (value === true || value === false) return value;
  if (isBlank(value)) return false;
  const v = String(value).trim().toLowerCase();
  if (['yes', 'y', 'true', '1'].includes(v)) return true;
  if (['no', 'n', 'false', '0'].includes(v)) return false;
  return undefined;
}

function toList(value) {
  if (Array.isArray(value)) return value;
  if (isBlank(value)) return [];
  return String(value).split(/[,;|\n]/);
}

/**
 * Cleans and validates one sourcing request.
 * Only whitelisted fields are copied, so callers cannot set status, requestId, createdBy, etc.
 * @returns {{ value: object, errors: Record<string,string>, valid: boolean }}
 */
export function validateRequestInput(input, { isCreate = true } = {}) {
  const src = input && typeof input === 'object' ? input : {};
  const errors = {};
  const value = {};

  // Specimen type
  if (isBlank(src.specimenType)) {
    errors.specimenType = 'Please choose a specimen type.';
  } else {
    const match = matchOption(src.specimenType, SPECIMEN_TYPES);
    if (match) value.specimenType = match;
    else errors.specimenType = `"${String(src.specimenType).trim()}" is not a specimen type we accept.`;
  }

  // Disease
  const disease = isBlank(src.disease) ? '' : String(src.disease).trim();
  if (!disease) errors.disease = 'Please enter the disease.';
  else if (disease.length > 200) errors.disease = 'Disease must be 200 characters or fewer.';
  else value.disease = disease;

  // Quantity
  if (isBlank(src.quantity)) {
    errors.quantity = 'Please enter a quantity.';
  } else {
    const q = Number(String(src.quantity).trim());
    if (!Number.isFinite(q)) errors.quantity = 'Quantity must be a number.';
    else if (!Number.isInteger(q)) errors.quantity = 'Quantity must be a whole number.';
    else if (q < 1) errors.quantity = 'Quantity must be 1 or more.';
    else if (q > 1_000_000) errors.quantity = 'Quantity looks too large. Please check it.';
    else value.quantity = q;
  }

  // Paired
  const paired = parsePaired(src.paired);
  if (paired === undefined) errors.paired = 'Paired must be Yes or No.';
  else value.paired = paired;

  // Clinical data
  const picked = [];
  const unknown = [];
  for (const raw of toList(src.clinicalData)) {
    if (isBlank(raw)) continue;
    const match = matchOption(raw, CLINICAL_DATA_OPTIONS);
    if (match) {
      if (!picked.includes(match)) picked.push(match);
    } else {
      unknown.push(String(raw).trim());
    }
  }
  if (unknown.length) errors.clinicalData = `Not recognised: ${unknown.join(', ')}. Please pick from the list.`;
  else value.clinicalData = picked;

  // Deadline (optional)
  if (isBlank(src.deadline)) {
    value.deadline = null;
  } else {
    const d = String(src.deadline).trim();
    if (!isRealDate(d)) errors.deadline = 'Deadline must be a real date (YYYY-MM-DD).';
    else if (isCreate && d < earliestAllowedDeadline()) errors.deadline = 'Deadline cannot be in the past.';
    else value.deadline = d;
  }

  // Priority (defaults to Medium)
  if (isBlank(src.priority)) {
    value.priority = 'Medium';
  } else {
    const match = matchOption(src.priority, PRIORITIES);
    if (match) value.priority = match;
    else errors.priority = 'Priority must be Low, Medium or High.';
  }

  // Notes (optional)
  const notes = isBlank(src.notes) ? '' : String(src.notes).trim();
  if (notes.length > 2000) errors.notes = 'Notes must be 2000 characters or fewer.';
  else value.notes = notes;

  return { value, errors, valid: Object.keys(errors).length === 0 };
}

export function validateSupplierResponse(input) {
  const src = input && typeof input === 'object' ? input : {};
  const errors = {};
  const value = {};

  if (!RESPONSE_TYPES.includes(src.type)) errors.type = 'Please choose "I can supply" or "Send quote".';
  else value.type = src.type;

  const optionalInt = (field, min, label) => {
    if (isBlank(src[field])) return null;
    const n = Number(src[field]);
    if (!Number.isInteger(n) || n < min) {
      errors[field] = `${label} must be a whole number of ${min} or more.`;
      return undefined;
    }
    return n;
  };

  value.quantityAvailable = optionalInt('quantityAvailable', 1, 'Quantity available');
  value.leadTimeDays = optionalInt('leadTimeDays', 0, 'Lead time');

  if (value.type === 'quote') {
    const price = Number(src.pricePerUnit);
    if (isBlank(src.pricePerUnit)) errors.pricePerUnit = 'Please enter a price per unit.';
    else if (!Number.isFinite(price) || price <= 0) errors.pricePerUnit = 'Price must be more than 0.';
    else value.pricePerUnit = Math.round(price * 100) / 100;

    if (!CURRENCIES.includes(src.currency)) errors.currency = 'Please choose a currency.';
    else value.currency = src.currency;
  } else {
    value.pricePerUnit = null;
    value.currency = null;
  }

  const message = isBlank(src.message) ? '' : String(src.message).trim();
  if (message.length > 1000) errors.message = 'Message must be 1000 characters or fewer.';
  else value.message = message;

  return { value, errors, valid: Object.keys(errors).length === 0 };
}
