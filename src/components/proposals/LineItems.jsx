import { Plus, Trash2 } from 'lucide-react';
import Button from '../Button';
import Input from '../Input';
import Textarea from '../Textarea';
import { FieldError } from '../FieldMessage';
import { cn } from '../../utils/cn';
import { LIMITS, emptyLineItem, formatMoney } from '../../utils/proposals';

/** Read-only calculated amount, styled like a disabled input so it lines up with the editable fields. */
export function CalculatedField({ label, value, id }) {
  return (
    <div>
      <p className="label" id={`${id}-label`}>
        {label}
      </p>
      <output
        aria-labelledby={`${id}-label`}
        className="flex h-11 items-center rounded-lg border border-slate-200 bg-slate-50 px-3.5 text-sm font-semibold tabular-nums text-slate-900"
      >
        {value}
      </output>
    </div>
  );
}

/**
 * "Line Item N" cards with Title, Description, Quantity, Base Price and the calculated Net Price / Net Subtotal.
 * Numbering follows the position, so removing a line renumbers the rest. At least one line always stays.
 * `labels` can rename the Title, Base Price and Net Subtotal fields (e.g. Product Type, Unit Price, Line Total).
 * `fixed`: the lines are a request's own line items (Request page › Create Proposal): Title and Description are
 * read-only, lines can't be added or removed, and only Quantity (a whole number) and the price are entered.
 */
const DEFAULT_LABELS = { title: 'Title', basePrice: 'Base Price', netSubtotal: 'Net Subtotal' };

const HEAD = 'border-b border-slate-200 bg-slate-50 px-3 py-3 text-xs font-semibold text-slate-600';
const CELL = 'border-b border-slate-100 px-3 py-3 align-top';
const READ_ONLY = 'input bg-slate-50 text-slate-900';

/** An editable amount cell: a bare input with its error underneath (the column header is its visual label). */
function AmountCell({ label, error, name, register, ...props }) {
  const id = `proposal-${name.replace(/\./g, '-')}`;
  return (
    <div>
      <input
        id={id}
        type="number"
        aria-label={label}
        aria-required="true"
        aria-invalid={error ? 'true' : 'false'}
        aria-describedby={error ? `${id}-error` : undefined}
        className={cn('input text-right tabular-nums', error && 'input-error')}
        {...props}
        {...register(name)}
      />
      <FieldError id={`${id}-error`}>{error}</FieldError>
    </div>
  );
}

/**
 * Outline Items of a proposal quoting a request's own line items (Request page › Create Proposal), one row per line:
 * Line Item, Product Type and Description come from the request and are read-only; Quantity and Unit Price are the
 * supplier's; Line Total is calculated. Same form fields, validation and pricing as the card layout.
 */
