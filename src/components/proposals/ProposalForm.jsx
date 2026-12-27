import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useFieldArray, useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { Eye, FileText, Save, Send, X } from 'lucide-react';
import Alert from '../Alert';
import Button from '../Button';
import Checkbox from '../Checkbox';
import Input from '../Input';
import Select from '../Select';
import Textarea from '../Textarea';
import Dialog from '../requests/Dialog';
import RequirementSection from '../requests/collection/RequirementSection';
import SearchableInput from '../requests/collection/SearchableInput';
import AddressCard from './AddressCard';
import ChoiceGroup from './ChoiceGroup';
import LineItems, { CalculatedField } from './LineItems';
import ProposalPreview from './ProposalPreview';
import Questionnaire from './Questionnaire';
import SupplementalFiles from './SupplementalFiles';
import { proposalService } from '../../services/proposalService';
import { getErrorMessage, getFieldErrors } from '../../services/errors';
import { useToast } from '../../hooks/useToast';
import { HBS_AGREEMENT_NAME, SUPPORT_EMAIL } from '../../config';
import { specimenLabel } from '../../utils/requests';
import {
  LIMITS,
  PROPOSAL_TYPES,
  TURNAROUND_UNITS,
  YES_NO,
  calculatePricing,
  currencyLabel,
  formatMoney,
  legalEntityLabel,
  localToday,
  quotesRequestLines,
  sectionOf,
  taxCategoryLabel,
  toFormPath,
  toFormValues,
  toPayload,
  validateProposal,
  withCalculatedTotals,
} from '../../utils/proposals';

export const UNSAVED_KEY = 'proposal:unsaved';
export const BILLING_MANAGEMENT_PATH = '/dashboard/billing/legal-entities';
const SECTIONS = ['details', 'pricing', 'description', 'files', 'addresses', 'timing', 'questionnaire'];
const GRID = 'grid gap-5 sm:grid-cols-2';
const requestLabel = (r) => `${r.requestNumber} · ${specimenLabel(r)}`;
const addressLine = (a) =>
  [a.name, [a.street, a.city, [a.state, a.postalCode].filter(Boolean).join(' '), a.country].filter(Boolean).join(', ')]
    .filter(Boolean)
    .join(' - ');

/** Read-only view of the current form values, for Preview Proposal. */
function formToView(values, pricing, options, attachments, requests) {
  const shipping = options?.shippingAddresses?.find((s) => s.key === values.shippingAddressKey)?.address ?? null;
  const entity = options?.legalEntities?.find((e) => legalEntityLabel(e) === String(values.legalEntity ?? '').trim());
  const tax = options?.taxCategories?.find((t) => taxCategoryLabel(t) === String(values.taxCategory ?? '').trim());
  const request = requests.find((r) => String(r.id) === String(values.requestId));
  return {
    proposalType: values.proposalType,
    taxCategoryName: tax?.name,
    requestLabel: request ? requestLabel(request) : '',
    currency: values.currency,
    lineItems: values.lineItems.map((l, i) => ({ ...l, ...pricing.lines[i] })),
    netSubtotal: pricing.netSubtotal,
    shipping: pricing.shipping,
    freeShipping: values.freeShipping,
    tax: pricing.tax,
    discountPercent: values.discountPercent,
    total: pricing.total,
    feePercent: options?.transactionFeePercent,
    fee: pricing.fee,
    payout: pricing.payout,
    message: values.message,
    shippingAddress: shipping,
    billingAddress: entity ? { ...entity.billingAddress, name: entity.legalName } : null,
    shipsToClient: values.shipsToClient,
    turnaroundMin: values.turnaroundMin,
    turnaroundMax: values.turnaroundMax,
    turnaroundUnit: values.turnaroundUnit,
    noExpiration: values.noExpiration,
    expirationDate: values.expirationDate,
    questionnaire: values.questionnaire,
    attachments,
  };
}

