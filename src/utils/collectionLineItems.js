import {
  CERTIFICATION_NOT_APPLICABLE,
  CERTIFICATION_OPTIONS,
  DISEASE_STAGE_OPTIONS,
  ETHNICITY_OPTIONS,
  LONG_TEXT_MAX,
  RACE_OPTIONS,
  SEX_OPTIONS,
  TIME_UNITS,
  TUMOR_TYPE_OPTIONS,
  TIME_UNIT_LIMITS,
  YES_NO,
  optionLabel,
} from './collectionRequirements';

// Request › Collection Requirements: Patient Criteria (bottom of this file) and line items (product type and
// description). Quantity, unit price and line total stay empty on a request: suppliers enter them when they create a
// proposal (Request page › Create Proposal). Requests saved earlier with prices still show them.
// Limits must match backend CollectionLineItemsDto.java and backend/sql/2026-12-14_collection_line_items.sql.
//
// Amounts are calculated in whole cents with BigInt, so 3 × 0.10 is exactly 0.30 and large totals never lose precision.

export const LINE_LIMITS = {
  lineItems: 100,
  productType: 200,
  description: 5000,
  maxQuantity: 1_000_000,
  maxUnitPriceCents: 1_000_000_000n, // 10,000,000.00
};

let nextKey = 0;
/**
 * A new, empty row. `key` is a stable React key, unrelated to the line number (which is the row's position). No
 * quantity or price: the supplier provides them in a proposal.
 */
export const emptyLine = () => ({
  key: `line-${(nextKey += 1)}`,
  productType: '',
  description: '',
});

const QUANTITY_PATTERN = /^\d+$/;
const PRICE_PATTERN = /^(\d+)(?:\.(\d{0,2}))?$/;

/** Quantity as a BigInt, or null when it isn't a whole number from 1 to 1,000,000. */
export function parseQuantity(value) {
  const text = String(value ?? '').trim();
  if (!QUANTITY_PATTERN.test(text)) return null;
  const n = BigInt(text);
  return n >= 1n && n <= BigInt(LINE_LIMITS.maxQuantity) ? n : null;
}

/** Unit price in cents as a BigInt, or null when it isn't a non-negative amount with at most two decimals. */
export function parsePriceCents(value) {
  const match = PRICE_PATTERN.exec(String(value ?? '').trim());
  if (!match) return null;
  const cents = BigInt(match[1]) * 100n + BigInt((match[2] ?? '').padEnd(2, '0'));
  return cents <= LINE_LIMITS.maxUnitPriceCents ? cents : null;
}

/** Line total in cents, or null while quantity or unit price is invalid. */
export function lineTotalCents(line) {
  const quantity = parseQuantity(line.quantity);
  const price = parsePriceCents(line.unitPrice);
  return quantity === null || price === null ? null : quantity * price;
}

/** Sum of the valid line totals, in cents. */
export const grandTotalCents = (lines) => lines.reduce((sum, line) => sum + (lineTotalCents(line) ?? 0n), 0n);

/** "1234.50" from cents: the exact decimal string sent to the server. */
export function centsToDecimal(cents) {
  const value = BigInt(cents);
  const whole = value / 100n;
  const fraction = (value % 100n).toString().padStart(2, '0');
  return `${whole}.${fraction}`;
}

/** Cents from a decimal the server returned (number or string), or null. */
export function decimalToCents(value) {
  if (value === null || value === undefined || value === '') return null;
  const text = typeof value === 'number' ? value.toFixed(2) : String(value).trim();
  const match = /^(\d+)(?:\.(\d+))?$/.exec(text);
  if (!match) return null;
  return BigInt(match[1]) * 100n + BigInt((match[2] ?? '').padEnd(2, '0').slice(0, 2));
}

const WHOLE_DOLLARS = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });

/** "$1,234.50" from cents (BigInt or number). Unit prices are in USD, like the rest of the request pages. */
export function formatCents(cents) {
  if (cents === null || cents === undefined) return '';
  const value = BigInt(cents);
  return `$${WHOLE_DOLLARS.format(value / 100n)}.${(value % 100n).toString().padStart(2, '0')}`;
}

