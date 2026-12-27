// Proposal form: option labels, pricing preview and validation. Codes must match ProposalOptions.java.
// The server recalculates and re-validates everything; what is computed here is only the live preview.

export const PROPOSAL_TYPES = [
  { value: 'ESTIMATE', label: 'Estimate', hint: 'for budget and discussion purposes only' },
  { value: 'SOW', label: 'SOW', hint: 'proposal is complete and available for purchase' },
];

export const TURNAROUND_UNITS = [
  { value: 'HOURS', label: 'Hours' },
  { value: 'DAYS', label: 'Days' },
  { value: 'BUSINESS_DAYS', label: 'Business Days' },
  { value: 'WEEKS', label: 'Weeks' },
  { value: 'MONTHS', label: 'Months' },
];

export const YES_NO = [
  { value: 'YES', label: 'Yes' },
  { value: 'NO', label: 'No' },
];

export const OTHER = 'OTHER';
export const ICF_ATTACHED = 'ATTACHED_TO_SOW';
export const CONSENT_WAIVER = 'IRB_CONSENT_WAIVER';

/**
 * The eleven Human Biological Samples Questionnaire questions, in order. `multiple` questions are checkbox groups
 * (at least one), the rest radio groups (exactly one). Nothing is preselected.
 */
export const QUESTIONS = [
  {
    name: 'consentStatuses',
    title: 'Consent Status',
    text: 'Please indicate all relevant consent statuses for the samples offered.',
    multiple: true,
    options: [
      { value: 'FULL_CONSENT', label: 'Fully consented for research by the donor' },
      { value: 'NO_CONSENT', label: 'No consent for research by the donor' },
      { value: 'NEXT_OF_KIN_CONSENT', label: 'Next-of-kin consent for research (e.g. post-mortem material)' },
      { value: 'UNKNOWN', label: 'Unknown consent status' },
    ],
  },
  {
    name: 'icfProvision',
    title: 'Informed Consent Form (ICF)',
    text: 'Please provide a copy of the Informed Consent Form (“ICF”) Template(s) relevant to the sample(s) being offered.',
    options: [
      { value: ICF_ATTACHED, label: 'The relevant ICF template(s) have been attached to the SOW' },
      { value: 'PROVIDED_IN_RFI', label: 'The relevant ICF template(s) have been provided as part of the HBS RFI' },
      { value: 'NOT_ATTACHED', label: 'No, the ICF templates will not be attached' },
    ],
  },
  {
    name: 'usageRestricted',
    title: 'Restrictions on Sample Usage',
    text: 'Are there any restrictions on the use of samples (e.g. related to genetic research, use in animals or derivation of cell lines)?',
    options: YES_NO,
  },
  {
    name: 'ethicalApprovals',
    title: 'Ethical Approval',
    text: 'Ethical approval for the collection and usage. Please indicate all relevant options for the samples offered.',
    multiple: true,
    otherField: 'ethicalApprovalOther',
    otherLabel: 'Other ethical approval',
    options: [
      { value: 'IRB_APPROVED', label: 'IRB / EC approval in place for the collection and research' },
      { value: CONSENT_WAIVER, label: 'Waiver of consent for research by IRB' },
      { value: 'NO_IRB', label: 'No IRB / EC approval' },
      { value: 'UNKNOWN', label: 'Unknown approval status' },
      { value: 'CLIENT_IRB_REQUIRED', label: 'Independent IRB/EC approval required by Client? (Country specific requirements)' },
      { value: OTHER, label: 'Other' },
    ],
  },
  {
    name: 'collectionCountries',
    title: 'Country of Sample Collection',
    text: 'Please indicate all countries relevant to the samples offered.',
    multiple: true,
    columns: true,
    otherField: 'collectionCountriesOther',
    otherLabel: 'Other countries',
    options: [
      { value: 'US', label: 'USA' },
      { value: 'GB', label: 'UK' },
      { value: 'DE', label: 'Germany' },
      { value: 'FR', label: 'France' },
      { value: 'SE', label: 'Sweden' },
      { value: 'CA', label: 'Canada' },
      { value: 'RU', label: 'Russia' },
      { value: 'UA', label: 'Ukraine' },
      { value: 'IN', label: 'India' },
      { value: 'CN', label: 'China' },
      { value: OTHER, label: 'Other' },
    ],
  },
  {
    name: 'donorAgeCategories',
    title: 'Age Category of Donors',
    text: 'Please indicate all applicable age categories.',
    multiple: true,
    options: [
      { value: 'ADULT', label: 'Adult (18+)' },
      { value: 'ELDERLY', label: 'Elderly / Old Age / Senior Adults (≥65 years)' },
      { value: 'CHILD', label: 'Child (<18 years)' },
      { value: 'NEONATAL', label: 'Neo-natal (<28 days)' },
      { value: 'FETAL_HESC', label: 'Fetal/hESC' },
      { value: 'UNKNOWN', label: 'Unknown age category' },
    ],
  },
  {
    name: 'postMortem',
    title: 'Post-Mortem Samples',
    text: 'Are the samples post-mortem samples?',
    options: [
      { value: 'YES', label: 'Yes' },
      { value: 'NO', label: 'No' },
      { value: 'BOTH', label: 'Collection contains both' },
      { value: 'UNKNOWN', label: 'Unknown' },
    ],
  },
  {
    name: 'healthState',
    title: 'Disease / Health State of Donors',
    text: 'Please indicate all relevant health states for the samples offered.',
    options: [
      { value: 'DISEASED', label: 'Diseased (patient)' },
      { value: 'HEALTHY', label: 'Healthy' },
      { value: 'BOTH', label: 'Collection contains both' },
      { value: 'UNKNOWN', label: 'Unknown disease state' },
    ],
  },
  {
    name: 'vulnerablePopulation',
    title: 'Vulnerable Population',
    text: 'Is any donor from a vulnerable population (e.g. prisoner, intellectual disability, etc.)?',
    options: [
      { value: 'YES', label: 'Yes' },
      { value: 'NO', label: 'No' },
      { value: 'UNKNOWN', label: 'Unknown' },
    ],
  },
  {
    name: 'pathogenTesting',
    title: 'Pathogen Testing',
    text: 'Have the samples been tested against HIV 1/2, Hep B, Hep C or other common pathogens?',
    options: [
      { value: 'TESTED_NEGATIVE', label: 'Yes - negative' },
      { value: 'TESTED_POSITIVE', label: 'Yes - positive for one or more' },
      { value: 'NOT_TESTED', label: 'No' },
    ],
  },
  {
    name: 'anonymization',
    title: 'Sample Anonymization',
    text:
      'Are samples fully anonymized (i.e. the Human Biological Sample does not contain any direct or quasi personal identifiers or any code to an existing key that could allow re-identification of the donor) or coded (i.e. identifiable and/or traceable links to the donors have been replaced by a code, the key to which is kept confidential by the Supplier in a secure and protected manner and will not be disclosed to the client)?',
    otherField: 'anonymizationOther',
    otherLabel: 'Please explain',
    otherMultiline: true,
    options: [
      { value: 'ANONYMISED', label: 'Fully Anonymised' },
      { value: 'CODED', label: 'Coded / Pseudonymized' },
      { value: 'BOTH', label: 'Collection contains both types' },
      { value: OTHER, label: 'Other' },
    ],
  },
];