// Wording of the line-item fields when the proposal answers a request (Request page › Create Proposal)
const REQUEST_LINE_LABELS = { title: 'Product Type', basePrice: 'Unit Price', netSubtotal: 'Line Total' };
const REQUEST_ERROR_WORDING = { 'Enter a title': 'Enter the product type', 'Enter a base price': 'Enter a unit price' };
// Pricing section text when the lines are a request's own line items
const REQUEST_PRICING_NOTE =
  'The line items below are this request’s product requirements. Enter your quantity and unit price for every line item. Line Total = Quantity × Unit Price; the Total Proposal Amount is the sum of the line totals plus any shipping and tax you enter.';
const withRequestWording = (errors) =>
  Object.fromEntries(Object.entries(errors).map(([path, message]) => [path, REQUEST_ERROR_WORDING[message] ?? message]));

/**
 * New-proposal defaults for a proposal answering `request`: its Request ID is fixed, and there is one line per request
 * line item (fetched with the request from the database), with its line number, product type and description.
 * Quantity and unit price start empty: the supplier enters them, and they are stored only on the proposal, never on
 * the request.
 */
function requestDefaults(values, request) {
  const lines = request.collectionLineItems?.lineItems ?? [];
  return {
    ...values,
    requestId: String(request.id),
    lineItems: lines.length
      ? lines.slice(0, LIMITS.lineItems).map((l) => ({
          title: String(l.productType ?? ''),
          description: String(l.description ?? ''),
          quantity: '',
          basePrice: '',
          requestLineItem: l.lineItem,
        }))
      : values.lineItems,
  };
}

/**
 * Create / edit a proposal. `saved` is the server's copy (null for a new proposal).
 * `lockedRequest` (optional): the request this proposal answers. Its Request ID is shown read-only and always sent,
 * so the proposal can only be linked to that request. Save as Draft accepts a partially
 * complete proposal; Submit checks every mandatory field first, here and again on the server. Amounts shown are a
 * live preview; the server recalculates them on every save.
 * `onSaved(response, mode)` runs after a confirmed save ('draft') or submit ('submit').
 */