/** "$1,234.50" from a decimal the server returned. */
export const formatAmount = (value) => formatCents(decimalToCents(value));

/** Whether a saved line or request has a value here (quantity and pricing are empty until a supplier quotes them). */
export const hasValue = (value) => value !== null && value !== undefined && value !== '';

/** "1,000" for a saved quantity, or '' when none was saved. */
export const formatQuantity = (value) => (hasValue(value) ? Number(value).toLocaleString('en-US') : '');

/**
 * Field errors of one row ({ productType?, description? }); empty when the row is valid. Quantity and unit price are
 * not part of a request, so they are never required here.
 */
export function validateLine(line) {
  const errors = {};
  const productType = line.productType.trim();
  if (!productType) errors.productType = 'Please enter the product type';
  else if (productType.length > LINE_LIMITS.productType) errors.productType = 'Keep this under 200 characters';

  if (line.description.trim().length > LINE_LIMITS.description) {
    errors.description = 'Keep the description under 5,000 characters';
  }
  return errors;
}

/** Errors of every row, by position: [{...}, {...}]. */
export const validateLines = (lines) => lines.map(validateLine);
export const hasErrors = (rowErrors) => rowErrors.some((e) => Object.keys(e).length > 0);

/**
 * Body of POST /requests/collection-requirements: Patient Criteria and the line items under one Request ID. Line
 * numbers are sent so the server can check them; quantity, unit price and totals are left empty (the supplier
 * provides them in a proposal).
 */
export function toPayload(
  requestCode,
  lines,
  patient = emptyPatient(),
  specimen = emptySpecimenCriteria(),
  data = emptyDataCriteria(),
) {
  return {
    requestCode: Number(requestCode),
    patient: toPatientPayload(patient),
    specimen: toSpecimenPayload(specimen),
    data: toDataPayload(data),
    lineItems: lines.map((line, index) => ({
      lineItem: index + 1,
      productType: line.productType.trim(),
      description: line.description.trim() || null,
      quantity: null,
      unitPrice: null,
      lineTotal: null,
    })),
    grandTotal: null,
  };
}

/** Server field path → { index, field }, e.g. "lineItems[2].unitPrice" → { index: 2, field: 'unitPrice' }. */
export function parseFieldPath(path) {
  const match = /^lineItems\[(\d+)]\.(\w+)$/.exec(path);
  return match ? { index: Number(match[1]), field: match[2] } : null;
}

/** "12.5" → "12.50" when the user leaves the field; anything invalid is left as typed so the error stays visible. */
export function normalizePrice(value) {
  const cents = parsePriceCents(value);
  return cents === null ? value : centsToDecimal(cents);
}

// ---------------------------------------------------------------- Patient Criteria
// Same fields as the earlier form's patient section, stored in the same database columns. Ethnicity, race and the
// primary disease suggestions are reused as they are; Sex and Disease Stage use this form's lists (backend
// CollectionRequirementOptions.LINE_ITEM_FORM_SEXES and DISEASE_STAGES).

export const PATIENT_SEX_OPTIONS = [
  { value: 'ALL', label: 'All' },
  { value: 'MALE', label: 'Male' },
  { value: 'FEMALE', label: 'Female' },
  { value: 'UNKNOWN', label: 'Unknown' },
];

export const PATIENT_DISEASE_STAGE_OPTIONS = [
  ...DISEASE_STAGE_OPTIONS.filter((o) => o.value !== 'NOT_APPLICABLE'),
  { value: 'UNKNOWN', label: 'Unknown' },
  ...DISEASE_STAGE_OPTIONS.filter((o) => o.value === 'NOT_APPLICABLE'),
];

export const PRIMARY_DISEASE_MAX = 200;

/** Defaults of a new form: any patient; Yes/No and the primary disease must be chosen. */
export const emptyPatient = () => ({
  minAge: '',
  maxAge: '',
  ageUnit: 'YEARS',
  ethnicity: 'ANY',
  sex: 'ALL',
  race: 'ANY',
  uniquePatientsRequired: '',
  diseaseStage: 'ANY',
  primaryDisease: '',
  additionalInfo: '',
});

