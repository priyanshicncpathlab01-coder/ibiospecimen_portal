// Keep these lists in sync with client/src/utils/constants.js
export const SPECIMEN_TYPES = [
  'FFPE Block',
  'FFPE Slides',
  'Frozen Tissue',
  'Serum',
  'Plasma',
  'Whole Blood',
  'DNA',
  'RNA',
];

export const PRIORITIES = ['Low', 'Medium', 'High'];

export const STATUSES = ['Open', 'In Progress', 'Fulfilled', 'Closed'];

// Statuses in which suppliers may still respond
export const RESPONDABLE_STATUSES = ['Open', 'In Progress'];

export const CLINICAL_DATA_OPTIONS = [
  'Path report',
  'Age',
  'Gender',
  'Ethnicity',
  'Treatment history',
  'Tumor stage / grade',
  'Survival / follow-up',
  'Lab results',
];

export const ROLES = ['admin', 'supplier'];

export const RESPONSE_TYPES = ['can_supply', 'quote'];

export const CURRENCIES = ['USD', 'EUR', 'GBP', 'INR'];

export const MAX_BULK_ROWS = 500;
