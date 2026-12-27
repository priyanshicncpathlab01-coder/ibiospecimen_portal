import { SPECIMEN_TYPES, PRIORITIES, CLINICAL_DATA_OPTIONS, YES_NO } from './constants';
import { todayISO } from './format';

// Mirrors server/src/utils/validation.js so users see problems before they publish.

const blank = (v) => v === undefined || v === null || String(v).trim() === '';

export function isRealDate(ymd) {
  if (typeof ymd !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return false;
  const [y, m, d] = ymd.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

/**
 * @param {object} row  { specimenType, disease, quantity, paired:'Yes'|'No', clinicalData:[], deadline, priority, notes }
 * @param {{isCreate?: boolean}} opts
 * @returns {Record<string,string>} field -> plain-language error
 */
export function validateRequest(row, { isCreate = true } = {}) {
  const e = {};

  if (blank(row.specimenType)) e.specimenType = 'Choose a specimen type.';
  else if (!SPECIMEN_TYPES.includes(row.specimenType)) e.specimenType = `"${row.specimenType}" is not on the list. Pick one.`;

  if (blank(row.disease)) e.disease = 'Enter the disease.';
  else if (String(row.disease).trim().length > 200) e.disease = 'Keep it under 200 characters.';

  if (blank(row.quantity)) e.quantity = 'Enter a quantity.';
  else {
    const q = Number(String(row.quantity).trim());
    if (!Number.isFinite(q)) e.quantity = 'Quantity must be a number.';
    else if (!Number.isInteger(q)) e.quantity = 'Use a whole number (no decimals).';
    else if (q < 1) e.quantity = 'Quantity must be 1 or more.';
    else if (q > 1_000_000) e.quantity = 'That number looks too large.';
  }

  if (!YES_NO.includes(row.paired)) e.paired = 'Choose Yes or No.';

  const unknown = (row.clinicalData || []).filter((c) => !CLINICAL_DATA_OPTIONS.includes(c));
  if (unknown.length) e.clinicalData = `Not recognised: ${unknown.join(', ')}. Remove it and pick from the list.`;

  if (!blank(row.deadline)) {
    if (!isRealDate(row.deadline)) e.deadline = `"${row.deadline}" is not a valid date. Pick one from the calendar.`;
    else if (isCreate && row.deadline < todayISO()) e.deadline = 'Deadline cannot be in the past.';
  }

  if (!PRIORITIES.includes(row.priority)) e.priority = 'Choose Low, Medium or High.';

  if (!blank(row.notes) && String(row.notes).length > 2000) e.notes = 'Keep notes under 2000 characters.';

  return e;
}

/** Converts a form row into the API payload shape. */
export function toPayload(row) {
  return {
    specimenType: row.specimenType,
    disease: String(row.disease).trim(),
    quantity: Number(row.quantity),
    paired: row.paired === 'Yes',
    clinicalData: row.clinicalData || [],
    deadline: row.deadline || null,
    priority: row.priority,
    notes: String(row.notes || '').trim(),
  };
}

/** Converts an API request into a form row. */
export function fromRequest(r) {
  return {
    specimenType: r.specimenType || '',
    disease: r.disease || '',
    quantity: r.quantity == null ? '' : String(r.quantity),
    paired: r.paired ? 'Yes' : 'No',
    clinicalData: r.clinicalData || [],
    deadline: r.deadline || '',
    priority: r.priority || 'Medium',
    notes: r.notes || '',
  };
}
