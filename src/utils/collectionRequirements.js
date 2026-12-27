import { COUNTRIES } from './countries';

// Option lists of the Collection Requirements form. Closed lists must match
// backend CollectionRequirementOptions.java and the enums it uses; "searchable" lists are only suggestions.

export const TIME_UNITS = [
  { value: 'YEARS', label: 'Years' },
  { value: 'MONTHS', label: 'Months' },
  { value: 'DAYS', label: 'Days' },
];

// Largest value accepted per unit (about 150 years); same limits as CollectionRequirementService.checkRange
export const TIME_UNIT_LIMITS = { YEARS: 150, MONTHS: 1800, DAYS: 54750 };

export const YES_NO = [
  { value: 'YES', label: 'Yes' },
  { value: 'NO', label: 'No' },
];

export const YES_NO_NA = [...YES_NO, { value: 'NOT_APPLICABLE', label: 'Not applicable' }];

export const SEX_OPTIONS = [
  { value: 'ALL', label: 'All' },
  { value: 'MALE', label: 'Male' },
  { value: 'FEMALE', label: 'Female' },
  { value: 'OTHER', label: 'Other' },
];

export const ETHNICITY_OPTIONS = [
  { value: 'ANY', label: 'Any' },
  { value: 'HISPANIC_OR_LATINO', label: 'Hispanic or Latino' },
  { value: 'NOT_HISPANIC_OR_LATINO', label: 'Not Hispanic or Latino' },
  { value: 'UNKNOWN', label: 'Unknown / not reported' },
];

export const RACE_OPTIONS = [
  { value: 'ANY', label: 'Any' },
  { value: 'AMERICAN_INDIAN_OR_ALASKA_NATIVE', label: 'American Indian or Alaska Native' },
  { value: 'ASIAN', label: 'Asian' },
  { value: 'BLACK_OR_AFRICAN_AMERICAN', label: 'Black or African American' },
  { value: 'NATIVE_HAWAIIAN_OR_PACIFIC_ISLANDER', label: 'Native Hawaiian or Other Pacific Islander' },
  { value: 'WHITE', label: 'White' },
  { value: 'MULTIRACIAL', label: 'More than one race' },
  { value: 'UNKNOWN', label: 'Unknown / not reported' },
];

export const DISEASE_STAGE_OPTIONS = [
  { value: 'ANY', label: 'Any' },
  { value: 'STAGE_0', label: 'Stage 0' },
  { value: 'STAGE_I', label: 'Stage I' },
  { value: 'STAGE_II', label: 'Stage II' },
  { value: 'STAGE_III', label: 'Stage III' },
  { value: 'STAGE_IV', label: 'Stage IV' },
  { value: 'NOT_APPLICABLE', label: 'Not applicable' },
];

export const TUMOR_TYPE_OPTIONS = [
  { value: 'ANY', label: 'Any' },
  { value: 'PRIMARY', label: 'Primary' },
  { value: 'METASTATIC', label: 'Metastatic' },
  { value: 'RECURRENT', label: 'Recurrent' },
  { value: 'NORMAL', label: 'Normal (non-tumor)' },
  { value: 'NOT_APPLICABLE', label: 'Not applicable' },
];

export const CERTIFICATION_NOT_APPLICABLE = 'NOT_APPLICABLE';

export const CERTIFICATION_OPTIONS = [
  { value: 'CAP', label: 'CAP accredited' },
  { value: 'CLIA', label: 'CLIA certified' },
  { value: 'ISO_15189', label: 'ISO 15189' },
  { value: 'ISO_20387', label: 'ISO 20387 (biobanking)' },
  { value: 'ISO_9001', label: 'ISO 9001' },
  { value: 'GCP', label: 'GCP compliant' },
  { value: 'HIPAA', label: 'HIPAA compliant' },
  { value: CERTIFICATION_NOT_APPLICABLE, label: 'Not applicable' },
];