export const LIMITS = { lineItems: 100, title: 200, description: 5000, message: 20000, longText: 5000, otherText: 500 };

// ---------------------------------------------------------------------------------------------------------------
// Money: exact decimal arithmetic on BigInt, same steps and HALF_UP rounding as ProposalPricing.java
// ---------------------------------------------------------------------------------------------------------------

const DECIMAL = /^\s*(\d*)(?:\.(\d*))?\s*$/;

/** Number of decimals the currency uses (USD 2, JPY 0). */
export function minorUnits(currency) {
  try {
    return new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits;
  } catch {
    return 2;
  }
}

/** A non-negative decimal string as a BigInt with `scale` decimals (half-up), or null if it isn't one. */
function toUnits(value, scale) {
  const m = DECIMAL.exec(String(value ?? ''));
  if (!m || (m[1] === '' && (m[2] ?? '') === '')) return null;
  const frac = m[2] ?? '';
  let units = BigInt((m[1] || '0') + frac.padEnd(scale, '0').slice(0, scale));
  if (frac.length > scale && Number(frac[scale]) >= 5) units += 1n;
  return units;
}

const pow10 = (n) => 10n ** BigInt(n);
const roundDiv = (n, d) => {
  const q = n / d;
  return (n % d) * 2n >= d ? q + 1n : q;
};