export default function ProposalForm({ saved, options, optionsLoading, requests, requestsLoading, lockedRequest, onSaved, onCancel, onDirtyChange }) {
  const toast = useToast();
  const [proposalId, setProposalId] = useState(saved?.id ?? null);
  const [attachments, setAttachments] = useState(saved?.attachments ?? []);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(null); // 'draft' | 'submit' | null
  const [previewing, setPreviewing] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [warningDismissed, setWarningDismissed] = useState(false);
  const [openSections, setOpenSections] = useState(() => new Set(SECTIONS));
  // A second click (or Enter) can land before React re-renders the button as busy
  const inFlight = useRef(false);
  // After the first Save/Submit attempt, errors follow every change: 'draft' | 'submit' | null
  const checkMode = useRef(null);
  const contextRef = useRef({ options, attachments });
  contextRef.current = { options, attachments };

  const { register, control, watch, getValues, setValue, reset, formState: { isDirty } } = useForm({
    defaultValues: lockedRequest && !saved ? requestDefaults(toFormValues(null, options), lockedRequest) : toFormValues(saved, options),
  });
  const lineItems = useFieldArray({ control, name: 'lineItems' });
  const values = watch();
  const pricing = useMemo(
    () => calculatePricing(values, options?.transactionFeePercent ?? 0),
    // watch() returns a new object each render; JSON keeps the recalculation to real changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [JSON.stringify(values), options?.transactionFeePercent],
  );
  const money = (v) => formatMoney(v, values.currency);
  // The lines are the request's own line items: product type and description fixed, supplier enters quantity and price
  const fixedLines = Boolean(lockedRequest) || quotesRequestLines(values);

  useEffect(() => {
    onDirtyChange?.(isDirty);
  }, [isDirty, onDirtyChange]);

  // Unsaved data parked before visiting Billing Management comes back here
  useEffect(() => {
    try {
      const parked = JSON.parse(sessionStorage.getItem(UNSAVED_KEY) ?? 'null');
      if (parked && (parked.id ?? null) === (saved?.id ?? null) && (parked.lockedRequestId ?? null) === (lockedRequest?.id ?? null) && parked.values) {
        sessionStorage.removeItem(UNSAVED_KEY);
        reset(parked.values, { keepDefaultValues: true });
        toast.info('Unsaved changes restored', 'Your proposal is as you left it.');
      }
    } catch {
      sessionStorage.removeItem(UNSAVED_KEY);
    }
    // Once, on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep errors in step with the fields once the user has tried to save
  useEffect(() => {
    const sub = watch((current) => {
      if (checkMode.current) {
        setErrors(validateProposal(current, checkMode.current === 'submit', contextRef.current));
      }
    });
    return () => sub.unsubscribe();
  }, [watch]);

  // Free shipping: shipping is zero and its input is disabled. No expiry: the date is cleared and disabled.
  const freeShipping = values.freeShipping;
  const noExpiration = values.noExpiration;
  useEffect(() => {
    if (freeShipping) setValue('shippingCost', '0.0', { shouldDirty: true });
  }, [freeShipping, setValue]);
  useEffect(() => {
    if (noExpiration) setValue('expirationDate', '', { shouldDirty: true });
  }, [noExpiration, setValue]);

  const openSectionsFor = (found) => {
    const wanted = new Set(Object.keys(found).map(sectionOf));
    setOpenSections((prev) => new Set([...prev, ...wanted]));
    // Focus the first field with a problem once its section is open
    const first = Object.keys(found)[0];
    setTimeout(() => {
      const el = document.querySelector(`[name="${CSS.escape(first)}"]`);
      el?.focus({ preventScroll: false });
      el?.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
    }, 50);
  };

  /** Saves a draft or submits. Returns the server's copy, or null when nothing was saved. */
  const save = useCallback(async (mode) => {
    if (inFlight.current) return null;
    const current = getValues();
    const found = validateProposal(current, mode === 'submit', { options, attachments });
    checkMode.current = mode;
    setErrors(found);
    if (Object.keys(found).length) {
      setFormError(mode === 'submit'
        ? 'Please complete the highlighted fields before submitting.'
        : 'Please correct the highlighted fields before saving.');
      setPreviewing(false);
      openSectionsFor(found);
      return null;
    }
    inFlight.current = true;
    setBusy(mode);
    setFormError('');
    try {
      let payload = toPayload(current, options);
      // A proposal opened from the Request page always stays linked to that request
      if (lockedRequest) payload.requestId = lockedRequest.id;
      // Quoting a request's lines: send the calculated totals so the server checks them against its own calculation
      if (lockedRequest || quotesRequestLines(current)) {
        payload = withCalculatedTotals(payload, current, calculatePricing(current, options?.transactionFeePercent ?? 0));
      }
      let id = proposalId;
      let result;
      if (mode === 'submit') {
        if (!id) {
          id = (await proposalService.create(payload)).id;
          setProposalId(id);
        }
        result = await proposalService.submit(id, payload);
      } else {
        result = id ? await proposalService.update(id, payload) : await proposalService.create(payload);
      }
      setProposalId(result.id);
      setAttachments(result.attachments ?? []);
      reset(current);
      checkMode.current = null;
      setErrors({});
      if (mode === 'submit') toast.success(lockedRequest ? 'Proposal submitted successfully.' : 'Proposal submitted successfully');
      else toast.success('Draft saved', 'You can come back and finish this proposal later.');
      onSaved?.(result, mode);
      return result;
    } catch (err) {
      const fieldErrors = Object.fromEntries(getFieldErrors(err).map(({ field, message }) => [toFormPath(field), message]));
      if (Object.keys(fieldErrors).length) {
        setErrors(fieldErrors);
        setPreviewing(false);
        openSectionsFor(fieldErrors);
      }
      setFormError(getErrorMessage(err, {
        404: 'This proposal no longer exists. Start a new one.',
        409: 'This proposal has already been submitted or was changed elsewhere. Reload the page to see the latest version.',
      }, mode === 'submit' ? 'We couldn’t submit the proposal. Please try again.' : 'We couldn’t save the draft. Please try again.'));
      return null;
    } finally {
      inFlight.current = false;
      setBusy(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [getValues, options, attachments, proposalId, reset, toast, onSaved]);

  const ensureSaved = async () => (await save('draft'))?.id ?? null;

  const parkUnsaved = () => {
    try {
      sessionStorage.setItem(UNSAVED_KEY, JSON.stringify({ id: proposalId, lockedRequestId: lockedRequest?.id ?? null, values: getValues() }));
    } catch {
      // Storage full or disabled: the link still works, the data just isn't kept
    }
  };

  const shownErrors = fixedLines ? withRequestWording(errors) : errors;
  const err = (path) => shownErrors[path];
  const sectionHasError = (key) => Object.keys(errors).some((p) => sectionOf(p) === key);
  const section = (key) => ({
    open: openSections.has(key),
    onToggle: (isOpen) =>
      setOpenSections((prev) => {
        const next = new Set(prev);
        if (isOpen) next.add(key);
        else next.delete(key);
        return next;
      }),
    hasError: sectionHasError(key),
  });

  const taxCategories = options?.taxCategories ?? [];
  const legalEntities = options?.legalEntities ?? [];
  const shippingAddresses = options?.shippingAddresses ?? [];
  const currencies = options?.currencies?.length ? options.currencies : ['USD'];
  const selectedShipping = shippingAddresses.find((s) => s.key === values.shippingAddressKey)?.address;
  const selectedEntity = legalEntities.find((e) => legalEntityLabel(e) === String(values.legalEntity ?? '').trim());
  const agreementNotice = HBS_AGREEMENT_NAME
    ? `Any general terms and conditions contained in the Description and/or Supplemental File(s) attached shall be of no effect, as set forth in the ${HBS_AGREEMENT_NAME}.`
    : null;

  const actions = (
    <div className="flex flex-col-reverse gap-3 border-t border-slate-200 pt-6 sm:flex-row sm:flex-wrap sm:justify-end">
      <Button variant="ghost" icon={X} onClick={() => (isDirty ? setConfirmCancel(true) : onCancel())} disabled={Boolean(busy)}>
        Cancel
      </Button>
      <Button variant="secondary" icon={Save} onClick={() => save('draft')} loading={busy === 'draft'} loadingText="Saving…" disabled={Boolean(busy)}>
        Save as Draft
      </Button>
      {previewing ? (
        <Button variant="secondary" icon={FileText} onClick={() => setPreviewing(false)} disabled={Boolean(busy)}>
          Back to editing
        </Button>
      ) : (
        <Button variant="secondary" icon={Eye} onClick={() => { setPreviewing(true); window.scrollTo({ top: 0, behavior: 'smooth' }); }} disabled={Boolean(busy)}>
          Preview Proposal
        </Button>
      )}
      <Button icon={Send} onClick={() => save('submit')} loading={busy === 'submit'} loadingText="Submitting…" disabled={Boolean(busy)}>
        Submit Proposal
      </Button>
    </div>
  );

  return (
    <div className="space-y-6">
      {formError && <Alert type="error">{formError}</Alert>}

      {previewing && (
        <>
          <Alert type="info" title="Preview">
            This is how your proposal reads. Amounts are recalculated by the server when you save or submit.
          </Alert>
          <ProposalPreview view={formToView(values, pricing, options, attachments, requests)} />
        </>
      )}

      {/* Kept mounted while previewing so nothing typed is lost */}
      <form noValidate autoComplete="off" onSubmit={(e) => e.preventDefault()} className={previewing ? 'hidden' : 'space-y-4'}>
        {/* 1. Proposal type, tax category, request */}
        <RequirementSection number={1} title="Proposal Type" description="See User Guide for more information." {...section('details')}>
          <div className="space-y-6">
            <ChoiceGroup name="proposalType" legend="Proposal Type" options={PROPOSAL_TYPES} register={register} required error={err('proposalType')} />
            <div className={GRID}>
              {taxCategories.length ? (
                <SearchableInput
                  label="Tax Category"
                  required
                  placeholder="Search tax categories"
                  suggestions={taxCategories.map(taxCategoryLabel)}
                  hint="Select a tax category that best describes the items you will be supplying."
                  error={err('taxCategory')}
                  {...register('taxCategory')}
                />
              ) : (
                <Input
                  label="Tax Category"
                  disabled
                  placeholder={optionsLoading ? 'Loading tax categories…' : 'No tax categories configured'}
                  hint={optionsLoading
                    ? 'Select a tax category that best describes the items you will be supplying.'
                    : 'Select a tax category that best describes the items you will be supplying. No approved tax categories have been configured yet, so this isn’t required for now.'}
                  error={err('taxCategory')}
                />
              )}
              {lockedRequest ? (
                <Input
                  label="Request ID"
                  value={lockedRequest.requestNumber}
                  readOnly
                  aria-readonly="true"
                  inputClassName="bg-slate-50 font-semibold text-slate-900"
                  hint="This proposal is submitted against this request. The Request ID can’t be changed."
                  error={err('requestId')}
                />
              ) : fixedLines ? (
                // A saved proposal quoting a request's line items stays linked to that request
                <Input
                  label="Company request"
                  value={(() => {
                    const linked = requests.find((r) => String(r.id) === String(values.requestId));
                    return linked ? requestLabel(linked) : String(values.requestId ?? '');
                  })()}
                  readOnly
                  aria-readonly="true"
                  inputClassName="bg-slate-50 font-semibold text-slate-900"
                  hint="This proposal quotes this request’s line items, so the request can’t be changed."
                  error={err('requestId')}
                />
              ) : (
                <Select
                  label="Company request"
                  hint={requestsLoading ? 'Loading your requests…' : 'Optional. Link this proposal to one of your company requests.'}
                  error={err('requestId')}
                  {...register('requestId')}
                >
                  <option value="">Not linked to a request</option>
                  {requests.map((r) => (
                    <option key={r.id} value={String(r.id)}>
                      {requestLabel(r)}
                    </option>
                  ))}
                </Select>
              )}
            </div>
          </div>
        </RequirementSection>

        {/* 2. Pricing */}
        <RequirementSection
          number={2}
          title="Pricing"
          description="Enter each payment line item as a separate line item."
          {...section('pricing')}
        >
          <div className="space-y-6">
            <p className="text-sm leading-relaxed text-slate-600">
              {fixedLines
                ? REQUEST_PRICING_NOTE
                : 'Enter each payment line item as a separate line item. Please outline the project line items as expected to be completed. The line items you submit must match how they’ll be invoiced.'}
            </p>
            <div className={GRID}>
              <Select label="Currency" required error={err('currency')} {...register('currency')}>
                {currencies.map((c) => (
                  <option key={c} value={c}>
                    {currencyLabel(c)}
                  </option>
                ))}
              </Select>
              <div>
                <p className="label">Transaction Fee Assignment</p>
                <p className="flex h-11 items-center rounded-lg border border-slate-200 bg-slate-50 px-3.5 text-sm font-semibold text-slate-900">
                  Supplier Pays: {optionsLoading ? '…' : `${Number(options?.transactionFeePercent ?? 0)}%`}
                </p>
                <p className="hint">Set by the platform. It is deducted from your payout and never added to the client’s total.</p>
              </div>
            </div>

            <div>
              <h3 className="text-sm font-semibold text-slate-900">Outline Line Items</h3>
              <Alert type="info" className="mt-3">
                Please outline the line items in your proposal according to how your invoices will be structured. The line
                items in your invoices must match the structure of the line items you’ve outlined below. Otherwise, your
                invoices may be rejected.
                {SUPPORT_EMAIL && (
                  <>
                    {' '}If you have any questions, please email{' '}
                    <a className="font-semibold underline" href={`mailto:${SUPPORT_EMAIL}`}>
                      {SUPPORT_EMAIL}
                    </a>
                    .
                  </>
                )}
              </Alert>
            </div>

            <LineItems
              fields={lineItems.fields}
              append={lineItems.append}
              remove={lineItems.remove}
              register={register}
              errors={shownErrors}
              pricing={pricing}
              currency={values.currency}
              fixed={fixedLines}
              labels={fixedLines ? REQUEST_LINE_LABELS : undefined}
            />

            <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 sm:p-5">
              <h3 className="text-sm font-semibold text-slate-900">Pricing Summary</h3>
              <div className={`${GRID} mt-4`}>
                <CalculatedField id="net-subtotal" label="Net Subtotal" value={money(pricing.netSubtotal)} />
                <Input
                  label={`Included Discount (%)`}
                  type="number"
                  inputMode="decimal"
                  min="0"
                  max="100"
                  step="any"
                  hint="Applied once, inside each line’s net price."
                  error={err('discountPercent')}
                  {...register('discountPercent')}
                />
                <div className="space-y-2">
                  <Input
                    label={`Shipping & Handling Cost (${values.currency})`}
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="any"
                    disabled={freeShipping}
                    error={err('shippingCost')}
                    {...register('shippingCost')}
                  />
                  <Checkbox label="This proposal has free shipping" {...register('freeShipping')} />
                </div>
                <Input
                  label={`Tax Amount (${values.currency})`}
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="any"
                  error={err('taxAmount')}
                  {...register('taxAmount')}
                />
              </div>
              <dl className="mt-5 space-y-1.5 border-t border-slate-200 pt-4 text-sm">
                <div className="flex justify-between gap-4 text-base font-semibold text-slate-900">
                  <dt>Total Proposal Amount</dt>
                  <dd className="tabular-nums" aria-live="polite">{money(pricing.total)}</dd>
                </div>
                <div className="flex justify-between gap-4 text-xs text-slate-500">
                  <dt>Supplier transaction fee ({Number(options?.transactionFeePercent ?? 0)}% of net subtotal, paid by supplier)</dt>
                  <dd className="tabular-nums">− {money(pricing.fee)}</dd>
                </div>
                <div className="flex justify-between gap-4 text-xs text-slate-500">
                  <dt>Estimated supplier payout</dt>
                  <dd className="tabular-nums">{money(pricing.payout)}</dd>
                </div>
              </dl>
            </div>
          </div>
        </RequirementSection>

        {/* 3. Description */}
        <RequirementSection number={3} title="Description" description="Describe the proposal and project." {...section('description')}>
          <div className="space-y-4">
            <p className="text-sm text-slate-600">
              Please note that Supplier pricing and other information marked confidential by Supplier must be treated as such.
            </p>
            {!warningDismissed && (
              <div className="relative">
                <Alert type="warning" className="pr-12">
                  Do not include any Sensitive Personal Data (e.g. data consisting of racial or ethnic origin, political
                  opinions, religious or philosophical beliefs, or trade union membership, genetic data, biometric data, data
                  concerning health or data concerning a natural person’s sex life or sexual orientation) or potentially
                  regulated information in messages or attachments.
                </Alert>
                <button
                  type="button"
                  onClick={() => setWarningDismissed(true)}
                  aria-label="Dismiss this warning"
                  className="absolute right-2 top-2 rounded-lg p-1.5 text-amber-700 hover:bg-amber-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            )}
            <Textarea
              label="Message"
              rows={8}
              maxLength={LIMITS.message}
              hint="Describe the proposal and project. Do not include identifiable donor information."
              error={err('message')}
              {...register('message')}
            />
          </div>
        </RequirementSection>

        {/* 4. Files */}
        <RequirementSection number={4} title="Upload Supplemental Files" description="Supporting documents and ICF templates." {...section('files')}>
          <SupplementalFiles
            proposalId={proposalId}
            attachments={attachments}
            onChange={setAttachments}
            rules={options?.attachmentRules}
            ensureSaved={ensureSaved}
            agreementNotice={agreementNotice}
          />
        </RequirementSection>

        {/* 5. Addresses and shipment */}
        <RequirementSection number={5} title="Addresses & Shipment" description="Supplier shipping address and billing legal entity." {...section('addresses')}>
          <div className="space-y-8">
            <div className="space-y-4">
              <h3 className="text-sm font-semibold text-slate-900">Supplier Shipping Address</h3>
              <Select
                label="Choose a shipping address"
                className="sm:max-w-xl"
                hint={!optionsLoading && !shippingAddresses.length
                  ? 'No shipping address on file yet. Add your company’s registered address on the Dashboard.'
                  : undefined}
                error={err('shippingAddressKey')}
                {...register('shippingAddressKey')}
              >
                <option value="">{optionsLoading ? 'Loading addresses…' : 'Choose a shipping address'}</option>
                {shippingAddresses.map((s) => (
                  <option key={s.key} value={s.key}>
                    {addressLine(s.address)}
                  </option>
                ))}
              </Select>
              {selectedShipping && <AddressCard address={selectedShipping} />}
            </div>

            <div className="space-y-4">
              <h3 className="text-sm font-semibold text-slate-900">Billing Address (Legal Entity)</h3>
              <SearchableInput
                label="Choose a billing legal entity"
                className="sm:max-w-xl"
                placeholder="-- Please select a legal entity and associated billing address --"
                suggestions={legalEntities.map(legalEntityLabel)}
                hint="This will be the entity entering into this SOW, responsible for Service delivery, and that will invoice for this SOW."
                error={err('legalEntity')}
                disabled={optionsLoading}
                {...register('legalEntity')}
              />
              <Alert type="info">
                Don’t see the correct billing address? Only billing addresses connected to legal entities are available for
                selection. Visit{' '}
                <Link to={BILLING_MANAGEMENT_PATH} onClick={parkUnsaved} className="font-semibold underline">
                  billing management
                </Link>{' '}
                to create or link up a billing address with a legal entity.
              </Alert>
              {selectedEntity && <AddressCard address={{ ...selectedEntity.billingAddress, name: selectedEntity.legalName }} nameLabel="Legal Entity" />}
            </div>

            <ChoiceGroup
              name="shipsToClient"
              legend="This SOW involves a shipment to the client"
              options={YES_NO}
              register={register}
              error={err('shipsToClient')}
            />
          </div>
        </RequirementSection>

        {/* 6. Turnaround and expiration */}
        <RequirementSection number={6} title="Turnaround Time & Expiration" description="Estimated time range for delivery." {...section('timing')}>
          <div className="space-y-6">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Turnaround Time</h3>
              <p className="mt-1 text-sm text-slate-600">Estimated time range for delivery.</p>
              <div className="mt-4 grid gap-5 sm:grid-cols-3">
                <Input label="Min" required type="number" inputMode="numeric" min="0" step="1" error={err('turnaroundMin')} {...register('turnaroundMin')} />
                <Input label="Max" required type="number" inputMode="numeric" min="0" step="1" error={err('turnaroundMax')} {...register('turnaroundMax')} />
                <Select label="Units" required placeholder="Select units" options={TURNAROUND_UNITS} error={err('turnaroundUnit')} {...register('turnaroundUnit')} />
              </div>
            </div>
            <div className="space-y-3 sm:max-w-xs">
              <Input
                label="Expiration Date"
                required={!noExpiration}
                type="date"
                min={localToday()}
                disabled={noExpiration}
                error={err('expirationDate')}
                {...register('expirationDate')}
              />
              <Checkbox label="This proposal does not expire" {...register('noExpiration')} />
            </div>
          </div>
        </RequirementSection>

        {/* 7. Questionnaire */}
        <RequirementSection
          number={7}
          title="Human Biological Samples Questionnaire"
          description="All eleven questions are required to submit."
          {...section('questionnaire')}
        >
          <Questionnaire register={register} watch={watch} errors={errors} />
        </RequirementSection>
      </form>

      {actions}

      {confirmCancel && (
        <Dialog title="Discard unsaved changes?" onClose={() => setConfirmCancel(false)}>
          <div className="space-y-5">
            <p className="text-sm leading-relaxed text-slate-600">
              You have changes that haven’t been saved. If you leave now they will be lost. Use Save as Draft to keep them.
            </p>
            <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:justify-end">
              <Button variant="secondary" onClick={() => setConfirmCancel(false)}>
                Keep editing
              </Button>
              <Button
                variant="danger"
                onClick={() => {
                  setConfirmCancel(false);
                  onDirtyChange?.(false);
                  onCancel();
                }}
              >
                Discard changes
              </Button>
            </div>
          </div>
        </Dialog>
      )}
    </div>
  );
}