const AGE_PATTERN = /^\d+$/;

/** Field errors of Patient Criteria ({ minAge?, maxAge?, uniquePatientsRequired?, primaryDisease?, … }). */
export function validatePatient(p) {
  const errors = {};
  const limit = TIME_UNIT_LIMITS[p.ageUnit];
  const age = (field) => {
    const value = String(p[field] ?? '').trim();
    if (!value) return null;
    if (value.startsWith('-')) {
      errors[field] = 'Age can’t be negative';
      return null;
    }
    if (!AGE_PATTERN.test(value)) {
      errors[field] = 'Enter a whole number';
      return null;
    }
    const n = Number(value);
    if (limit && n > limit) {
      errors[field] = `Can’t be more than ${limit}`;
      return null;
    }
    return n;
  };
  const min = age('minAge');
  const max = age('maxAge');
  if (min !== null && max !== null && max < min) errors.maxAge = 'Must be greater than or equal to the minimum age';
  if (!TIME_UNITS.some((u) => u.value === p.ageUnit)) errors.ageUnit = 'Choose a unit for the age range';
  if (!ETHNICITY_OPTIONS.some((o) => o.value === p.ethnicity)) errors.ethnicity = 'Please choose an ethnicity';
  if (!PATIENT_SEX_OPTIONS.some((o) => o.value === p.sex)) errors.sex = 'Please choose a sex';
  if (!RACE_OPTIONS.some((o) => o.value === p.race)) errors.race = 'Please choose a race';
  if (!YES_NO.some((o) => o.value === p.uniquePatientsRequired)) errors.uniquePatientsRequired = 'Please choose Yes or No';
  if (!PATIENT_DISEASE_STAGE_OPTIONS.some((o) => o.value === p.diseaseStage)) errors.diseaseStage = 'Please choose a disease stage';
  const disease = String(p.primaryDisease ?? '').trim();
  if (!disease) errors.primaryDisease = 'Please enter the primary disease';
  else if (disease.length > PRIMARY_DISEASE_MAX) errors.primaryDisease = 'Keep this under 200 characters';
  if (String(p.additionalInfo ?? '').trim().length > LONG_TEXT_MAX) {
    errors.additionalInfo = 'Keep this under 10,000 characters';
  }
  return errors;
}

/** Patient Criteria as the backend expects them (CollectionRequirementsDto.Patient). */
export function toPatientPayload(p) {
  const num = (v) => (String(v ?? '').trim() === '' ? null : Number(String(v).trim()));
  return {
    minAge: num(p.minAge),
    maxAge: num(p.maxAge),
    ageUnit: p.ageUnit,
    ethnicity: p.ethnicity,
    sex: p.sex,
    race: p.race,
    uniquePatientsRequired: p.uniquePatientsRequired,
    diseaseStage: p.diseaseStage,
    primaryDisease: p.primaryDisease.trim(),
    additionalInfo: String(p.additionalInfo ?? '').trim() || null,
  };
}

/** Server field path → Patient Criteria field, e.g. "patient.maxAge" → "maxAge". */
export const parsePatientPath = (path) => (/^patient\.(\w+)$/.exec(path) ?? [])[1] ?? null;

// ---- read-only display of saved Patient Criteria

const SEX_LABELS = [...PATIENT_SEX_OPTIONS, ...SEX_OPTIONS];

/** "18 to 65 years", "At least 18 years", "Up to 65 years", or "Any age". */
export function formatAgeRange(p) {
  const has = (v) => v !== null && v !== undefined && v !== '';
  if (!has(p?.minAge) && !has(p?.maxAge)) return 'Any age';
  const unit = optionLabel(TIME_UNITS, p.ageUnit).toLowerCase();
  if (has(p.minAge) && has(p.maxAge)) return `${p.minAge} to ${p.maxAge} ${unit}`;
  return has(p.minAge) ? `At least ${p.minAge} ${unit}` : `Up to ${p.maxAge} ${unit}`;
}