function unitsToString(units, scale) {
  if (scale === 0) return units.toString();
  const s = units.toString().padStart(scale + 1, '0');
  return `${s.slice(0, -scale)}.${s.slice(-scale)}`;
}

/** Number of decimals typed, or Infinity when it isn't a plain non-negative decimal. */
export function decimalsOf(value) {
  const m = DECIMAL.exec(String(value ?? ''));
  if (!m || (m[1] === '' && (m[2] ?? '') === '')) return Infinity;
  return (m[2] ?? '').replace(/0+$/, '').length;
}

export const isBlank = (v) => String(v ?? '').trim() === '';
export const isNumberLike = (v) => /^\s*-?\d*\.?\d*\s*$/.test(String(v ?? '')) && /\d/.test(String(v ?? ''));

/**
 * Live pricing preview. Values that are blank or invalid count as zero, as on the server for drafts.
 * Returns decimal strings: { lines: [{ netPrice, netSubtotal }], netSubtotal, shipping, tax, total, fee, payout }.
 */
export function calculatePricing(values, feePercent) {
  const currency = values.currency || 'USD';
  const minor = minorUnits(currency);
  const nonNeg = (u) => (u == null || u < 0n ? 0n : u);
  let discount = nonNeg(toUnits(values.discountPercent, 2));
  if (discount > 10000n) discount = 0n;
  const factor = 10000n - discount; // (1 − d/100) with 4 decimals

  const lines = (values.lineItems ?? []).map((item) => {
    const base = nonNeg(toUnits(item.basePrice, 4));
    const qty = nonNeg(toUnits(item.quantity, 3));
    const netPrice = roundDiv(base * factor, pow10(8 - minor));
    const netSubtotal = roundDiv(qty * netPrice, 1000n);
    return { netPrice, netSubtotal };
  });
  const netSubtotal = lines.reduce((sum, l) => sum + l.netSubtotal, 0n);
  const shipping = values.freeShipping ? 0n : nonNeg(toUnits(values.shippingCost, minor));
  const tax = nonNeg(toUnits(values.taxAmount, minor));
  const total = netSubtotal + shipping + tax;
  const fee = roundDiv(netSubtotal * nonNeg(toUnits(feePercent ?? 0, 2)), 10000n);
  const str = (u) => unitsToString(u, minor);
  return {
    currency,
    lines: lines.map((l) => ({ netPrice: str(l.netPrice), netSubtotal: str(l.netSubtotal) })),
    netSubtotal: str(netSubtotal),
    shipping: str(shipping),
    tax: str(tax),
    total: str(total),
    fee: str(fee),
    payout: str(total - fee),
  };
}

/** "US$1,234.50" style. Accepts decimal strings so large amounts keep every digit. */
export function formatMoney(amount, currency = 'USD') {
  try {
    return new Intl.NumberFormat('en-GB', { style: 'currency', currency }).format(amount ?? 0);
  } catch {
    return `${currency} ${amount ?? 0}`;
  }
}

/** "$ - USD" for the currency dropdown. */
export function currencyLabel(code) {
  try {
    const symbol = new Intl.NumberFormat('en', { style: 'currency', currency: code, currencyDisplay: 'narrowSymbol' })
      .formatToParts(0)
      .find((p) => p.type === 'currency')?.value;
    return `${symbol ?? code} - ${code}`;
  } catch {
    return code;
  }
}

