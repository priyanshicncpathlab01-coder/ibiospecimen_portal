import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Hash, Plus, Save, Trash2 } from 'lucide-react';
import Alert from '../../Alert';
import Button from '../../Button';
import { FieldError, FieldHint } from '../../FieldMessage';
import Input from '../../Input';
import Select from '../../Select';
import Textarea from '../../Textarea';
import MultiSelect from './MultiSelect';
import SearchableInput from './SearchableInput';
import { requestService } from '../../../services/requestService';
import { getErrorMessage, getFieldErrors } from '../../../services/errors';
import { useToast } from '../../../hooks/useToast';
import { cn } from '../../../utils/cn';
import {
  ETHNICITY_OPTIONS,
  HISTOLOGY_SUGGESTIONS,
  LONG_TEXT_MAX,
  PRIMARY_DISEASE_SUGGESTIONS,
  RACE_OPTIONS,
  TIME_UNITS,
  TISSUE_SITE_SUGGESTIONS,
  TUMOR_TYPE_OPTIONS,
  YES_NO,
} from '../../../utils/collectionRequirements';
import {
  CERTIFICATION_ANY,
  DATA_LIMITS,
  LINE_LIMITS,
  PATIENT_DISEASE_STAGE_OPTIONS,
  PATIENT_SEX_OPTIONS,
  PRIMARY_DISEASE_MAX,
  SPECIMEN_CERTIFICATION_OPTIONS,
  SPECIMEN_TEXT_MAX,
  digitsOnly,
  emptyDataCriteria,
  emptyLine,
  emptyPatient,
  emptySpecimenCriteria,
  hasErrors,
  parseFieldPath,
  parseDataPath,
  parsePatientPath,
  parseSpecimenPath,
  toPayload,
  validateDataCriteria,
  validateLines,
  validatePatient,
  validateSpecimenCriteria,
} from '../../../utils/collectionLineItems';

const FIELDS = ['productType', 'description'];
const HEAD = 'border-b border-slate-200 bg-slate-50 px-3 py-3 text-xs font-semibold text-slate-600';
const CELL = 'border-b border-slate-100 px-3 py-3 align-top';

/** A disabled cell showing "-": quantity and pricing are entered by the supplier in a proposal, not here. */
function SupplierProvidedCell({ id, label }) {
  return (
    <input
      id={id}
      aria-label={label}
      disabled
      readOnly
      value="-"
      tabIndex={-1}
      title="Provided by the supplier during proposal creation"
      className="input cursor-not-allowed bg-slate-50 text-right text-slate-400"
    />
  );
}

/** One editable cell: a bare input or textarea with its error underneath (the column header is its visual label). */
function CellInput({ id, label, error, multiline, className, ...props }) {
  const Tag = multiline ? 'textarea' : 'input';
  return (
    <div>
      <Tag
        id={id}
        aria-label={label}
        aria-invalid={error ? 'true' : 'false'}
        aria-describedby={error ? `${id}-error` : undefined}
        className={cn('input', multiline && 'h-auto min-h-[2.75rem] resize-y py-2.5', error && 'input-error', className)}
        {...props}
      />
      <FieldError id={`${id}-error`}>{error}</FieldError>
    </div>
  );
}

/**
 * Request › Collection Requirements: Patient Criteria and a table of product line items under one generated Request ID.
 *  - "Generate Request ID" reserves a unique three-digit ID on the server; it is read-only and needed to save.
 *  - Patient Criteria: age range (both empty = any age), ethnicity, sex, race, unique patients, disease stage, a
 *    searchable primary disease that also accepts a disease typed by hand, and optional free-text Additional Info.
 *  - Specimen Criteria: Yes/No answers, histology, collection period, tumor type and certifications ("Any" stands
 *    alone). Primary Tissue Site is only enabled, and then required, when "Primary Tissue Site Required" is Yes.
 *  - Data Criteria › Annotation Data: the diagnosis, age (whole number) and gender the patient annotations must cover,
 *    and free-text specimen annotation requirements. All optional.
 *  - Line Item numbers follow the row position (1, 2, 3…), can't be edited, and close up when a row is removed.
 *    At least one row always stays.
 *  - Only Product Type and Description are entered here. Quantity and Unit Price are disabled and Quantity, Unit Price
 *    and Line Total show "-": the supplier provides them when creating a proposal against this Request ID.
 *  - Saving sends every line in one request; the server stores the request and its lines in one transaction.
 *    `onSaved` receives the server's copy.
 */