/** Display columns of saved Patient Criteria, in form order. `value(patient)` is '' when nothing was saved. */
export const PATIENT_COLUMNS = [
  { key: 'age', label: 'Age', value: (p) => formatAgeRange(p) },
  { key: 'ethnicity', label: 'Ethnicity', value: (p) => optionLabel(ETHNICITY_OPTIONS, p.ethnicity) },
  { key: 'sex', label: 'Sex', value: (p) => optionLabel(SEX_LABELS, p.sex) },
  { key: 'race', label: 'Race', value: (p) => optionLabel(RACE_OPTIONS, p.race) },
  {
    key: 'uniquePatients',
    label: 'Cases From Unique Patients Required',
    value: (p) => optionLabel(YES_NO, p.uniquePatientsRequired),
  },
  { key: 'diseaseStage', label: 'Primary Disease Stage', value: (p) => optionLabel(PATIENT_DISEASE_STAGE_OPTIONS, p.diseaseStage) },
  { key: 'primaryDisease', label: 'Primary Disease', value: (p) => p.primaryDisease ?? '' },
  {
    key: 'additionalInfo',
    label: 'Additional Info',
    value: (p) => p.additionalInfo ?? '',
    cellClassName: 'min-w-[16rem] max-w-[24rem] whitespace-pre-line',
  },
];

// ---------------------------------------------------------------- Specimen Criteria
// Stored in the request's collection_requirements row (backend CollectionLineItemsDto.SpecimenCriteria). Tumor types,
// histology and tissue site suggestions and certifications are the earlier form's lists; this form answers Yes/No only
// and offers "Any" as an exclusive certification choice (backend CollectionRequirementOptions.CERTIFICATION_ANY).

export const SPECIMEN_TEXT_MAX = 200;
export const CERTIFICATION_ANY = 'ANY';

export const SPECIMEN_CERTIFICATION_OPTIONS = [
  { value: CERTIFICATION_ANY, label: 'Any' },
  ...CERTIFICATION_OPTIONS.filter((o) => o.value !== CERTIFICATION_NOT_APPLICABLE),
];

/** Defaults of a new form. */
export const emptySpecimenCriteria = () => ({
  exUsAcceptable: 'YES',
  histology: 'Any',
  collectedWithinLast: '',
  collectedWithinUnit: 'YEARS',
  primaryTissueSiteRequired: 'NO',
  primaryTissueSite: '',
  tumorType: 'ANY',
  normalAdjacentRequired: 'NO',
  metastaticSiteRequired: 'NO',
  supplierCertifications: [CERTIFICATION_ANY],
});

/** Keeps only digits, so minus signs, decimals and letters can't be typed into a whole-number field. */
export const digitsOnly = (value) => String(value ?? '').replace(/\D/g, '');

/** Field errors of Specimen Criteria ({ collectedWithinLast?, primaryTissueSite?, supplierCertifications?, … }). */
export function validateSpecimenCriteria(s) {
  const errors = {};
  const yesNo = (field) => {
    if (!YES_NO.some((o) => o.value === s[field])) errors[field] = 'Please choose Yes or No';
  };
  yesNo('exUsAcceptable');
  if (String(s.histology ?? '').trim().length > SPECIMEN_TEXT_MAX) errors.histology = 'Keep this under 200 characters';

  if (!TIME_UNITS.some((u) => u.value === s.collectedWithinUnit)) errors.collectedWithinUnit = 'Choose a unit';
  const within = String(s.collectedWithinLast ?? '').trim();
  if (within) {
    const limit = TIME_UNIT_LIMITS[s.collectedWithinUnit];
    if (within.startsWith('-')) errors.collectedWithinLast = 'Can’t be negative';
    else if (!/^\d+$/.test(within)) errors.collectedWithinLast = 'Enter a whole number';
    else if (limit && Number(within) > limit) errors.collectedWithinLast = `Can’t be more than ${limit}`;
  }

  yesNo('primaryTissueSiteRequired');
  if (s.primaryTissueSiteRequired === 'YES') {
    const site = String(s.primaryTissueSite ?? '').trim();
    if (!site) errors.primaryTissueSite = 'Please enter the primary tissue site';
    else if (site.length > SPECIMEN_TEXT_MAX) errors.primaryTissueSite = 'Keep this under 200 characters';
  }
  if (!TUMOR_TYPE_OPTIONS.some((o) => o.value === s.tumorType)) errors.tumorType = 'Please choose a tumor type';
  yesNo('normalAdjacentRequired');
  yesNo('metastaticSiteRequired');

  const certs = Array.isArray(s.supplierCertifications) ? s.supplierCertifications : [];
  if (certs.length === 0) errors.supplierCertifications = 'Choose at least one certification, or Any';
  else if (certs.length > 1 && certs.includes(CERTIFICATION_ANY)) {
    errors.supplierCertifications = '“Any” can’t be combined with other certifications';
  } else if (!certs.every((c) => SPECIMEN_CERTIFICATION_OPTIONS.some((o) => o.value === c))) {
    errors.supplierCertifications = 'Choose from the listed certifications';
  }
  return errors;
}

