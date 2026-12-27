import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Controller, useFieldArray, useForm } from 'react-hook-form';
import { Hash, Plus, RefreshCw, Save, Trash2 } from 'lucide-react';
import Alert from '../../Alert';
import Button from '../../Button';
import { FieldError, FieldHint } from '../../FieldMessage';
import Input from '../../Input';
import Select from '../../Select';
import Textarea from '../../Textarea';
import MultiSelect from './MultiSelect';
import RequirementSection from './RequirementSection';
import SearchableInput from './SearchableInput';
import { requestService } from '../../../services/requestService';
import { getErrorMessage, getFieldErrors } from '../../../services/errors';
import { useToast } from '../../../hooks/useToast';
import {
  ANNOTATION_CATEGORIES,
  ANNOTATION_REQUIREMENTS,
  CERTIFICATION_NOT_APPLICABLE,
  CERTIFICATION_OPTIONS,
  COUNTRY_NAMES,
  DISEASE_STAGE_OPTIONS,
  ETHNICITY_OPTIONS,
  HISTOLOGY_SUGGESTIONS,
  LONG_TEXT_MAX,
  MAX_CUSTOM_ANNOTATIONS,
  MAX_SPECIMENS,
  PRIMARY_DISEASE_SUGGESTIONS,
  RACE_OPTIONS,
  SECTION_KEYS,
  SEX_OPTIONS,
  SPECIMEN_TYPE_SUGGESTIONS,
  TIME_UNITS,
  TIME_UNIT_LIMITS,
  TISSUE_SITE_SUGGESTIONS,
  TUMOR_TYPE_OPTIONS,
  YES_NO,
  YES_NO_NA,
  emptySpecimen,
  toFormPath,
  toFormValues,
  toPayload,
} from '../../../utils/collectionRequirements';

const GRID = 'grid gap-5 sm:grid-cols-2';
const FULL = 'sm:col-span-2';
const longText = { maxLength: { value: LONG_TEXT_MAX, message: 'Keep this under 10,000 characters' } };
const isEmpty = (v) => String(v ?? '').trim() === '';

/**
 * Collection Requirements form. `saved` is the last saved copy (null for a first save) and fills the fields.
 * With `readOnly` every field is shown but locked (a disabled <fieldset>) and Save/Cancel are hidden.
 * `onSaved` receives the server's copy, `onConflict(requestId)` asks the parent to load the saved copy after a 409.
 *
 * Without a `requestId` (Request › Collection Requirements), the form creates a new company request: it starts with a
 * read-only "Request ID" field filled by "Generate Request ID", which reserves a unique three-digit ID on the backend.
 * The ID is required to save and can't be typed or changed. With a `requestId`, the saved Request ID is shown read-only.
 */