export const ANNOTATION_REQUIREMENTS = [
  { value: 'REQUIRED', label: 'Required' },
  { value: 'OPTIONAL', label: 'Optional' },
  { value: 'NOT_REQUIRED', label: 'Not required' },
];

export const ANNOTATION_CATEGORIES = [
  { value: 'PATIENT', label: 'Patient' },
  { value: 'SPECIMEN', label: 'Specimen' },
];

// Listed for every request; users can add custom fields next to these but not remove them.
export const STANDARD_ANNOTATIONS = {
  PATIENT: ['Diagnosis', 'Patient Age', 'Patient Gender'],
  SPECIMEN: [
    'Pathology Confirmed Diagnosis',
    'Stage (TNM)',
    'BioBank Received Date',
    'Surgery Date',
    'Country of Collection',
    'Tumor Percentage',
    'Necrosis Percentage',
  ],
};

export const MAX_CUSTOM_ANNOTATIONS = 30;
export const MAX_SPECIMENS = 50;
export const LONG_TEXT_MAX = 10000;

// Suggestions for the searchable fields. Users may type a value that isn't listed.
export const PRIMARY_DISEASE_SUGGESTIONS = [
  'Bladder Cancer',
  'Brain Cancer',
  'Breast Cancer',
  'Cervical Cancer',
  'Colorectal Cancer',
  'Esophageal Cancer',
  'Gastric (Stomach) Cancer',
  'Head and Neck Cancer',
  'Kidney (Renal) Cancer',
  'Leukemia',
  'Liver Cancer',
  'Lung and Trachea Cancer',
  'Lymphoma',
  'Melanoma',
  'Multiple Myeloma',
  'Ovarian Cancer',
  'Pancreatic Cancer',
  'Prostate Cancer',
  'Sarcoma',
  'Small Bowel / Small Intestine Cancer',
  'Thyroid Cancer',
  'Uterine Cancer',
  'Healthy / Normal Donor',
];

export const HISTOLOGY_SUGGESTIONS = [
  'Any',
  'Adenocarcinoma',
  'Squamous Cell Carcinoma',
  'Small Cell Carcinoma',
  'Large Cell Carcinoma',
  'Hepatocellular Carcinoma',
  'Invasive Ductal Carcinoma',
  'Invasive Lobular Carcinoma',
  'Papillary Carcinoma',
  'Urothelial Carcinoma',
  'Neuroendocrine Tumor',
  'Glioblastoma',
  'Melanoma',
  'Sarcoma',
  'Lymphoma',
];

export const TISSUE_SITE_SUGGESTIONS = [
  'Bladder',
  'Bone Marrow',
  'Brain',
  'Breast',
  'Cervix',
  'Colon',
  'Esophagus',
  'Head and Neck',
  'Kidney',
  'Liver',
  'Lung',
  'Lymph Node',
  'Ovary',
  'Pancreas',
  'Prostate',
  'Rectum',
  'Skin',
  'Small Intestine',
  'Stomach',
  'Thyroid',
  'Trachea',
  'Uterus',
];

export const SPECIMEN_TYPE_SUGGESTIONS = [
  'FFPE Block',
  'FFPE Slides (unstained)',
  'FFPE Curls / Scrolls',
  'H&E Slide',
  'Fresh Frozen Tissue',
  'Whole Blood - EDTA',
  'Whole Blood - Heparin',
  'Whole Blood - Citrate',
  'Serum',
  'Plasma - EDTA',
  'Plasma - Citrate',
  'PBMC',
  'Buffy Coat',
  'Bone Marrow Aspirate',
  'Urine',
  'Saliva',
  'Stool',
  'Cerebrospinal Fluid (CSF)',
  'DNA',
  'RNA',
  'Cell Lines',
];

export const COUNTRY_NAMES = COUNTRIES.map((c) => c.name);

export function optionLabel(options, value) {
  return options.find((o) => o.value === value)?.label ?? value ?? '';
}