export default function LineItemRequirementsForm({ onSaved, onCancel, onDirtyChange }) {
  const toast = useToast();
  const baseId = useId();
  const [requestCode, setRequestCode] = useState('');
  const [generating, setGenerating] = useState(false);
  const [generateError, setGenerateError] = useState('');
  const [patient, setPatient] = useState(emptyPatient);
  const [specimen, setSpecimen] = useState(emptySpecimenCriteria);
  const [dataCriteria, setDataCriteria] = useState(emptyDataCriteria);
  const [lines, setLines] = useState(() => [emptyLine()]);
  // `${key}.${field}` of fields the user has left, so errors don't show while they are still typing
  const [touched, setTouched] = useState(() => new Set());
  const [submitted, setSubmitted] = useState(false);
  // Errors the server returned, by row key and field; cleared as soon as that field changes
  const [serverErrors, setServerErrors] = useState({});
  const [requestCodeError, setRequestCodeError] = useState('');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const lineCountRef = useRef(lines.length);

  const rowErrors = useMemo(() => validateLines(lines), [lines]);
  const patientErrors = useMemo(() => validatePatient(patient), [patient]);
  const [patientServerErrors, setPatientServerErrors] = useState({});
  const specimenErrors = useMemo(() => validateSpecimenCriteria(specimen), [specimen]);
  const [specimenServerErrors, setSpecimenServerErrors] = useState({});
  const dataErrors = useMemo(() => validateDataCriteria(dataCriteria), [dataCriteria]);
  const [dataServerErrors, setDataServerErrors] = useState({});

  const isDirty =
    requestCode !== '' ||
    Object.entries(emptyPatient()).some(([field, value]) => patient[field] !== value) ||
    Object.entries(emptySpecimenCriteria()).some(
      ([field, value]) => JSON.stringify(specimen[field]) !== JSON.stringify(value),
    ) ||
    Object.entries(emptyDataCriteria()).some(([field, value]) => dataCriteria[field] !== value) ||
    lines.length > 1 ||
    FIELDS.some((field) => String(lines[0][field]) !== String(emptyLine()[field]));
  useEffect(() => {
    onDirtyChange?.(isDirty);
  }, [isDirty, onDirtyChange]);
  useEffect(() => () => onDirtyChange?.(false), [onDirtyChange]);

  // Focus the product type of a newly added row
  useEffect(() => {
    if (lines.length > lineCountRef.current) {
      document.getElementById(`${baseId}-${lines[lines.length - 1].key}-productType`)?.focus();
    }
    lineCountRef.current = lines.length;
  }, [lines, baseId]);

  const errorFor = (line, index, field) => {
    const server = serverErrors[line.key]?.[field];
    if (server) return server;
    if (!submitted && !touched.has(`${line.key}.${field}`)) return undefined;
    return rowErrors[index][field];
  };

  const patientError = (field) => {
    if (patientServerErrors[field]) return patientServerErrors[field];
    if (!submitted && !touched.has(`patient.${field}`)) return undefined;
    return patientErrors[field];
  };

  const updatePatient = (field, value) => {
    setPatient((prev) => ({ ...prev, [field]: value }));
    setPatientServerErrors((prev) => {
      if (!prev[field]) return prev;
      const { [field]: _removed, ...rest } = prev;
      return rest;
    });
  };

  // Props for one Patient Criteria input or select
  const patientField = (field) => ({
    value: patient[field],
    error: patientError(field),
    onChange: (e) => updatePatient(field, e.target.value),
    onBlur: () => touch('patient', field),
  });

  const specimenError = (field) => {
    if (specimenServerErrors[field]) return specimenServerErrors[field];
    if (!submitted && !touched.has(`specimen.${field}`)) return undefined;
    return specimenErrors[field];
  };

  const clearSpecimenServerErrors = (...fields) =>
    setSpecimenServerErrors((prev) => {
      if (!fields.some((f) => prev[f])) return prev;
      const next = { ...prev };
      fields.forEach((f) => delete next[f]);
      return next;
    });

  const updateSpecimen = (field, value) => {
    setSpecimen((prev) => ({ ...prev, [field]: value }));
    clearSpecimenServerErrors(field);
  };

  // Props for one Specimen Criteria input or select
  const specimenField = (field) => ({
    value: specimen[field],
    error: specimenError(field),
    onChange: (e) => updateSpecimen(field, e.target.value),
    onBlur: () => touch('specimen', field),
  });

  // "No" disables Primary Tissue Site and clears what was entered there
  const setTissueSiteRequired = (value) => {
    setSpecimen((prev) => ({
      ...prev,
      primaryTissueSiteRequired: value,
      primaryTissueSite: value === 'YES' ? prev.primaryTissueSite : '',
    }));
    clearSpecimenServerErrors('primaryTissueSiteRequired', 'primaryTissueSite');
    if (value !== 'YES') {
      setTouched((prev) => {
        const next = new Set(prev);
        next.delete('specimen.primaryTissueSite');
        return next;
      });
    }
  };

  const updateData = (field, value) => {
    setDataCriteria((prev) => ({ ...prev, [field]: value }));
    setDataServerErrors((prev) => {
      if (!prev[field]) return prev;
      const { [field]: _removed, ...rest } = prev;
      return rest;
    });
  };

  // Props for one Data Criteria input
  const dataField = (field) => ({
    value: dataCriteria[field],
    error:
      dataServerErrors[field] ||
      (submitted || touched.has(`data.${field}`) ? dataErrors[field] : undefined),
    onChange: (e) => updateData(field, e.target.value),
    onBlur: () => touch('data', field),
  });

  const updateLine = (key, field, value) => {
    setLines((prev) => prev.map((line) => (line.key === key ? { ...line, [field]: value } : line)));
    setServerErrors((prev) => {
      if (!prev[key]?.[field]) return prev;
      const { [field]: _removed, ...rest } = prev[key];
      return { ...prev, [key]: rest };
    });
  };

  const touch = (key, field) => setTouched((prev) => new Set(prev).add(`${key}.${field}`));

  const addLine = () => {
    if (lines.length >= LINE_LIMITS.lineItems) return;
    setLines((prev) => [...prev, emptyLine()]);
  };

  const removeLine = (key) => {
    // Always keep one row
    setLines((prev) => (prev.length > 1 ? prev.filter((line) => line.key !== key) : prev));
    setServerErrors((prev) => {
      const { [key]: _removed, ...rest } = prev;
      return rest;
    });
  };

  /** Asks the backend for a unique, reserved three-digit Request ID. Once one is shown, the button stays disabled. */
  const generateRequestId = async () => {
    if (generating || requestCode) return;
    setGenerating(true);
    setGenerateError('');
    try {
      const { requestCode: code } = await requestService.generateRequestId();
      setRequestCode(String(code));
      setRequestCodeError('');
      toast.success('Request ID generated', `Request ID ${code} is reserved for this form. Save to keep it.`);
    } catch (error) {
      const message = getErrorMessage(error, {}, 'We couldn’t generate a Request ID. Please try again.');
      setGenerateError(message);
      toast.error('Couldn’t generate a Request ID', message);
    } finally {
      setGenerating(false);
    }
  };

  const focusFirstError = () => {
    requestAnimationFrame(() => {
      document.querySelector(`[data-line-form="${baseId}"] [aria-invalid="true"]`)?.focus();
    });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (savingRef.current) return;
    setSubmitted(true);
    setFormError('');
    const missingCode = !requestCode;
    setRequestCodeError(missingCode ? 'Generate a Request ID before saving' : '');
    const invalidFields =
      hasErrors(rowErrors) ||
      Object.keys(patientErrors).length > 0 ||
      Object.keys(specimenErrors).length > 0 ||
      Object.keys(dataErrors).length > 0;
    if (missingCode || invalidFields) {
      setFormError(missingCode && !invalidFields ? 'Generate a Request ID before saving.' : 'Please correct the highlighted fields.');
      focusFirstError();
      return;
    }

    savingRef.current = true;
    setSaving(true);
    try {
      const result = await requestService.createRequestWithCollectionRequirements(toPayload(requestCode, lines, patient, specimen, dataCriteria));
      toast.success(
        'Collection requirements saved',
        `Request ID ${result.requestCode} was saved with ${result.lineItems.length} line item${result.lineItems.length === 1 ? '' : 's'}.`,
      );
      onDirtyChange?.(false);
      onSaved(result);
    } catch (error) {
      const fieldErrors = getFieldErrors(error);
      const byRow = {};
      const byPatientField = {};
      const bySpecimenField = {};
      const byDataField = {};
      fieldErrors.forEach(({ field, message }) => {
        const patientKey = parsePatientPath(field);
        if (patientKey) {
          byPatientField[patientKey] = message;
          return;
        }
        const specimenKey = parseSpecimenPath(field);
        if (specimenKey) {
          bySpecimenField[specimenKey] = message;
          return;
        }
        const dataKey = parseDataPath(field);
        if (dataKey) {
          byDataField[dataKey] = message;
          return;
        }
        if (field === 'requestCode') {
          // The reserved Request ID was lost (e.g. it expired and was taken): clear it so a new one can be generated
          setRequestCode('');
          setRequestCodeError(message);
          return;
        }
        const parsed = parseFieldPath(field);
        const line = parsed && lines[parsed.index];
        if (line) byRow[line.key] = { ...byRow[line.key], [parsed.field]: message };
      });
      setServerErrors(byRow);
      setPatientServerErrors(byPatientField);
      setSpecimenServerErrors(bySpecimenField);
      setDataServerErrors(byDataField);
      const message = getErrorMessage(error, {}, 'We couldn’t save the collection requirements. Please try again.');
      setFormError(message);
      toast.error('Couldn’t save collection requirements', message);
      focusFirstError();
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const cancel = () => {
    if (isDirty && !window.confirm('Discard your unsaved changes to the collection requirements?')) return;
    onCancel();
  };

  const requestCodeId = `${baseId}-request-code`;

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4" data-line-form={baseId}>
      {formError && <Alert type="error">{formError}</Alert>}

      {/* Request ID */}
      <div className="card space-y-2 p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <Input
            id={requestCodeId}
            label="Request ID"
            required
            readOnly
            value={requestCode}
            className="min-w-0 flex-1"
            inputClassName="bg-slate-50 font-semibold tabular-nums"
            placeholder="Generate a unique Request ID"
            aria-readonly="true"
            aria-invalid={requestCodeError ? 'true' : 'false'}
            aria-describedby={`${requestCodeId}-hint${requestCodeError ? ` ${requestCodeId}-error` : ''}`}
          />
          <Button
            variant="accent"
            icon={Hash}
            loading={generating}
            loadingText="Generating…"
            disabled={Boolean(requestCode) || saving}
            onClick={generateRequestId}
          >
            Generate Request ID
          </Button>
        </div>
        <FieldHint id={`${requestCodeId}-hint`}>
          {requestCode
            ? 'This Request ID is reserved for you and identifies every line item below once you save. It can’t be changed.'
            : 'A unique three-digit ID for this request, created by the server. You need one to save.'}
        </FieldHint>
        <FieldError id={`${requestCodeId}-error`}>{requestCodeError}</FieldError>
        {generateError && <Alert type="error">{generateError}</Alert>}
      </div>

      {/* Patient Criteria */}
      <section aria-labelledby={`${baseId}-patient-heading`} className="card">
        <div className="flex items-center gap-3 border-b border-slate-100 px-4 py-3.5 sm:px-5">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-navy-50 text-xs font-semibold text-navy-700">
            1
          </span>
          <div className="min-w-0">
            <h2 id={`${baseId}-patient-heading`} className="text-sm font-semibold text-slate-900">
              Patient Criteria
            </h2>
            <p className="text-xs text-slate-500">Who the specimens should come from.</p>
          </div>
        </div>
        <div className="grid gap-5 px-4 py-5 sm:grid-cols-2 sm:px-5">
          <Input
            label="Minimum Age"
            inputMode="numeric"
            autoComplete="off"
            placeholder="e.g. 18"
            {...patientField('minAge')}
          />
          <Input
            label="Maximum Age"
            inputMode="numeric"
            autoComplete="off"
            placeholder="e.g. 90"
            {...patientField('maxAge')}
          />
          <Select
            label="Age Unit"
            options={TIME_UNITS}
            hint="Leave both ages empty for any age."
            {...patientField('ageUnit')}
          />
          <Select label="Ethnicity" required options={ETHNICITY_OPTIONS} {...patientField('ethnicity')} />
          <Select label="Sex" required options={PATIENT_SEX_OPTIONS} {...patientField('sex')} />
          <Select label="Race" required options={RACE_OPTIONS} {...patientField('race')} />
          <Select
            label="Cases From Unique Patients Required"
            required
            placeholder="Choose Yes or No"
            options={YES_NO}
            {...patientField('uniquePatientsRequired')}
          />
          <Select
            label="Primary Disease Stage"
            required
            options={PATIENT_DISEASE_STAGE_OPTIONS}
            {...patientField('diseaseStage')}
          />
          <SearchableInput
            label="Primary Disease"
            required
            className="sm:col-span-2"
            suggestions={PRIMARY_DISEASE_SUGGESTIONS}
            placeholder="Search or type a disease, e.g. Lung and Trachea Cancer"
            hint="Pick a suggestion or type a disease that isn’t listed."
            maxLength={PRIMARY_DISEASE_MAX}
            {...patientField('primaryDisease')}
          />
          <Textarea
            label="Additional Info"
            className="sm:col-span-2"
            rows={4}
            maxLength={LONG_TEXT_MAX}
            placeholder="Enter additional patient criteria and requirements..."
            hint="Optional. Eligibility, special requirements, inclusion and exclusion criteria."
            {...patientField('additionalInfo')}
          />
        </div>
      </section>

      {/* Specimen Criteria */}
      <section aria-labelledby={`${baseId}-specimen-heading`} className="card">
        <div className="flex items-center gap-3 border-b border-slate-100 px-4 py-3.5 sm:px-5">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-navy-50 text-xs font-semibold text-navy-700">
            2
          </span>
          <div className="min-w-0">
            <h2 id={`${baseId}-specimen-heading`} className="text-sm font-semibold text-slate-900">
              Specimen Criteria
            </h2>
            <p className="text-xs text-slate-500">What the specimens must meet.</p>
          </div>
        </div>
        <div className="grid gap-5 px-4 py-5 sm:grid-cols-2 sm:px-5">
          <Select
            label="Ex-US Specimens Acceptable"
            required
            options={YES_NO}
            {...specimenField('exUsAcceptable')}
          />
          <SearchableInput
            label="Histology"
            suggestions={HISTOLOGY_SUGGESTIONS}
            placeholder="Search or type a histology, e.g. Adenocarcinoma"
            maxLength={SPECIMEN_TEXT_MAX}
            {...specimenField('histology')}
          />
          <Input
            label="Specimen Collected Within Last"
            inputMode="numeric"
            pattern="[0-9]*"
            autoComplete="off"
            placeholder="e.g. 5"
            hint="Leave empty for any collection date."
            {...specimenField('collectedWithinLast')}
            onChange={(e) => updateSpecimen('collectedWithinLast', digitsOnly(e.target.value))}
          />
          <Select
            label="Collection Duration Unit"
            required
            options={TIME_UNITS}
            {...specimenField('collectedWithinUnit')}
          />
          <Select
            label="Primary Tissue Site Required"
            required
            options={YES_NO}
            {...specimenField('primaryTissueSiteRequired')}
            onChange={(e) => setTissueSiteRequired(e.target.value)}
          />
          <SearchableInput
            label="Primary Tissue Site"
            required={specimen.primaryTissueSiteRequired === 'YES'}
            disabled={specimen.primaryTissueSiteRequired !== 'YES'}
            suggestions={TISSUE_SITE_SUGGESTIONS}
            placeholder={
              specimen.primaryTissueSiteRequired === 'YES' ? 'Search or type a tissue site, e.g. Lung' : 'Not required'
            }
            hint={specimen.primaryTissueSiteRequired === 'YES' ? undefined : 'Choose Yes above to enter a tissue site.'}
            maxLength={SPECIMEN_TEXT_MAX}
            {...specimenField('primaryTissueSite')}
          />
          <Select label="Tumor Type" required options={TUMOR_TYPE_OPTIONS} {...specimenField('tumorType')} />
          <Select
            label="Primary Tissue Normal Adjacent Required"
            required
            options={YES_NO}
            {...specimenField('normalAdjacentRequired')}
          />
          <Select
            label="Metastatic Site Required"
            required
            options={YES_NO}
            {...specimenField('metastaticSiteRequired')}
          />
          <MultiSelect
            label="Supplier Certifications"
            options={SPECIMEN_CERTIFICATION_OPTIONS}
            exclusiveValue={CERTIFICATION_ANY}
            placeholder="Choose certifications"
            hint="Choose one or more, or Any."
            value={specimen.supplierCertifications}
            error={specimenError('supplierCertifications')}
            onChange={(value) => updateSpecimen('supplierCertifications', value)}
            onBlur={() => touch('specimen', 'supplierCertifications')}
          />
        </div>
      </section>

      {/* Data Criteria */}
      <section aria-labelledby={`${baseId}-data-heading`} className="card">
        <div className="flex items-center gap-3 border-b border-slate-100 px-4 py-3.5 sm:px-5">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-navy-50 text-xs font-semibold text-navy-700">
            3
          </span>
          <div className="min-w-0">
            <h2 id={`${baseId}-data-heading`} className="text-sm font-semibold text-slate-900">
              Data Criteria
            </h2>
            <p className="text-xs text-slate-500">What the specimen annotations must cover. No identifiable patient records.</p>
          </div>
        </div>
        <div className="space-y-5 px-4 py-5 sm:px-5">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-navy-800">Annotation Data</h3>

          <fieldset className="space-y-4 rounded-lg border border-slate-200 p-4">
            <legend className="px-1 text-sm font-semibold text-slate-900">Patient</legend>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              <Input
                label="Diagnosis"
                autoComplete="off"
                maxLength={DATA_LIMITS.diagnosis}
                placeholder="Enter patient diagnosis"
                {...dataField('diagnosis')}
              />
              <Input
                label="Patient Age"
                inputMode="numeric"
                pattern="[0-9]*"
                autoComplete="off"
                placeholder="Enter patient age"
                hint="Whole number, in years."
                {...dataField('patientAge')}
                onChange={(e) => updateData('patientAge', digitsOnly(e.target.value))}
              />
              <Input
                label="Patient Gender"
                autoComplete="off"
                maxLength={DATA_LIMITS.patientGender}
                placeholder="Enter patient gender"
                {...dataField('patientGender')}
              />
            </div>
          </fieldset>

          <fieldset className="space-y-4 rounded-lg border border-slate-200 p-4">
            <legend className="px-1 text-sm font-semibold text-slate-900">Specimen</legend>
            <Textarea
              label="Additional Info"
              rows={4}
              maxLength={DATA_LIMITS.specimenAdditionalInfo}
              placeholder="Enter additional specimen information..."
              hint="Optional. Specimen annotation requirements and other relevant details."
              {...dataField('specimenAdditionalInfo')}
            />
          </fieldset>
        </div>
      </section>

      {/* Product Requirements: line items */}
      <section aria-labelledby={`${baseId}-lines-heading`} className="card overflow-hidden">
        <div className="flex items-center gap-3 border-b border-slate-100 px-4 py-3.5 sm:px-5">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-navy-50 text-xs font-semibold text-navy-700">
            4
          </span>
          <div className="min-w-0">
            <h2 id={`${baseId}-lines-heading`} className="text-sm font-semibold text-slate-900">
              Product Requirements
            </h2>
            <p className="text-xs text-slate-500">Line Total = Quantity × Unit Price. Prices in USD.</p>
          </div>
        </div>

        <div className="overflow-x-auto" tabIndex={-1}>
          <table className="w-full min-w-[60rem] border-separate border-spacing-0 text-left text-sm">
            <thead>
              <tr>
                <th scope="col" className={cn(HEAD, 'w-20 text-center')}>Line Item</th>
                <th scope="col" className={cn(HEAD, 'min-w-[12rem]')}>
                  Product Type<span className="ml-0.5 text-red-600" aria-hidden="true">*</span>
                </th>
                <th scope="col" className={cn(HEAD, 'min-w-[16rem]')}>Description</th>
                <th scope="col" className={cn(HEAD, 'w-28 text-right')}>Quantity</th>
                <th scope="col" className={cn(HEAD, 'w-36 text-right')}>Unit Price</th>
                <th scope="col" className={cn(HEAD, 'w-40 text-right')}>Line Total</th>
                <th scope="col" className={cn(HEAD, 'w-14')}>
                  <span className="sr-only">Remove</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {lines.map((line, index) => {
                const number = index + 1;
                const fieldId = (field) => `${baseId}-${line.key}-${field}`;
                return (
                  <tr key={line.key} className="bg-white">
                    <td className={cn(CELL, 'text-center')}>
                      {/* Position-based and not editable */}
                      <span
                        className="inline-flex h-11 min-w-[2.5rem] items-center justify-center rounded-lg bg-navy-50 px-2 text-sm font-semibold tabular-nums text-navy-700"
                        aria-label={`Line item ${number}`}
                      >
                        {number}
                      </span>
                    </td>
                    <td className={CELL}>
                      <CellInput
                        id={fieldId('productType')}
                        label={`Product type, line item ${number}`}
                        required
                        aria-required="true"
                        maxLength={LINE_LIMITS.productType}
                        placeholder="e.g. Serum"
                        value={line.productType}
                        error={errorFor(line, index, 'productType')}
                        onChange={(e) => updateLine(line.key, 'productType', e.target.value)}
                        onBlur={() => touch(line.key, 'productType')}
                      />
                    </td>
                    <td className={CELL}>
                      <CellInput
                        multiline
                        rows={2}
                        id={fieldId('description')}
                        label={`Description, line item ${number}`}
                        maxLength={LINE_LIMITS.description}
                        placeholder="Details, e.g. volume, collection tube, storage"
                        value={line.description}
                        error={errorFor(line, index, 'description')}
                        onChange={(e) => updateLine(line.key, 'description', e.target.value)}
                        onBlur={() => touch(line.key, 'description')}
                      />
                    </td>
                    <td className={CELL}>
                      <SupplierProvidedCell
                        id={fieldId('quantity')}
                        label={`Quantity, line item ${number}: provided by the supplier`}
                      />
                    </td>
                    <td className={CELL}>
                      <SupplierProvidedCell
                        id={fieldId('unitPrice')}
                        label={`Unit price, line item ${number}: provided by the supplier`}
                      />
                    </td>
                    <td className={cn(CELL, 'text-right')}>
                      <output
                        aria-label={`Line total, line item ${number}: provided by the supplier`}
                        className="flex h-11 items-center justify-end rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm font-semibold tabular-nums text-slate-400"
                      >
                        -
                      </output>
                    </td>
                    <td className={cn(CELL, 'text-center')}>
                      <Button
                        size="sm"
                        variant="ghost"
                        icon={Trash2}
                        disabled={lines.length === 1 || saving}
                        onClick={() => removeLine(line.key)}
                        className="h-11 text-red-600 hover:bg-red-50 hover:text-red-700 disabled:text-slate-300 disabled:hover:bg-transparent"
                        aria-label={`Remove line item ${number}`}
                        title={lines.length === 1 ? 'At least one line item is required' : `Remove line item ${number}`}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="flex flex-col gap-4 border-t border-slate-100 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div className="flex items-center gap-3">
            <Button
              variant="secondary"
              icon={Plus}
              onClick={addLine}
              disabled={lines.length >= LINE_LIMITS.lineItems || saving}
            >
              Add Line Item
            </Button>
            <span className="text-xs text-slate-500" role="status">
              {lines.length} {lines.length === 1 ? 'line item' : 'line items'}
              {lines.length >= LINE_LIMITS.lineItems && ` (maximum ${LINE_LIMITS.lineItems})`}
            </span>
          </div>
          <div className="flex items-baseline justify-end gap-4 sm:ml-auto">
            <span className="text-sm font-semibold uppercase tracking-wide text-slate-500">Grand Total</span>
            <output
              aria-label="Grand total: provided by the supplier"
              className="min-w-[10rem] text-right text-xl font-bold tabular-nums text-slate-400"
            >
              -
            </output>
          </div>
        </div>
        <p className="border-t border-slate-100 px-4 py-3 text-sm text-slate-600 sm:px-5" role="note">
          Quantity and pricing will be provided by the supplier during proposal creation.
        </p>
      </section>

      <p className="text-xs text-slate-500">
        Fields marked <span className="text-red-600">*</span> are required.
      </p>

      <div className="sticky bottom-0 z-10 flex flex-col-reverse gap-3 border-t border-slate-100 bg-white py-4 sm:flex-row sm:justify-end">
        <Button variant="secondary" onClick={cancel} disabled={saving}>
          Cancel
        </Button>
        <Button type="submit" icon={Save} loading={saving} loadingText="Saving…">
          Save Collection Requirements
        </Button>
      </div>
    </form>
  );
}