export default function CollectionRequirementsForm({
  requestId,
  saved,
  readOnly = false,
  onSaved,
  onCancel,
  onDirtyChange,
  onConflict,
}) {
  const toast = useToast();
  const [formError, setFormError] = useState('');
  // Id of the request whose save hit a 409, or null
  const [conflict, setConflict] = useState(null);
  const [openSections, setOpenSections] = useState(() => new Set(SECTION_KEYS));
  // Guards against a second submit slipping in before isSubmitting re-renders the button as disabled
  const submittingRef = useRef(false);
  const isNewRequest = requestId == null;
  const [generating, setGenerating] = useState(false);
  const [generateError, setGenerateError] = useState('');
  const requestCodeId = useId();

  const {
    register,
    control,
    handleSubmit,
    watch,
    getValues,
    setError,
    formState: { errors, isSubmitting, isDirty },
    setValue,
  } = useForm({ mode: 'onTouched', defaultValues: { ...toFormValues(saved), requestCode: '' } });
  const specimens = useFieldArray({ control, name: 'specimen.specimens' });
  const annotations = useFieldArray({ control, name: 'data.annotations' });

  useEffect(() => {
    onDirtyChange?.(isDirty);
  }, [isDirty, onDirtyChange]);
  useEffect(() => () => onDirtyChange?.(false), [onDirtyChange]);

  const setSection = useCallback((key, isOpen) => {
    setOpenSections((prev) => {
      if (prev.has(key) === isOpen) return prev;
      const next = new Set(prev);
      if (isOpen) next.add(key);
      else next.delete(key);
      return next;
    });
  }, []);

  const openSectionsFor = (keys) => {
    const wanted = keys.filter((k) => SECTION_KEYS.includes(k));
    if (wanted.length) setOpenSections((prev) => new Set([...prev, ...wanted]));
  };

  const primaryTissueSiteRequired = watch('specimen.primaryTissueSiteRequired');
  const requestCode = watch('requestCode');
  const hasRequestCode = !isEmpty(requestCode);

  /** Asks the backend for a unique, reserved three-digit Request ID. Once one is shown, the button stays disabled. */
  const generateRequestId = async () => {
    if (generating || hasRequestCode) return;
    setGenerating(true);
    setGenerateError('');
    try {
      const { requestCode: code } = await requestService.generateRequestId();
      setValue('requestCode', String(code), { shouldDirty: true, shouldValidate: true });
      toast.success('Request ID generated', `Request ID ${code} is reserved for this form. Save to keep it.`);
    } catch (error) {
      const message = getErrorMessage(error, {}, 'We couldn’t generate a Request ID. Please try again.');
      setGenerateError(message);
      toast.error('Couldn’t generate a Request ID', message);
    } finally {
      setGenerating(false);
    }
  };

  /** Rules for one end of a min/max range whose unit is chosen in `unitPath`. */
  const rangeRules = (unitPath, minPath, isMax, deps) => ({
    deps,
    validate: (value) => {
      if (isEmpty(value)) return true;
      const n = Number(value);
      if (!Number.isInteger(n)) return 'Enter a whole number';
      if (n < 0) return 'Can’t be negative';
      const limit = TIME_UNIT_LIMITS[getValues(unitPath)];
      if (limit && n > limit) return `Can’t be more than ${limit}`;
      if (isMax) {
        const min = getValues(minPath);
        if (!isEmpty(min) && Number(min) > n) return 'Must be greater than or equal to the minimum';
      }
      return true;
    },
  });

  const unitRules = (minPath, maxPath, what) => ({
    deps: [minPath, maxPath],
    validate: (value) =>
      (isEmpty(getValues(minPath)) && isEmpty(getValues(maxPath))) || value ? true : `Choose a unit for the ${what}`,
  });

  const onInvalid = (formErrors) => {
    openSectionsFor(Object.keys(formErrors));
    setFormError(
      formErrors.requestCode && Object.keys(formErrors).length === 1
        ? formErrors.requestCode.message
        : 'Please correct the highlighted fields.',
    );
  };

  const onSubmit = async (values) => {
    if (readOnly || submittingRef.current) return;
    if (isNewRequest && isEmpty(values.requestCode)) return;
    submittingRef.current = true;
    setFormError('');
    setConflict(null);
    try {
      const payload = toPayload(values, saved?.version);
      let result;
      if (isNewRequest) {
        result = await requestService.createRequestWithCollectionRequirements({
          ...payload,
          requestCode: Number(values.requestCode),
        });
      } else if (saved) {
        result = await requestService.updateCollectionRequirements(requestId, payload);
      } else {
        result = await requestService.createCollectionRequirements(requestId, payload);
      }
      toast.success('Collection requirements saved', 'Your changes have been saved.');
      onSaved(result);
    } catch (error) {
      const fieldErrors = getFieldErrors(error);
      // The reserved Request ID was lost (e.g. it expired and was taken): clear it so a new one can be generated
      if (isNewRequest && fieldErrors.some(({ field }) => field === 'requestCode')) {
        setValue('requestCode', '', { shouldDirty: true });
      }
      openSectionsFor(fieldErrors.map(({ field }) => field.split('.')[0]));
      fieldErrors.forEach(({ field, message }, index) => {
        setError(toFormPath(field), { type: 'server', message }, { shouldFocus: index === 0 });
      });
      if (error?.response?.status === 409 && !isNewRequest) setConflict(requestId);
      const message = getErrorMessage(error, {}, 'We couldn’t save the collection requirements. Please try again.');
      setFormError(message);
      toast.error('Couldn’t save collection requirements', message);
    } finally {
      submittingRef.current = false;
    }
  };

  const cancel = () => {
    if (isDirty && !window.confirm('Discard your unsaved changes to the collection requirements?')) return;
    onCancel();
  };

  const sectionProps = (key) => ({
    open: openSections.has(key),
    onToggle: (isOpen) => setSection(key, isOpen),
    hasError: Boolean(errors[key]),
  });

  const annotationRows = (category) =>
    annotations.fields.map((field, index) => ({ field, index })).filter(({ field }) => field.category === category);

  const addAnnotation = (category) =>
    annotations.append({ category, fieldName: '', requirement: 'OPTIONAL', custom: true }, { shouldFocus: true });

  return (
    <form onSubmit={handleSubmit(onSubmit, onInvalid)} noValidate className="space-y-4">
      {formError && (
        <Alert
          type="error"
          action={
            conflict != null &&
            onConflict && (
              <Button size="sm" variant="secondary" icon={RefreshCw} onClick={() => onConflict(conflict)}>
                {saved ? 'Reload latest version' : 'Open saved requirements'}
              </Button>
            )
          }
        >
          {formError}
          {conflict != null && ' Opening the saved copy discards what you entered here.'}
        </Alert>
      )}

      {/* A disabled fieldset locks every input, select and button inside it in one place */}
      <fieldset disabled={readOnly} className="min-w-0 space-y-4">
        {isNewRequest ? (
          <div className="card space-y-2 p-4 sm:p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <Input
                id={requestCodeId}
                label="Request ID"
                required
                readOnly
                className="min-w-0 flex-1"
                inputClassName="bg-slate-50 font-semibold tabular-nums"
                placeholder="Generate a unique Request ID"
                aria-readonly="true"
                aria-invalid={errors.requestCode ? 'true' : 'false'}
                aria-describedby={`${requestCodeId}-hint${errors.requestCode ? ` ${requestCodeId}-error` : ''}`}
                {...register('requestCode', {
                  validate: (v) => (isEmpty(v) ? 'Generate a Request ID before saving' : true),
                })}
              />
              <Button
                variant="accent"
                icon={Hash}
                loading={generating}
                loadingText="Generating…"
                disabled={hasRequestCode}
                onClick={generateRequestId}
              >
                Generate Request ID
              </Button>
            </div>
            <FieldHint id={`${requestCodeId}-hint`}>
              {hasRequestCode
                ? 'This Request ID is reserved for you and identifies the request once you save. It can’t be changed.'
                : 'A unique three-digit ID for this request, created by the server. You need one to save.'}
            </FieldHint>
            <FieldError id={`${requestCodeId}-error`}>{errors.requestCode?.message}</FieldError>
            {generateError && <Alert type="error">{generateError}</Alert>}
          </div>
        ) : (
          saved?.requestCode != null && (
            <div className="card p-4 sm:p-5">
              <Input
                label="Request ID"
                readOnly
                value={String(saved.requestCode)}
                inputClassName="bg-slate-50 font-semibold tabular-nums"
                aria-readonly="true"
                hint="Assigned when the request was created. It doesn’t change when the requirements are edited."
              />
            </div>
          )
        )}
        {/* 1. Patient criteria */}
        <RequirementSection
          number={1}
          title="Patient Criteria"
          description="Who the specimens should come from."
          {...sectionProps('patient')}
        >
          <div className={GRID}>
            <Input
              label="Minimum Age"
              type="number"
              inputMode="numeric"
              min={0}
              placeholder="e.g. 18"
              error={errors.patient?.minAge?.message}
              {...register('patient.minAge', rangeRules('patient.ageUnit', null, false, ['patient.maxAge']))}
            />
            <Input
              label="Maximum Age"
              type="number"
              inputMode="numeric"
              min={0}
              placeholder="e.g. 90"
              error={errors.patient?.maxAge?.message}
              {...register('patient.maxAge', rangeRules('patient.ageUnit', 'patient.minAge', true))}
            />
            <Select
              label="Age Unit"
              options={TIME_UNITS}
              hint="Leave both ages empty for any age."
              error={errors.patient?.ageUnit?.message}
              {...register('patient.ageUnit', unitRules('patient.minAge', 'patient.maxAge', 'age range'))}
            />
            <Select
              label="Ethnicity"
              required
              options={ETHNICITY_OPTIONS}
              error={errors.patient?.ethnicity?.message}
              {...register('patient.ethnicity', { required: 'Please choose an ethnicity' })}
            />
            <Select
              label="Sex"
              required
              options={SEX_OPTIONS}
              error={errors.patient?.sex?.message}
              {...register('patient.sex', { required: 'Please choose a sex' })}
            />
            <Select
              label="Race"
              required
              options={RACE_OPTIONS}
              error={errors.patient?.race?.message}
              {...register('patient.race', { required: 'Please choose a race' })}
            />
            <Select
              label="Cases From Unique Patients Required"
              required
              placeholder="Choose Yes or No"
              options={YES_NO}
              error={errors.patient?.uniquePatientsRequired?.message}
              {...register('patient.uniquePatientsRequired', { required: 'Please choose Yes or No' })}
            />
            <Select
              label="Primary Disease Stage"
              required
              options={DISEASE_STAGE_OPTIONS}
              error={errors.patient?.diseaseStage?.message}
              {...register('patient.diseaseStage', { required: 'Please choose a disease stage' })}
            />
            <SearchableInput
              label="Primary Disease"
              required
              className={FULL}
              suggestions={PRIMARY_DISEASE_SUGGESTIONS}
              placeholder="Search or type a disease, e.g. Lung and Trachea Cancer"
              maxLength={200}
              error={errors.patient?.primaryDisease?.message}
              {...register('patient.primaryDisease', {
                validate: (v) => (isEmpty(v) ? 'Please enter the primary disease' : true),
                maxLength: { value: 200, message: 'Keep this under 200 characters' },
              })}
            />
            <Textarea
              label="Additional Info"
              className={FULL}
              rows={6}
              maxLength={LONG_TEXT_MAX}
              hint="Inclusion and exclusion criteria, disease requirements and patient eligibility. Use one line per point."
              placeholder={'Inclusion Criteria:\n- …\n\nExclusion Criteria:\n- …'}
              error={errors.patient?.additionalInfo?.message}
              {...register('patient.additionalInfo', longText)}
            />
          </div>
        </RequirementSection>

        {/* 2. Specimen criteria */}
        <RequirementSection
          number={2}
          title="Specimen Criteria"
          description="What the specimens must be and how many per case."
          {...sectionProps('specimen')}
        >
          <div className={GRID}>
            <Select
              label="Ex-US Specimens Acceptable"
              required
              placeholder="Choose Yes or No"
              options={YES_NO}
              error={errors.specimen?.exUsAcceptable?.message}
              {...register('specimen.exUsAcceptable', { required: 'Please choose Yes or No' })}
            />
            <SearchableInput
              label="Histology"
              suggestions={HISTOLOGY_SUGGESTIONS}
              placeholder="Search or type, e.g. Adenocarcinoma"
              maxLength={200}
              error={errors.specimen?.histology?.message}
              {...register('specimen.histology', {
                maxLength: { value: 200, message: 'Keep this under 200 characters' },
              })}
            />
            <Input
              label="Specimen Collected Within Last (Minimum)"
              type="number"
              inputMode="numeric"
              min={0}
              placeholder="e.g. 0"
              error={errors.specimen?.collectedWithinMin?.message}
              {...register(
                'specimen.collectedWithinMin',
                rangeRules('specimen.collectedWithinUnit', null, false, ['specimen.collectedWithinMax']),
              )}
            />
            <Input
              label="Specimen Collected Within Last (Maximum)"
              type="number"
              inputMode="numeric"
              min={0}
              placeholder="e.g. 5"
              error={errors.specimen?.collectedWithinMax?.message}
              {...register(
                'specimen.collectedWithinMax',
                rangeRules('specimen.collectedWithinUnit', 'specimen.collectedWithinMin', true),
              )}
            />
            <Select
              label="Collection Duration Unit"
              options={TIME_UNITS}
              hint="Leave both durations empty if collection date doesn’t matter."
              error={errors.specimen?.collectedWithinUnit?.message}
              {...register(
                'specimen.collectedWithinUnit',
                unitRules('specimen.collectedWithinMin', 'specimen.collectedWithinMax', 'collection period'),
              )}
            />
            <Select
              label="Tumor Type"
              required
              options={TUMOR_TYPE_OPTIONS}
              error={errors.specimen?.tumorType?.message}
              {...register('specimen.tumorType', { required: 'Please choose a tumor type' })}
            />
            <Select
              label="Primary Tissue Site Required"
              required
              placeholder="Choose Yes or No"
              options={YES_NO}
              error={errors.specimen?.primaryTissueSiteRequired?.message}
              {...register('specimen.primaryTissueSiteRequired', { required: 'Please choose Yes or No' })}
            />
            {primaryTissueSiteRequired === 'YES' ? (
              <SearchableInput
                label="Primary Tissue Site"
                required
                suggestions={TISSUE_SITE_SUGGESTIONS}
                placeholder="Search or type, e.g. Lung"
                maxLength={200}
                error={errors.specimen?.primaryTissueSite?.message}
                {...register('specimen.primaryTissueSite', {
                  validate: (v) =>
                    getValues('specimen.primaryTissueSiteRequired') === 'YES' && isEmpty(v)
                      ? 'Please enter the primary tissue site'
                      : true,
                  maxLength: { value: 200, message: 'Keep this under 200 characters' },
                })}
              />
            ) : (
              <Input
                label="Primary Tissue Site"
                disabled
                value=""
                placeholder="Not needed unless a primary tissue site is required"
                readOnly
              />
            )}
            <Select
              label="Primary Tissue Normal Adjacent Required"
              required
              placeholder="Choose an option"
              options={YES_NO_NA}
              error={errors.specimen?.normalAdjacentRequired?.message}
              {...register('specimen.normalAdjacentRequired', { required: 'Please choose an option' })}
            />
            <Select
              label="Metastatic Site Required"
              required
              placeholder="Choose an option"
              options={YES_NO_NA}
              error={errors.specimen?.metastaticSiteRequired?.message}
              {...register('specimen.metastaticSiteRequired', { required: 'Please choose an option' })}
            />
            <Controller
              control={control}
              name="specimen.supplierCertifications"
              render={({ field }) => (
                <MultiSelect
                  label="Supplier Certifications"
                  className={FULL}
                  options={CERTIFICATION_OPTIONS}
                  exclusiveValue={CERTIFICATION_NOT_APPLICABLE}
                  placeholder="Choose any that apply"
                  value={field.value}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  error={errors.specimen?.supplierCertifications?.message}
                />
              )}
            />
          </div>

          {/* Specimen requirements: repeatable entries */}
          <div className="mt-6">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h4 className="text-sm font-semibold text-slate-900">
                  Specimen Requirements
                  <span className="ml-0.5 text-red-600" aria-hidden="true">
                    *
                  </span>
                </h4>
                <p className="text-xs text-slate-500">
                  Add one entry per specimen. The same type can be listed again with different notes (e.g. Tumor and
                  NAT).
                </p>
              </div>
            </div>
            <ol className="mt-3 space-y-3">
              {specimens.fields.map((field, index) => (
                <li key={field.id} className="rounded-xl border border-slate-200 bg-slate-50/50 p-4">
                  <div className="mb-3 flex items-center justify-between gap-3">
                    <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Specimen {index + 1}
                    </span>
                    <Button
                      size="sm"
                      variant="ghost"
                      icon={Trash2}
                      disabled={specimens.fields.length === 1}
                      title={specimens.fields.length === 1 ? 'At least one specimen is required' : undefined}
                      onClick={() => specimens.remove(index)}
                      aria-label={`Remove specimen ${index + 1}`}
                    >
                      Remove
                    </Button>
                  </div>
                  <div className={GRID}>
                    <SearchableInput
                      label="Specimen Type"
                      required
                      suggestions={SPECIMEN_TYPE_SUGGESTIONS}
                      placeholder="Search or type, e.g. FFPE Block"
                      maxLength={120}
                      error={errors.specimen?.specimens?.[index]?.specimenType?.message}
                      {...register(`specimen.specimens.${index}.specimenType`, {
                        validate: (v) => (isEmpty(v) ? 'Please choose a specimen type' : true),
                        maxLength: { value: 120, message: 'Keep this under 120 characters' },
                      })}
                    />
                    <Input
                      label="No. per Case/Subject"
                      required
                      type="number"
                      inputMode="numeric"
                      min={1}
                      max={1000}
                      placeholder="e.g. 1"
                      error={errors.specimen?.specimens?.[index]?.quantityPerCase?.message}
                      {...register(`specimen.specimens.${index}.quantityPerCase`, {
                        validate: (v) => {
                          if (isEmpty(v)) return 'Enter how many per case';
                          const n = Number(v);
                          if (!Number.isInteger(n)) return 'Enter a whole number';
                          if (n < 1) return 'Must be at least 1';
                          if (n > 1000) return 'Can’t be more than 1,000';
                          return true;
                        },
                      })}
                    />
                    <Textarea
                      label="Notes"
                      className={FULL}
                      rows={2}
                      maxLength={1000}
                      placeholder="e.g. Tumor, NAT, 8 mL"
                      error={errors.specimen?.specimens?.[index]?.notes?.message}
                      {...register(`specimen.specimens.${index}.notes`, {
                        maxLength: { value: 1000, message: 'Keep notes under 1000 characters' },
                      })}
                    />
                  </div>
                </li>
              ))}
            </ol>
            <Button
              className="mt-3"
              size="sm"
              variant="accent"
              icon={Plus}
              disabled={specimens.fields.length >= MAX_SPECIMENS}
              onClick={() => specimens.append(emptySpecimen(), { shouldFocus: true })}
            >
              Add Specimen
            </Button>
            {errors.specimen?.specimens?.root?.message && (
              <p className="field-error">{errors.specimen.specimens.root.message}</p>
            )}
          </div>

          <Textarea
            label="Additional Info"
            className="mt-6"
            rows={5}
            maxLength={LONG_TEXT_MAX}
            hint="Tumor content, tissue area and thickness, acceptable cancer types and case quantities."
            placeholder={'- Minimum … % tumor for FFPE blocks preferred\n- …'}
            error={errors.specimen?.additionalInfo?.message}
            {...register('specimen.additionalInfo', longText)}
          />
        </RequirementSection>

        {/* 3. Data criteria */}
        <RequirementSection
          number={3}
          title="Data Criteria"
          description="Annotation data that must come with each case."
          {...sectionProps('data')}
        >
          <h4 className="text-sm font-semibold text-slate-900">Annotation Data</h4>
          <div className="mt-3 space-y-6">
            {ANNOTATION_CATEGORIES.map((category) => {
              const rows = annotationRows(category.value);
              const customCount = rows.filter(({ field }) => field.custom).length;
              return (
                <div key={category.value}>
                  <div className="hidden grid-cols-[1fr_12rem_6.5rem] gap-3 border-b border-slate-100 pb-2 text-xs font-medium text-slate-500 sm:grid">
                    <span>{category.label} field</span>
                    <span>Requirement</span>
                    <span className="sr-only">Actions</span>
                  </div>
                  <h5 className="text-xs font-semibold uppercase tracking-wide text-slate-500 sm:hidden">
                    {category.label}
                  </h5>
                  <ul className="divide-y divide-slate-100">
                    {rows.map(({ field, index }) => (
                      <li
                        key={field.id}
                        className="grid gap-2 py-3 sm:grid-cols-[1fr_12rem_6.5rem] sm:items-start sm:gap-3"
                      >
                        {field.custom ? (
                          <Input
                            aria-label={`Custom ${category.label.toLowerCase()} field name`}
                            placeholder="Field name, e.g. Smoking History"
                            maxLength={120}
                            error={errors.data?.annotations?.[index]?.fieldName?.message}
                            {...register(`data.annotations.${index}.fieldName`, {
                              validate: (v, all) => {
                                if (isEmpty(v)) return 'Enter a field name';
                                const name = v.trim().toLowerCase();
                                const count = all.data.annotations.filter(
                                  (a) => a.category === category.value && a.fieldName.trim().toLowerCase() === name,
                                ).length;
                                return count > 1 ? 'This field is already listed' : true;
                              },
                              maxLength: { value: 120, message: 'Keep this under 120 characters' },
                            })}
                          />
                        ) : (
                          <span className="flex min-h-11 items-center text-sm font-medium text-slate-800">
                            {field.fieldName}
                          </span>
                        )}
                        <Select
                          aria-label={`${field.custom ? 'Custom field' : field.fieldName} requirement`}
                          options={ANNOTATION_REQUIREMENTS}
                          error={errors.data?.annotations?.[index]?.requirement?.message}
                          {...register(`data.annotations.${index}.requirement`, {
                            required: 'Please choose a requirement',
                          })}
                        />
                        <div className="flex min-h-11 items-center">
                          {field.custom && (
                            <Button size="sm" variant="ghost" icon={Trash2} onClick={() => annotations.remove(index)}>
                              Remove
                            </Button>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                  <Button
                    size="sm"
                    variant="accent"
                    icon={Plus}
                    disabled={customCount >= MAX_CUSTOM_ANNOTATIONS}
                    onClick={() => addAnnotation(category.value)}
                  >
                    Add Annotation Field
                  </Button>
                </div>
              );
            })}
          </div>
          <Textarea
            label="Additional Info"
            className="mt-6"
            rows={4}
            maxLength={LONG_TEXT_MAX}
            hint="Any other data or documentation the cases must come with."
            error={errors.data?.additionalInfo?.message}
            {...register('data.additionalInfo', longText)}
          />
        </RequirementSection>

        {/* 4. Collection & shipping */}
        <RequirementSection number={4} title="Collection & Shipping Information" {...sectionProps('shipping')}>
          <div className={GRID}>
            <Textarea
              label="Required Equipment"
              rows={4}
              maxLength={LONG_TEXT_MAX}
              error={errors.shipping?.requiredEquipment?.message}
              {...register('shipping.requiredEquipment', longText)}
            />
            <Textarea
              label="Specimen Label Requirements"
              rows={4}
              maxLength={LONG_TEXT_MAX}
              error={errors.shipping?.labelRequirements?.message}
              {...register('shipping.labelRequirements', longText)}
            />
            <Textarea
              label="Collection Kit Contents"
              rows={4}
              maxLength={LONG_TEXT_MAX}
              error={errors.shipping?.collectionKitContents?.message}
              {...register('shipping.collectionKitContents', longText)}
            />
            <Textarea
              label="Shipping Kit Contents"
              rows={4}
              maxLength={LONG_TEXT_MAX}
              error={errors.shipping?.shippingKitContents?.message}
              {...register('shipping.shippingKitContents', longText)}
            />
            <SearchableInput
              label="Delivery Destination"
              required
              suggestions={COUNTRY_NAMES}
              placeholder="Search for a country, e.g. United States"
              error={errors.shipping?.deliveryDestination?.message}
              {...register('shipping.deliveryDestination', {
                validate: (v) => {
                  if (isEmpty(v)) return 'Please choose a delivery destination';
                  const name = v.trim().toLowerCase();
                  return COUNTRY_NAMES.some((c) => c.toLowerCase() === name) ? true : 'Choose a country from the list';
                },
              })}
            />
          </div>
        </RequirementSection>

        {/* 5. Project instructions */}
        <RequirementSection number={5} title="Project Instructions" {...sectionProps('instructions')}>
          <div className="space-y-5">
            <Textarea
              label="Collection Instructions"
              rows={4}
              maxLength={LONG_TEXT_MAX}
              error={errors.instructions?.collectionInstructions?.message}
              {...register('instructions.collectionInstructions', longText)}
            />
            <Textarea
              label="Processing/Project Instructions"
              rows={4}
              maxLength={LONG_TEXT_MAX}
              error={errors.instructions?.processingInstructions?.message}
              {...register('instructions.processingInstructions', longText)}
            />
            <Textarea
              label="Packing & Shipping Instructions"
              rows={4}
              maxLength={LONG_TEXT_MAX}
              placeholder="e.g. how each specimen type is stored and shipped"
              error={errors.instructions?.packingShippingInstructions?.message}
              {...register('instructions.packingShippingInstructions', longText)}
            />
          </div>
        </RequirementSection>

        {/* 6. Terms & conditions */}
        <RequirementSection number={6} title="Terms & Conditions" {...sectionProps('terms')}>
          <div className="space-y-5">
            <Textarea
              label="Change / Cancellation Policy"
              rows={3}
              maxLength={LONG_TEXT_MAX}
              error={errors.terms?.changeCancellationPolicy?.message}
              {...register('terms.changeCancellationPolicy', longText)}
            />
            <Textarea
              label="Partial Collection Policy"
              rows={3}
              maxLength={LONG_TEXT_MAX}
              error={errors.terms?.partialCollectionPolicy?.message}
              {...register('terms.partialCollectionPolicy', longText)}
            />
            <Textarea
              label="Shipping Notifications"
              rows={3}
              maxLength={LONG_TEXT_MAX}
              error={errors.terms?.shippingNotifications?.message}
              {...register('terms.shippingNotifications', longText)}
            />
            <Textarea
              label="Other Details"
              rows={3}
              maxLength={LONG_TEXT_MAX}
              error={errors.terms?.otherDetails?.message}
              {...register('terms.otherDetails', longText)}
            />
          </div>
        </RequirementSection>
      </fieldset>

      {!readOnly && (
        <>
          <p className="text-xs text-slate-500">
            Fields marked <span className="text-red-600">*</span> are required.
          </p>

          <div className="sticky bottom-0 z-10 flex flex-col-reverse gap-3 border-t border-slate-100 bg-white py-4 sm:flex-row sm:justify-end">
            <Button variant="secondary" onClick={cancel} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button type="submit" icon={Save} loading={isSubmitting} loadingText="Saving…">
              Save Collection Requirements
            </Button>
          </div>
        </>
      )}
    </form>
  );
}