function standardAnnotations() {
  return Object.entries(STANDARD_ANNOTATIONS).flatMap(([category, names]) =>
    names.map((fieldName) => ({ category, fieldName, requirement: 'OPTIONAL', custom: false })),
  );
}

export function emptySpecimen() {
  return { specimenType: '', quantityPerCase: '', notes: '' };
}

const str = (v) => (v === null || v === undefined ? '' : String(v));

/** Form values for a blank form (no requirements saved yet). Defaults are neutral choices, not example data. */
export function emptyFormValues() {
  return toFormValues(null);
}

/** Saved requirements (API shape) → react-hook-form values. All inputs hold strings. */
export function toFormValues(saved) {
  const p = saved?.patient ?? {};
  const s = saved?.specimen ?? {};
  const d = saved?.data ?? {};
  const sh = saved?.shipping ?? {};
  const ins = saved?.instructions ?? {};
  const t = saved?.terms ?? {};

  // Keep the standard fields first and always present, then any custom fields in saved order
  const savedAnnotations = Array.isArray(d.annotations) ? d.annotations : [];
  const annotations = standardAnnotations().map((std) => {
    const match = savedAnnotations.find(
      (a) => a.category === std.category && a.fieldName?.toLowerCase() === std.fieldName.toLowerCase(),
    );
    return match ? { ...std, requirement: match.requirement } : std;
  });
  savedAnnotations
    .filter((a) => a.custom)
    .forEach((a) => annotations.push({ category: a.category, fieldName: a.fieldName, requirement: a.requirement, custom: true }));

  return {
    patient: {
      minAge: str(p.minAge),
      maxAge: str(p.maxAge),
      ageUnit: p.ageUnit ?? 'YEARS',
      ethnicity: p.ethnicity ?? 'ANY',
      sex: p.sex ?? 'ALL',
      race: p.race ?? 'ANY',
      uniquePatientsRequired: p.uniquePatientsRequired ?? '',
      diseaseStage: p.diseaseStage ?? 'ANY',
      primaryDisease: str(p.primaryDisease),
      additionalInfo: str(p.additionalInfo),
    },
    specimen: {
      exUsAcceptable: s.exUsAcceptable ?? '',
      histology: str(s.histology),
      collectedWithinMin: str(s.collectedWithinMin),
      collectedWithinMax: str(s.collectedWithinMax),
      collectedWithinUnit: s.collectedWithinUnit ?? 'YEARS',
      primaryTissueSiteRequired: s.primaryTissueSiteRequired ?? '',
      primaryTissueSite: str(s.primaryTissueSite),
      tumorType: s.tumorType ?? 'ANY',
      normalAdjacentRequired: s.normalAdjacentRequired ?? '',
      metastaticSiteRequired: s.metastaticSiteRequired ?? '',
      supplierCertifications: Array.isArray(s.supplierCertifications) ? [...s.supplierCertifications] : [],
      specimens:
        Array.isArray(s.specimens) && s.specimens.length > 0
          ? s.specimens.map((x) => ({ specimenType: str(x.specimenType), quantityPerCase: str(x.quantityPerCase), notes: str(x.notes) }))
          : [emptySpecimen()],
      additionalInfo: str(s.additionalInfo),
    },
    data: { annotations, additionalInfo: str(d.additionalInfo) },
    shipping: {
      requiredEquipment: str(sh.requiredEquipment),
      labelRequirements: str(sh.labelRequirements),
      collectionKitContents: str(sh.collectionKitContents),
      shippingKitContents: str(sh.shippingKitContents),
      deliveryDestination: str(sh.deliveryDestination),
    },
    instructions: {
      collectionInstructions: str(ins.collectionInstructions),
      processingInstructions: str(ins.processingInstructions),
      packingShippingInstructions: str(ins.packingShippingInstructions),
    },
    terms: {
      changeCancellationPolicy: str(t.changeCancellationPolicy),
      partialCollectionPolicy: str(t.partialCollectionPolicy),
      shippingNotifications: str(t.shippingNotifications),
      otherDetails: str(t.otherDetails),
    },
  };
}

