// Keep these lists in sync with server/src/constants.js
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

export const SUPPLIER_VISIBLE_STATUSES = ['Open', 'In Progress', 'Fulfilled'];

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

export const YES_NO = ['Yes', 'No'];

export const CURRENCIES = ['USD', 'EUR', 'GBP', 'INR'];

export const MAX_BULK_ROWS = 500;

export const NEW_BADGE_HOURS = 48;

export const FIELD_LABELS = {
  specimenType: 'Specimen type',
  disease: 'Disease',
  quantity: 'Quantity',
  paired: 'Paired',
  clinicalData: 'Clinical data',
  deadline: 'Deadline',
  priority: 'Priority',
  notes: 'Notes',
  status: 'Status',
};

export const emptyRequest = () => ({
  specimenType: '',
  disease: '',
  quantity: '',
  paired: 'No',
  clinicalData: [],
  deadline: '',
  priority: 'Medium',
  notes: '',
});
