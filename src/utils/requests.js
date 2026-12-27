import { SPECIMEN_TYPES, labelFor } from './constants';

const DATE_FORMAT = new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });

/** "12 Nov 2026". The backend sends LocalDateTime without a zone, which the browser reads as local time. */
export function formatRequestDate(value) {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : DATE_FORMAT.format(date);
}

const PRICE_FORMAT = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

/** "$12.50", or '' when no price was given. Unit prices are stored in USD. */
export function formatPrice(value) {
  if (value === null || value === undefined || value === '') return '';
  const n = Number(value);
  return Number.isFinite(n) ? PRICE_FORMAT.format(n) : '';
}

/** Quantity × unit price, or null when either is missing. */
export function totalPrice(quantity, unitPrice) {
  if (unitPrice === null || unitPrice === undefined || unitPrice === '') return null;
  const total = Number(quantity) * Number(unitPrice);
  return Number.isFinite(total) ? total : null;
}

/** The specimen label a user sees; for "Other" it is what they typed. */
export function specimenLabel(request) {
  if (request.specimenType === 'OTHER' && request.specimenTypeOther) return request.specimenTypeOther;
  return labelFor(SPECIMEN_TYPES, request.specimenType);
}