/** Specimen Criteria as the backend expects them (CollectionLineItemsDto.SpecimenCriteria). */
export function toSpecimenPayload(s) {
  const text = (v) => String(v ?? '').trim() || null;
  const within = String(s.collectedWithinLast ?? '').trim();
  return {
    exUsAcceptable: s.exUsAcceptable,
    histology: text(s.histology),
    collectedWithinLast: within === '' ? null : Number(within),
    collectedWithinUnit: s.collectedWithinUnit,
    primaryTissueSiteRequired: s.primaryTissueSiteRequired,
    primaryTissueSite: s.primaryTissueSiteRequired === 'YES' ? text(s.primaryTissueSite) : null,
    tumorType: s.tumorType,
    normalAdjacentRequired: s.normalAdjacentRequired,
    metastaticSiteRequired: s.metastaticSiteRequired,
    supplierCertifications: [...new Set(s.supplierCertifications)],
  };
}

/** Server field path → Specimen Criteria field, e.g. "specimen.primaryTissueSite" → "primaryTissueSite". */
export const parseSpecimenPath = (path) => (/^specimen\.(\w+)/.exec(path) ?? [])[1] ?? null;

// ---- read-only display of saved Specimen Criteria

const CERTIFICATION_LABELS = [...SPECIMEN_CERTIFICATION_OPTIONS, ...CERTIFICATION_OPTIONS];

/** "Last 5 years", or "Any time" when no period was saved. */
export function formatCollectedWithin(s) {
  const n = s?.collectedWithinLast;
  if (n === null || n === undefined || n === '') return 'Any time';
  return `Last ${n} ${optionLabel(TIME_UNITS, s.collectedWithinUnit).toLowerCase()}`;
}

/** Display columns of saved Specimen Criteria, in form order. `value(specimen)` is '' when nothing was saved. */
export const SPECIMEN_COLUMNS = [
  { key: 'exUsAcceptable', label: 'Ex-US Specimens Acceptable', value: (s) => optionLabel(YES_NO, s.exUsAcceptable) },
  { key: 'histology', label: 'Histology', value: (s) => s.histology ?? '' },
  { key: 'collectedWithin', label: 'Specimen Collected Within', value: (s) => formatCollectedWithin(s) },
  {
    key: 'primaryTissueSiteRequired',
    label: 'Primary Tissue Site Required',
    value: (s) => optionLabel(YES_NO, s.primaryTissueSiteRequired),
  },
  { key: 'primaryTissueSite', label: 'Primary Tissue Site', value: (s) => s.primaryTissueSite ?? '' },
  { key: 'tumorType', label: 'Tumor Type', value: (s) => optionLabel(TUMOR_TYPE_OPTIONS, s.tumorType) },
  {
    key: 'normalAdjacentRequired',
    label: 'Primary Tissue Normal Adjacent Required',
    value: (s) => optionLabel(YES_NO, s.normalAdjacentRequired),
  },
  {
    key: 'metastaticSiteRequired',
    label: 'Metastatic Site Required',
    value: (s) => optionLabel(YES_NO, s.metastaticSiteRequired),
  },
  {
    key: 'supplierCertifications',
    label: 'Supplier Certifications',
    value: (s) => (s.supplierCertifications ?? []).map((c) => optionLabel(CERTIFICATION_LABELS, c)).join(', '),
  },
];