function FixedLineItemsTable({ fields, register, errors, pricing, money, labels }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200" tabIndex={0} role="region" aria-label="Outline items">
      <table className="w-full min-w-[56rem] border-separate border-spacing-0 bg-white text-left text-sm">
        <thead>
          <tr>
            <th scope="col" className={cn(HEAD, 'w-20 text-center')}>Line Item</th>
            <th scope="col" className={cn(HEAD, 'min-w-[11rem]')}>{labels.title}</th>
            <th scope="col" className={cn(HEAD, 'min-w-[16rem]')}>Description</th>
            <th scope="col" className={cn(HEAD, 'w-32 text-right')}>
              Quantity<span className="ml-0.5 text-red-600" aria-hidden="true">*</span>
            </th>
            <th scope="col" className={cn(HEAD, 'w-40 text-right')}>
              {labels.basePrice}<span className="ml-0.5 text-red-600" aria-hidden="true">*</span>
            </th>
            <th scope="col" className={cn(HEAD, 'w-40 text-right')}>{labels.netSubtotal}</th>
          </tr>
        </thead>
        <tbody>
          {fields.map((field, index) => {
            const p = `lineItems.${index}`;
            const number = index + 1;
            const line = pricing.lines[index] ?? { netSubtotal: '0' };
            return (
              <tr key={field.id}>
                <td className={cn(CELL, 'text-center')}>
                  <span
                    className="inline-flex h-11 min-w-[2.5rem] items-center justify-center rounded-lg bg-navy-50 px-2 text-sm font-semibold tabular-nums text-navy-700"
                    aria-label={`Line item ${number}`}
                  >
                    {number}
                  </span>
                </td>
                <td className={CELL}>
                  <input
                    aria-label={`${labels.title}, line item ${number}`}
                    readOnly
                    aria-readonly="true"
                    className={READ_ONLY}
                    {...register(`${p}.title`)}
                  />
                  <FieldError>{errors[`${p}.title`]}</FieldError>
                </td>
                <td className={CELL}>
                  <textarea
                    aria-label={`Description, line item ${number}`}
                    readOnly
                    aria-readonly="true"
                    rows={2}
                    placeholder="No description in the request"
                    className={cn(READ_ONLY, 'h-auto min-h-[2.75rem] resize-y py-2.5')}
                    {...register(`${p}.description`)}
                  />
                  <FieldError>{errors[`${p}.description`]}</FieldError>
                </td>
                <td className={CELL}>
                  <AmountCell
                    name={`${p}.quantity`}
                    register={register}
                    label={`Quantity, line item ${number}`}
                    inputMode="numeric"
                    min="1"
                    step="1"
                    error={errors[`${p}.quantity`]}
                  />
                </td>
                <td className={CELL}>
                  <AmountCell
                    name={`${p}.basePrice`}
                    register={register}
                    label={`${labels.basePrice}, line item ${number}`}
                    inputMode="decimal"
                    min="0"
                    step="any"
                    error={errors[`${p}.basePrice`]}
                  />
                </td>
                <td className={cn(CELL, 'text-right')}>
                  <output
                    aria-label={`${labels.netSubtotal}, line item ${number}`}
                    className="flex h-11 items-center justify-end rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm font-semibold tabular-nums text-slate-900"
                  >
                    {money(line.netSubtotal)}
                  </output>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export default function LineItems({ fields, append, remove, register, errors, pricing, currency, disabled, fixed = false, labels = DEFAULT_LABELS }) {
  const money = (v) => formatMoney(v, currency);
  if (fixed) {
    return (
      <div className="space-y-4">
        <FixedLineItemsTable
          fields={fields}
          register={register}
          errors={errors}
          pricing={pricing}
          money={money}
          labels={{ ...labels, basePrice: `${labels.basePrice} (${currency})` }}
        />
        {errors.lineItems && <p className="field-error">{errors.lineItems}</p>}
      </div>
    );
  }
  return (
    <div className="space-y-4">
      <ol className="space-y-4">
        {fields.map((field, index) => {
          const p = `lineItems.${index}`;
          const line = pricing.lines[index] ?? { netPrice: '0', netSubtotal: '0' };
          return (
            <li key={field.id} className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
              <div className="flex items-center justify-between gap-3">
                <h4 className="text-sm font-semibold text-slate-900">Line Item {index + 1}</h4>
                {fields.length > 1 && !disabled && !fixed && (
                  <Button
                    size="sm"
                    variant="ghost"
                    icon={Trash2}
                    onClick={() => remove(index)}
                    className="text-red-600 hover:bg-red-50 hover:text-red-700"
                    aria-label={`Remove line item ${index + 1}`}
                  >
                    Remove
                  </Button>
                )}
              </div>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <Input
                  label={labels.title}
                  required={!fixed}
                  readOnly={fixed}
                  aria-readonly={fixed ? 'true' : undefined}
                  inputClassName={fixed ? 'bg-slate-50 text-slate-900' : undefined}
                  hint={fixed ? 'From the request. Can’t be changed.' : undefined}
                  maxLength={LIMITS.title}
                  error={errors[`${p}.title`]}
                  className="sm:col-span-2"
                  {...register(`${p}.title`)}
                />
                <Textarea
                  label="Description"
                  required={!fixed}
                  readOnly={fixed}
                  aria-readonly={fixed ? 'true' : undefined}
                  placeholder={fixed ? 'No description in the request' : undefined}
                  rows={3}
                  maxLength={LIMITS.description}
                  error={errors[`${p}.description`]}
                  inputClassName={fixed ? 'bg-slate-50 text-slate-900' : undefined}
                  className="sm:col-span-2"
                  {...register(`${p}.description`)}
                />
                <Input
                  label="Quantity"
                  required={fixed}
                  type="number"
                  inputMode={fixed ? 'numeric' : 'decimal'}
                  min={fixed ? '1' : '0'}
                  step={fixed ? '1' : 'any'}
                  hint={fixed ? 'A positive whole number.' : undefined}
                  error={errors[`${p}.quantity`]}
                  {...register(`${p}.quantity`)}
                />
                <Input
                  label={`${labels.basePrice} (${currency})`}
                  required={fixed}
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="any"
                  error={errors[`${p}.basePrice`]}
                  {...register(`${p}.basePrice`)}
                />
                <CalculatedField id={`line-${field.id}-net`} label="Net Price" value={money(line.netPrice)} />
                <CalculatedField id={`line-${field.id}-subtotal`} label={labels.netSubtotal} value={money(line.netSubtotal)} />
              </div>
            </li>
          );
        })}
      </ol>
      {errors.lineItems && <p className="field-error">{errors.lineItems}</p>}
      {!disabled && !fixed && fields.length < LIMITS.lineItems && (
        <Button variant="secondary" icon={Plus} onClick={() => append(emptyLineItem())}>
          Add Line Item
        </Button>
      )}
    </div>
  );
}