export function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** Today's date in the user's own time zone, as YYYY-MM-DD. */
export function localToday() {
  const now = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

// ---------------------------------------------------------------------------------------------------------------
// Form values <-> API
// ---------------------------------------------------------------------------------------------------------------

export const emptyLineItem = () => ({ title: '', description: '', quantity: '1.0', basePrice: '0.0' });

const emptyQuestionnaire = () => ({
  consentStatuses: [],
  icfProvision: '',
  usageRestricted: '',
  restrictionsOfUse: '',
  ethicalApprovals: [],
  ethicalApprovalOther: '',
  collectionCountries: [],
  collectionCountriesOther: '',
  donorAgeCategories: [],
  postMortem: '',
  healthState: '',
  vulnerablePopulation: '',
  pathogenTesting: '',
  anonymization: '',
  anonymizationOther: '',
});

export const taxCategoryLabel = (t) => `${t.name} (${t.code})`;
export const legalEntityLabel = (e) => {
  const a = e.billingAddress ?? {};
  return [e.legalName, [a.street, a.city, a.country].filter(Boolean).join(', ')].filter(Boolean).join(' — ');
};

const str = (v) => (v == null ? '' : String(v));

/** Form values for a new proposal (no `saved`) or for a saved one (the API response). */
export function toFormValues(saved, options) {
  if (!saved) {
    return {
      requestId: '',
      proposalType: '',
      taxCategory: '',
      currency: 'USD',
      lineItems: [emptyLineItem()],
      shippingCost: '0.0',
      freeShipping: false,
      taxAmount: '0.0',
      discountPercent: '0',
      message: '',
      shippingAddressKey: '',
      legalEntity: '',
      shipsToClient: '',
      turnaroundMin: '0',
      turnaroundMax: '0',
      turnaroundUnit: '',
      noExpiration: false,
      expirationDate: '',
      questionnaire: emptyQuestionnaire(),
    };
  }
  const tax = options?.taxCategories?.find((t) => t.id === saved.taxCategoryId);
  const entity = options?.legalEntities?.find((e) => e.id === saved.legalEntityId);
  const q = saved.questionnaire ?? {};
  return {
    requestId: str(saved.requestId),
    proposalType: str(saved.proposalType),
    taxCategory: tax ? taxCategoryLabel(tax) : '',
    currency: saved.currency || 'USD',
    lineItems: saved.lineItems?.length
      ? saved.lineItems.map((l) => ({
          title: str(l.title),
          description: str(l.description),
          quantity: str(l.quantity),
          basePrice: str(l.basePrice),
          requestLineItem: l.requestLineItem ?? null,
        }))
      : [emptyLineItem()],
    shippingCost: str(saved.shippingCost),
    freeShipping: Boolean(saved.freeShipping),
    taxAmount: str(saved.taxAmount),
    discountPercent: str(saved.discountPercent),
    message: str(saved.message),
    shippingAddressKey: str(saved.shippingAddressKey),
    legalEntity: entity ? legalEntityLabel(entity) : '',
    shipsToClient: saved.shipsToClient == null ? '' : saved.shipsToClient ? 'YES' : 'NO',
    turnaroundMin: str(saved.turnaroundMin),
    turnaroundMax: str(saved.turnaroundMax),
    turnaroundUnit: str(saved.turnaroundUnit),
    noExpiration: Boolean(saved.noExpiration),
    expirationDate: str(saved.expirationDate),
    questionnaire: {
      ...emptyQuestionnaire(),
      ...Object.fromEntries(Object.entries(q).map(([k, v]) => [k, Array.isArray(v) ? v : str(v)])),
    },
  };
}

const num = (v) => (isBlank(v) || !isNumberLike(v) ? null : Number(String(v).trim()));
const text = (v) => (isBlank(v) ? null : String(v).trim());
const list = (v) => (Array.isArray(v) ? v : v ? [v] : []);

/**
 * API body. Labels picked in the searchable fields are turned back into ids. No calculated amount is sent here; a
 * proposal quoting a request's lines adds its line totals and total (see withCalculatedTotals) for the server to check.
 */
export function toPayload(values, options) {
  const tax = options?.taxCategories?.find((t) => taxCategoryLabel(t) === String(values.taxCategory ?? '').trim());
  const entity = options?.legalEntities?.find((e) => legalEntityLabel(e) === String(values.legalEntity ?? '').trim());
  const q = values.questionnaire;
  return {
    requestId: values.requestId ? Number(values.requestId) : null,
    proposalType: values.proposalType || null,
    taxCategoryId: tax?.id ?? null,
    currency: values.currency || 'USD',
    lineItems: values.lineItems.map((l) => ({
      title: text(l.title),
      description: text(l.description),
      quantity: num(l.quantity),
      basePrice: num(l.basePrice),
      // Line number of the request line this line quotes (Request page › Create Proposal), or null
      requestLineItem: l.requestLineItem ?? null,
    })),
    shippingCost: values.freeShipping ? 0 : num(values.shippingCost),
    freeShipping: Boolean(values.freeShipping),
    taxAmount: num(values.taxAmount),
    discountPercent: num(values.discountPercent),
    message: text(values.message),
    shippingAddressKey: values.shippingAddressKey || null,
    legalEntityId: entity?.id ?? null,
    shipsToClient: values.shipsToClient === 'YES' ? true : values.shipsToClient === 'NO' ? false : null,
    turnaroundMin: num(values.turnaroundMin),
    turnaroundMax: num(values.turnaroundMax),
    turnaroundUnit: values.turnaroundUnit || null,
    noExpiration: Boolean(values.noExpiration),
    expirationDate: values.noExpiration ? null : values.expirationDate || null,
    questionnaire: {
      consentStatuses: list(q.consentStatuses),
      icfProvision: q.icfProvision || null,
      usageRestricted: q.usageRestricted || null,
      restrictionsOfUse: text(q.restrictionsOfUse),
      ethicalApprovals: list(q.ethicalApprovals),
      ethicalApprovalOther: list(q.ethicalApprovals).includes(OTHER) ? text(q.ethicalApprovalOther) : null,
      collectionCountries: list(q.collectionCountries),
      collectionCountriesOther: list(q.collectionCountries).includes(OTHER) ? text(q.collectionCountriesOther) : null,
      donorAgeCategories: list(q.donorAgeCategories),
      postMortem: q.postMortem || null,
      healthState: q.healthState || null,
      vulnerablePopulation: q.vulnerablePopulation || null,
      pathogenTesting: q.pathogenTesting || null,
      anonymization: q.anonymization || null,
      anonymizationOther: q.anonymization === OTHER ? text(q.anonymizationOther) : null,
    },
  };
}

/** Whether any line quotes a request line: those lines are fixed to the request's own lines. */
export const quotesRequestLines = (values) => (values.lineItems ?? []).some((l) => l.requestLineItem != null);

/**
 * Adds the calculated Line Totals and Total Proposal Amount to `payload`, so the server checks them against its own
 * calculation before saving (Line Total = Quantity × Unit Price; Total = sum of the line totals plus any shipping and
 * tax entered). `pricing` is calculatePricing() of the same values. Only complete lines carry a total.
 */
export function withCalculatedTotals(payload, values, pricing) {
  const complete = values.lineItems.every((l) => !isBlank(l.quantity) && !isBlank(l.basePrice));
  return {
    ...payload,
    lineItems: payload.lineItems.map((line, i) => ({
      ...line,
      lineTotal: !isBlank(values.lineItems[i]?.quantity) && !isBlank(values.lineItems[i]?.basePrice)
        ? pricing.lines[i]?.netSubtotal ?? null
        : null,
    })),
    totalAmount: complete ? pricing.total : null,
  };
}

/** Server error keys → form field names (the searchable fields hold labels, not ids). */
export function toFormPath(field) {
  const path = String(field).replace(/\[(\d+)\]/g, '.$1');
  if (path === 'taxCategoryId') return 'taxCategory';
  if (path === 'legalEntityId') return 'legalEntity';
  return path;
}

// ---------------------------------------------------------------------------------------------------------------
// Validation (same rules as ProposalService). Returns { fieldPath: message }.
// ---------------------------------------------------------------------------------------------------------------

function checkAmount(errors, path, value, minor, required, requiredMessage) {
  if (isBlank(value)) {
    if (required) errors[path] = requiredMessage;
    return;
  }
  if (!isNumberLike(value)) errors[path] = 'Enter a number';
  else if (Number(value) < 0) errors[path] = 'Can’t be negative';
  else if (Number(value) >= 1e9) errors[path] = 'Must be less than 1,000,000,000';
  else if (decimalsOf(value) > minor) errors[path] = minor === 0 ? 'This currency has no decimal places' : `Use at most ${minor} decimal places`;
}

function checkTurnaround(errors, path, value, submitting, requiredMessage) {
  if (isBlank(value)) {
    if (submitting) errors[path] = requiredMessage;
    return;
  }
  const n = Number(value);
  if (!Number.isInteger(n)) errors[path] = 'Enter a whole number';
  else if (n < 0) errors[path] = 'Can’t be negative';
  else if (n > 100000) errors[path] = 'Can be at most 100,000';
}

/**
 * `submitting` adds the mandatory-field checks; drafts only get the format checks.
 * `context` = { options, attachments, requestIds }.
 */
export function validateProposal(values, submitting, context = {}) {
  const errors = {};
  const { options, attachments = [] } = context;
  const minor = minorUnits(values.currency || 'USD');

  if (submitting && !values.proposalType) errors.proposalType = 'Choose a proposal type';

  const taxCategories = options?.taxCategories ?? [];
  if (!isBlank(values.taxCategory)) {
    if (!taxCategories.some((t) => taxCategoryLabel(t) === values.taxCategory.trim())) {
      errors.taxCategory = 'Choose a tax category from the list';
    }
  } else if (submitting && taxCategories.length > 0) {
    errors.taxCategory = 'Choose a tax category';
  }

  if (!isBlank(values.legalEntity)
    && !(options?.legalEntities ?? []).some((e) => legalEntityLabel(e) === values.legalEntity.trim())) {
    errors.legalEntity = 'Choose a legal entity from the list';
  }

  values.lineItems.forEach((item, i) => {
    const p = `lineItems.${i}.`;
    // A line quoting a request line keeps the request's own product type and description (read-only, may be empty)
    const quoted = item.requestLineItem != null;
    if (!quoted) {
      if (submitting && isBlank(item.title)) errors[`${p}title`] = 'Enter a title';
      else if (String(item.title ?? '').length > LIMITS.title) errors[`${p}title`] = 'Keep the title under 200 characters';
      if (submitting && isBlank(item.description)) errors[`${p}description`] = 'Enter a description';
      else if (String(item.description ?? '').length > LIMITS.description) errors[`${p}description`] = 'Keep the description under 5,000 characters';
    }

    if (isBlank(item.quantity)) {
      if (submitting) errors[`${p}quantity`] = 'Enter a quantity';
    } else if (!isNumberLike(item.quantity)) errors[`${p}quantity`] = 'Enter a number';
    else if (Number(item.quantity) <= 0) errors[`${p}quantity`] = 'Quantity must be greater than 0';
    else if (Number(item.quantity) > 1e6) errors[`${p}quantity`] = 'Quantity can be at most 1,000,000';
    else if (decimalsOf(item.quantity) > 3) errors[`${p}quantity`] = 'Use at most 3 decimal places';
    else if (quoted && !/^\s*\d+(\.0*)?\s*$/.test(String(item.quantity))) errors[`${p}quantity`] = 'Enter a positive whole number';

    checkAmount(errors, `${p}basePrice`, item.basePrice, minor, submitting, quoted ? 'Enter a unit price' : 'Enter a base price');
  });

  if (!isBlank(values.discountPercent)) {
    const d = Number(values.discountPercent);
    if (!isNumberLike(values.discountPercent) || d < 0 || d > 100) errors.discountPercent = 'Discount must be between 0 and 100%';
    else if (decimalsOf(values.discountPercent) > 2) errors.discountPercent = 'Use at most 2 decimal places';
  }
  if (!values.freeShipping) checkAmount(errors, 'shippingCost', values.shippingCost, minor, false);
  checkAmount(errors, 'taxAmount', values.taxAmount, minor, false);
  if (String(values.message ?? '').length > LIMITS.message) errors.message = 'Keep the message under 20,000 characters';

  checkTurnaround(errors, 'turnaroundMin', values.turnaroundMin, submitting, 'Enter the minimum turnaround');
  checkTurnaround(errors, 'turnaroundMax', values.turnaroundMax, submitting, 'Enter the maximum turnaround');
  if (!errors.turnaroundMin && !errors.turnaroundMax && !isBlank(values.turnaroundMin) && !isBlank(values.turnaroundMax)
    && Number(values.turnaroundMax) < Number(values.turnaroundMin)) {
    errors.turnaroundMax = 'Maximum can’t be less than the minimum';
  }
  if (submitting && !values.turnaroundUnit) errors.turnaroundUnit = 'Choose the units';

  if (!values.noExpiration && submitting) {
    if (!values.expirationDate) errors.expirationDate = 'Choose an expiration date, or tick “This proposal does not expire”';
    else if (values.expirationDate < localToday()) errors.expirationDate = 'The expiration date can’t be in the past';
  }

  const q = values.questionnaire;
  if (submitting) {
    QUESTIONS.forEach(({ name, multiple }) => {
      const answered = multiple ? list(q[name]).length > 0 : Boolean(q[name]);
      if (!answered) errors[`questionnaire.${name}`] = multiple ? 'Select at least one option' : 'Select an option';
    });
    const waiver = list(q.ethicalApprovals).includes(CONSENT_WAIVER);
    if ((q.usageRestricted === 'YES' || waiver) && isBlank(q.restrictionsOfUse)) {
      errors['questionnaire.restrictionsOfUse'] = q.usageRestricted === 'YES'
        ? 'Describe the restrictions of use'
        : 'List the restrictions of use that come with the consent waiver';
    }
    if (list(q.ethicalApprovals).includes(OTHER) && isBlank(q.ethicalApprovalOther)) {
      errors['questionnaire.ethicalApprovalOther'] = 'Describe the other ethical approval';
    }
    if (list(q.collectionCountries).includes(OTHER) && isBlank(q.collectionCountriesOther)) {
      errors['questionnaire.collectionCountriesOther'] = 'Enter the other countries';
    }
    if (q.anonymization === OTHER && isBlank(q.anonymizationOther)) {
      errors['questionnaire.anonymizationOther'] = 'Explain how the samples are anonymised';
    }
    if (q.icfProvision === ICF_ATTACHED && !attachments.some((a) => a.icfTemplate)) {
      errors['questionnaire.icfProvision'] =
        'Upload the ICF template(s) under Upload Supplemental Files and mark them as ICF templates';
    }
  }
  if (String(q.restrictionsOfUse ?? '').length > LIMITS.longText) errors['questionnaire.restrictionsOfUse'] = 'Keep this under 5,000 characters';
  if (String(q.anonymizationOther ?? '').length > LIMITS.longText) errors['questionnaire.anonymizationOther'] = 'Keep this under 5,000 characters';
  if (String(q.ethicalApprovalOther ?? '').length > LIMITS.otherText) errors['questionnaire.ethicalApprovalOther'] = 'Keep this under 500 characters';
  if (String(q.collectionCountriesOther ?? '').length > LIMITS.otherText) errors['questionnaire.collectionCountriesOther'] = 'Keep this under 500 characters';

  return errors;
}

/** Section of the form each field belongs to, so a section with errors can be opened. */
export function sectionOf(path) {
  if (path.startsWith('questionnaire.')) return 'questionnaire';
  if (/^(proposalType|taxCategory|requestId)$/.test(path)) return 'details';
  if (path === 'message') return 'description';
  if (/^(shippingAddressKey|legalEntity|shipsToClient)$/.test(path)) return 'addresses';
  if (/^(turnaround|expiration)/.test(path)) return 'timing';
  return 'pricing';
}