// ---------------------------------------------------------------- Data Criteria › Annotation Data
// What the annotations must cover (backend CollectionLineItemsDto.DataCriteria), stored in the request's
// collection_requirements row. Annotation requirements, not identifiable patient records. Every field is optional.

export const DATA_LIMITS = { diagnosis: 200, patientGender: 100, patientAge: 150, specimenAdditionalInfo: 10000 };

// Same character rules as the backend's @Pattern on DataCriteria
const DIAGNOSIS_PATTERN = /^[\p{L}\p{M}\p{N} .,'()/&+:;%#-]*$/u;
const GENDER_PATTERN = /^[\p{L}\p{M} .,'()/-]*$/u;

/** Defaults of a new form: nothing entered. */
export const emptyDataCriteria = () => ({ diagnosis: '', patientAge: '', patientGender: '', specimenAdditionalInfo: '' });

/** Field errors of Data Criteria ({ diagnosis?, patientAge?, patientGender?, specimenAdditionalInfo? }). */
export function validateDataCriteria(d) {
  const errors = {};
  const diagnosis = String(d.diagnosis ?? '').trim();
  if (diagnosis.length > DATA_LIMITS.diagnosis) errors.diagnosis = 'Keep this under 200 characters';
  else if (!DIAGNOSIS_PATTERN.test(diagnosis)) errors.diagnosis = 'Use letters, numbers, spaces and common punctuation only';

  const age = String(d.patientAge ?? '').trim();
  if (age) {
    if (age.startsWith('-')) errors.patientAge = 'Age can’t be negative';
    else if (!/^\d+$/.test(age)) errors.patientAge = 'Enter a whole number';
    else if (Number(age) > DATA_LIMITS.patientAge) errors.patientAge = `Can’t be more than ${DATA_LIMITS.patientAge}`;
  }

  const gender = String(d.patientGender ?? '').trim();
  if (gender.length > DATA_LIMITS.patientGender) errors.patientGender = 'Keep this under 100 characters';
  else if (!GENDER_PATTERN.test(gender)) errors.patientGender = 'Use letters, spaces and common punctuation only';

  if (String(d.specimenAdditionalInfo ?? '').trim().length > DATA_LIMITS.specimenAdditionalInfo) {
    errors.specimenAdditionalInfo = 'Keep this under 10,000 characters';
  }
  return errors;
}

/** Data Criteria as the backend expects them; empty fields are sent as null. */
export function toDataPayload(d) {
  const text = (v) => String(v ?? '').trim() || null;
  const age = String(d.patientAge ?? '').trim();
  return {
    diagnosis: text(d.diagnosis),
    patientAge: age === '' ? null : Number(age),
    patientGender: text(d.patientGender),
    specimenAdditionalInfo: text(d.specimenAdditionalInfo),
  };
}

/** Server field path → Data Criteria field, e.g. "data.patientAge" → "patientAge". */
export const parseDataPath = (path) => (/^data\.(\w+)$/.exec(path) ?? [])[1] ?? null;

/** Display columns of saved Data Criteria, in form order. `value(data)` is '' when nothing was saved. */
export const DATA_COLUMNS = [
  { key: 'diagnosis', label: 'Diagnosis', value: (d) => d.diagnosis ?? '' },
  { key: 'patientAge', label: 'Patient Age', value: (d) => (d.patientAge ?? '') === '' ? '' : String(d.patientAge) },
  { key: 'patientGender', label: 'Patient Gender', value: (d) => d.patientGender ?? '' },
  {
    key: 'specimenAdditionalInfo',
    label: 'Specimen Additional Info',
    value: (d) => d.specimenAdditionalInfo ?? '',
    cellClassName: 'min-w-[16rem] max-w-[24rem] whitespace-pre-line',
  },
];