const num = (v) => (String(v).trim() === '' ? null : Number(v));
const text = (v) => (String(v ?? '').trim() === '' ? null : String(v).trim());

/** Form values → request body for POST/PUT. */
export function toPayload(values, version) {
  const { patient: p, specimen: s, data: d, shipping: sh, instructions: ins, terms: t } = values;
  const hasAge = num(p.minAge) !== null || num(p.maxAge) !== null;
  const hasPeriod = num(s.collectedWithinMin) !== null || num(s.collectedWithinMax) !== null;
  return {
    version: version ?? null,
    patient: {
      minAge: num(p.minAge),
      maxAge: num(p.maxAge),
      ageUnit: hasAge ? p.ageUnit : null,
      ethnicity: p.ethnicity,
      sex: p.sex,
      race: p.race,
      uniquePatientsRequired: p.uniquePatientsRequired,
      diseaseStage: p.diseaseStage,
      primaryDisease: p.primaryDisease.trim(),
      additionalInfo: text(p.additionalInfo),
    },
    specimen: {
      exUsAcceptable: s.exUsAcceptable,
      histology: text(s.histology),
      collectedWithinMin: num(s.collectedWithinMin),
      collectedWithinMax: num(s.collectedWithinMax),
      collectedWithinUnit: hasPeriod ? s.collectedWithinUnit : null,
      primaryTissueSiteRequired: s.primaryTissueSiteRequired,
      primaryTissueSite: s.primaryTissueSiteRequired === 'YES' ? text(s.primaryTissueSite) : null,
      tumorType: s.tumorType,
      normalAdjacentRequired: s.normalAdjacentRequired,
      metastaticSiteRequired: s.metastaticSiteRequired,
      supplierCertifications: s.supplierCertifications,
      specimens: s.specimens.map((x) => ({
        specimenType: x.specimenType.trim(),
        quantityPerCase: Number(x.quantityPerCase),
        notes: text(x.notes),
      })),
      additionalInfo: text(s.additionalInfo),
    },
    data: {
      annotations: d.annotations.map((a) => ({ category: a.category, fieldName: a.fieldName.trim(), requirement: a.requirement })),
      additionalInfo: text(d.additionalInfo),
    },
    shipping: {
      requiredEquipment: text(sh.requiredEquipment),
      labelRequirements: text(sh.labelRequirements),
      collectionKitContents: text(sh.collectionKitContents),
      shippingKitContents: text(sh.shippingKitContents),
      deliveryDestination: sh.deliveryDestination.trim(),
    },
    instructions: {
      collectionInstructions: text(ins.collectionInstructions),
      processingInstructions: text(ins.processingInstructions),
      packingShippingInstructions: text(ins.packingShippingInstructions),
    },
    terms: {
      changeCancellationPolicy: text(t.changeCancellationPolicy),
      partialCollectionPolicy: text(t.partialCollectionPolicy),
      shippingNotifications: text(t.shippingNotifications),
      otherDetails: text(t.otherDetails),
    },
  };
}

/** Backend error keys ("specimen.specimens[1].notes") → react-hook-form paths ("specimen.specimens.1.notes"). */
export function toFormPath(field) {
  return field.replace(/\[(\d+)\]/g, '.$1');
}

// Which accordion section a form path belongs to, so sections with errors can be opened
export const SECTION_KEYS = ['patient', 'specimen', 'data', 'shipping', 'instructions', 'terms'];

/** Roles that may change requests; matches REQUESTS in backend CompanyRoleInterceptor. */
export const REQUEST_EDIT_ROLES = ['COMPANY_ADMIN', 'MANAGER', 'REQUEST_MANAGER'];
