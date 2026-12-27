import { useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Lock, Save } from 'lucide-react';
import Alert from '../Alert';
import Button from '../Button';
import Checkbox from '../Checkbox';
import Input from '../Input';
import Select from '../Select';
import { bankingService } from '../../services/bankingService';
import { getFieldErrors } from '../../services/errors';
import { useToast } from '../../hooks/useToast';
import { COUNTRIES } from '../../utils/countries';
import { cn } from '../../utils/cn';
import {
  ACCOUNT_NUMBER_PATTERN,
  ACCOUNT_NUMBER_TYPES,
  BANK_ACCOUNT_TYPES,
  CURRENCIES,
  CUSTOMER_ID_PATTERN,
  IFSC_PATTERN,
  INDIAN_ACCOUNT_NUMBER_PATTERN,
  MICR_PATTERN,
  PAYMENT_METHODS,
  SWIFT_PATTERN,
  bankingErrorMessage,
  isInternationalTransfer,
  isValidIban,
  maskAccountNumber,
  normalizeAccountNumber,
  normalizeCustomerId,
} from '../../utils/banking';

const COUNTRY_OPTIONS = COUNTRIES.map((c) => ({ value: c.code, label: c.name }));
const code = (v) => String(v ?? '').replace(/\s/g, '').toUpperCase();
const requiredText = (message) => (v) => (String(v ?? '').trim() ? true : message);
const digitsOnly = (v) => String(v ?? '').replace(/\D/g, '');

/** Wraps a register() result so what the user types is cleaned (e.g. digits only) before the form sees it. */
function sanitized(registration, clean) {
  return {
    ...registration,
    onChange: (event) => {
      const next = clean(event.target.value);
      if (next !== event.target.value) event.target.value = next;
      return registration.onChange(event);
    },
  };
}

const emptyAddress = { street: '', city: '', state: '', postalCode: '', country: '' };

function addressDefaults(address) {
  return {
    street: address?.street ?? '',
    city: address?.city ?? '',
    state: address?.state ?? '',
    postalCode: address?.postalCode ?? '',
    country: address?.country ?? '',
  };
}

function cleanAddress(address) {
  return {
    street: address.street.trim(),
    city: address.city.trim(),
    state: address.state.trim(),
    postalCode: address.postalCode.trim(),
    country: address.country,
  };
}

function SectionTitle({ children }) {
  return <legend className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-400">{children}</legend>;
}

/** Street, city, state/province, postal code and country, registered under `name` (e.g. "beneficiaryAddress"). */
export function AddressFields({ name, label, register, errors }) {
  const err = errors[name] ?? {};
  return (
    <div className="space-y-4">
      <Input
        label={`${label} — street address`}
        required
        autoComplete="off"
        error={err.street?.message}
        {...register(`${name}.street`, {
          validate: requiredText('Please enter the street address'),
          maxLength: { value: 200, message: 'Keep the street address under 200 characters' },
        })}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          label="City"
          required
          autoComplete="off"
          error={err.city?.message}
          {...register(`${name}.city`, {
            validate: requiredText('Please enter the city'),
            maxLength: { value: 100, message: 'Keep the city under 100 characters' },
          })}
        />
        <Input
          label="State / Province"
          required
          autoComplete="off"
          error={err.state?.message}
          {...register(`${name}.state`, {
            validate: requiredText('Please enter the state or province'),
            maxLength: { value: 100, message: 'Keep this under 100 characters' },
          })}
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          label="Postal code"
          required
          autoComplete="off"
          error={err.postalCode?.message}
          {...register(`${name}.postalCode`, {
            validate: requiredText('Please enter the postal code'),
            maxLength: { value: 20, message: 'Keep the postal code under 20 characters' },
          })}
        />
        <Select
          label="Country"
          required
          placeholder="Choose a country"
          options={COUNTRY_OPTIONS}
          error={err.country?.message}
          {...register(`${name}.country`, { required: 'Please choose a country' })}
        />
      </div>
    </div>
  );
}

/**
 * Add / edit form inside the bank account dialog. `account` is the account being edited, or undefined to add one.
 * Calls `onSaved` only after the backend confirmed the save. Typed values live in the form only and are never stored.
 * `configured` is false while the server has no encryption key: the form still opens, but warns that nothing can be
 * saved, and the backend refuses the save (503) rather than storing anything unencrypted.
 */
export default function BankAccountForm({ account, isFirst, configured = true, onSaved, onCancel }) {
  const toast = useToast();
  const isEdit = Boolean(account);
  const [formError, setFormError] = useState('');
  // react-hook-form's isSubmitting disables the button, but a fast double press or Enter can land first
  const inFlight = useRef(false);
  const {
    register,
    handleSubmit,
    watch,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    mode: 'onTouched',
    defaultValues: {
      beneficiaryName: account?.beneficiaryName ?? '',
      beneficiaryAddress: isEdit ? addressDefaults(account.beneficiaryAddress) : emptyAddress,
      accountNumberType: account?.accountNumberType ?? 'ACCOUNT_NUMBER',
      accountNumber: '',
      confirmAccountNumber: '',
      accountType: account?.accountType ?? '',
      bankName: account?.bankName ?? '',
      swiftCode: account?.swiftCode ?? '',
      ifscCode: account?.ifscCode ?? '',
      micrCode: account?.micrCode ?? '',
      // Never prefilled: the full value isn't sent to the browser. Blank on edit keeps the stored one.
      customerId: '',
      branchName: account?.branchName ?? '',
      bankBranchAddress: isEdit ? addressDefaults(account.bankBranchAddress) : emptyAddress,
      paymentMethod: account?.paymentMethod ?? '',
      currency: account?.currency ?? '',
      primary: account?.primary ?? false,
    },
  });

  const numberType = watch('accountNumberType');
  const isIban = numberType === 'IBAN';
  const typeChanged = isEdit && numberType !== account.accountNumberType;
  const numberRequired = !isEdit || typeChanged;
  const accountNumber = watch('accountNumber');
  const branchCountry = watch('bankBranchAddress.country');
  const swiftRequired = isInternationalTransfer({
    paymentMethod: watch('paymentMethod'),
    beneficiaryCountry: watch('beneficiaryAddress.country'),
    branchCountry,
  });
  const ifscRequired = branchCountry === 'IN';
  const indianBank = branchCountry === 'IN';
  const cleanAccountNumber = (v) => (isIban ? v : digitsOnly(v));
  const numberLabel = isIban ? 'IBAN' : 'Account number';

  const onSubmit = async (values) => {
    if (inFlight.current) return;
    inFlight.current = true;
    setFormError('');
    const payload = {
      beneficiaryName: values.beneficiaryName.trim(),
      beneficiaryAddress: cleanAddress(values.beneficiaryAddress),
      accountNumberType: values.accountNumberType,
      // On edit, null keeps the stored number
      accountNumber: normalizeAccountNumber(values.accountNumber) || null,
      accountType: values.accountType,
      bankName: values.bankName.trim(),
      swiftCode: code(values.swiftCode) || null,
      ifscCode: code(values.ifscCode) || null,
      micrCode: digitsOnly(values.micrCode) || null,
      // On edit, null keeps the stored Customer ID
      customerId: normalizeCustomerId(values.customerId) || null,
      branchName: values.branchName.trim() || null,
      bankBranchAddress: cleanAddress(values.bankBranchAddress),
      paymentMethod: values.paymentMethod,
      currency: values.currency,
      primary: isFirst || values.primary,
    };
    try {
      const saved = isEdit
        ? await bankingService.updateAccount(account.id, payload)
        : await bankingService.createAccount(payload);
      toast.success(isEdit ? 'Bank account updated successfully.' : 'Bank account added successfully.');
      onSaved(saved);
    } catch (error) {
      getFieldErrors(error).forEach(({ field, message }, index) => {
        setError(field, { type: 'server', message }, { shouldFocus: index === 0 });
      });
      setFormError(
        bankingErrorMessage(
          error,
          {
            404: 'This bank account no longer exists. Close this form and refresh the page.',
            503: 'Banking details can’t be saved yet because secure storage isn’t configured on the server. Nothing was saved.',
          },
          'We couldn’t save the bank account. Nothing was changed.',
        ),
      );
    } finally {
      inFlight.current = false;
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate autoComplete="off" className="space-y-6">
      {formError && <Alert type="error">{formError}</Alert>}
      {!configured && !formError && (
        <Alert type="warning" title="Secure storage isn’t configured">
          The server has no banking encryption key yet, so this bank account can’t be saved. Ask your platform
          administrator to set BANKING_ENCRYPTION_KEY. Nothing you enter will be stored unencrypted.
        </Alert>
      )}

      {/* 1–2. Beneficiary */}
      <fieldset className="space-y-4">
        <SectionTitle>Beneficiary information</SectionTitle>
        <Input
          label="Beneficiary full name"
          required
          autoComplete="off"
          hint="Exact legal name of the person or business registered on the bank account."
          error={errors.beneficiaryName?.message}
          {...register('beneficiaryName', {
            validate: requiredText('Please enter the beneficiary’s full legal name'),
            maxLength: { value: 120, message: 'Keep this under 120 characters' },
          })}
        />
        <AddressFields name="beneficiaryAddress" label="Beneficiary address" register={register} errors={errors} />
      </fieldset>

      {/* 3. Account number or IBAN */}
      <fieldset className="space-y-4 border-t border-slate-100 pt-5">
        <SectionTitle>Bank account information</SectionTitle>
        <div>
          <p className="label" id="number-type-label">
            Account Number or IBAN
            <span className="ml-0.5 text-red-600" aria-hidden="true">
              *
            </span>
          </p>
          <div role="radiogroup" aria-labelledby="number-type-label" className="inline-flex rounded-lg border border-slate-300 bg-white p-0.5 shadow-sm">
            {ACCOUNT_NUMBER_TYPES.map((t) => (
              <label
                key={t.value}
                className={cn(
                  'cursor-pointer rounded-md px-3 py-1.5 text-sm font-medium transition-colors focus-within:ring-2 focus-within:ring-cyan-500',
                  numberType === t.value ? 'bg-navy-50 text-navy-800' : 'text-slate-600 hover:bg-slate-50',
                )}
              >
                <input type="radio" value={t.value} className="sr-only" {...register('accountNumberType')} />
                {t.label}
              </label>
            ))}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label={numberLabel}
            required={numberRequired}
            icon={Lock}
            spellCheck={false}
            autoComplete="off"
            inputMode={isIban ? 'text' : 'numeric'}
            placeholder={isIban ? 'e.g. DE89 3704 0044 0532 0130 00' : 'e.g. 001234567890'}
            hint={
              isEdit && !typeChanged
                ? `Saved: ${maskAccountNumber(account.accountNumberLast4)}. Leave blank to keep it.`
                : isIban
                  ? 'Starts with a 2-letter country code. Spaces are fine.'
                  : indianBank
                    ? 'Digits only, 9 to 18 of them. Leading zeros are kept.'
                    : 'Digits only. Leading zeros are kept.'
            }
            error={errors.accountNumber?.message}
            {...sanitized(
              register('accountNumber', {
                validate: (v, all) => {
                  const n = normalizeAccountNumber(v);
                  const changed = isEdit && all.accountNumberType !== account.accountNumberType;
                  if (!n) return isEdit && !changed ? true : `Please enter the ${all.accountNumberType === 'IBAN' ? 'IBAN' : 'account number'}`;
                  if (all.accountNumberType === 'IBAN') return isValidIban(n) ? true : 'Enter a valid IBAN (check for typos)';
                  if (all.bankBranchAddress.country === 'IN') {
                    return INDIAN_ACCOUNT_NUMBER_PATTERN.test(n) ? true : 'Indian bank account numbers must be 9 to 18 digits';
                  }
                  return ACCOUNT_NUMBER_PATTERN.test(n) ? true : 'Account number must be 4 to 34 digits';
                },
                deps: ['confirmAccountNumber'],
              }),
              cleanAccountNumber,
            )}
          />
          <Input
            label={`Confirm ${isIban ? 'IBAN' : 'account number'}`}
            required={numberRequired || Boolean(accountNumber)}
            icon={Lock}
            spellCheck={false}
            autoComplete="off"
            inputMode={isIban ? 'text' : 'numeric'}
            // Typing it twice catches mistakes, so it can't be pasted from the first box
            onPaste={(event) => event.preventDefault()}
            error={errors.confirmAccountNumber?.message}
            {...sanitized(
              register('confirmAccountNumber', {
                validate: (v, all) => {
                  const first = normalizeAccountNumber(all.accountNumber);
                  if (!first) return true;
                  return normalizeAccountNumber(v) === first ? true : 'The two entries do not match';
                },
              }),
              cleanAccountNumber,
            )}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Select
            label="Account type"
            required
            placeholder="Choose a type"
            options={BANK_ACCOUNT_TYPES}
            error={errors.accountType?.message}
            {...register('accountType', { required: 'Please choose an account type' })}
          />
          <Input
            label="CIF / Customer ID"
            icon={Lock}
            spellCheck={false}
            autoComplete="off"
            placeholder="e.g. 00012345678"
            hint={
              isEdit && account.customerIdLast4
                ? `Saved: ${maskAccountNumber(account.customerIdLast4)}. Leave blank to keep it.`
                : 'Optional. Customer number issued by your bank, as on your passbook or statement.'
            }
            error={errors.customerId?.message}
            {...sanitized(
              register('customerId', {
                validate: (v) => {
                  const c = normalizeCustomerId(v);
                  if (!c) return true;
                  return CUSTOMER_ID_PATTERN.test(c) ? true : 'CIF / Customer ID can contain only letters and digits (up to 32)';
                },
              }),
              (v) => v.toUpperCase(),
            )}
          />
        </div>
      </fieldset>

      {/* 4–6. Bank */}
      <fieldset className="space-y-4 border-t border-slate-100 pt-5">
        <SectionTitle>Bank information</SectionTitle>
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Bank name"
            required
            autoComplete="off"
            hint="Official name of the beneficiary’s bank."
            error={errors.bankName?.message}
            {...register('bankName', {
              validate: requiredText('Please enter the bank name'),
              maxLength: { value: 120, message: 'Keep this under 120 characters' },
            })}
          />
          <Input
            label="SWIFT / BIC code"
            required={swiftRequired}
            spellCheck={false}
            autoComplete="off"
            placeholder="e.g. DEUTDEFF or DEUTDEFF500"
            hint={swiftRequired ? 'Required for international bank transfers. 8 or 11 characters.' : '8 or 11 characters. Required for international transfers.'}
            error={errors.swiftCode?.message}
            {...register('swiftCode', {
              validate: (v, all) => {
                const c = code(v);
                if (!c) {
                  const international = isInternationalTransfer({
                    paymentMethod: all.paymentMethod,
                    beneficiaryCountry: all.beneficiaryAddress.country,
                    branchCountry: all.bankBranchAddress.country,
                  });
                  return international ? 'SWIFT/BIC code is required for international bank transfers' : true;
                }
                return SWIFT_PATTERN.test(c) ? true : 'Enter a valid 8 or 11-character SWIFT/BIC code';
              },
            })}
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Branch name"
            autoComplete="off"
            error={errors.branchName?.message}
            {...register('branchName', { maxLength: { value: 120, message: 'Keep this under 120 characters' } })}
          />
          <Input
            label="IFSC code"
            required={ifscRequired}
            spellCheck={false}
            autoComplete="off"
            placeholder="e.g. ABCD0123456"
            hint={ifscRequired ? 'Required for banks in India.' : 'Only for banks in India.'}
            error={errors.ifscCode?.message}
            maxLength={11}
            {...sanitized(
              register('ifscCode', {
                validate: (v, all) => {
                  const c = code(v);
                  if (!c) return all.bankBranchAddress.country === 'IN' ? 'IFSC code is required for banks in India' : true;
                  return IFSC_PATTERN.test(c) ? true : 'Enter a valid 11-character IFSC code (e.g. ABCD0123456)';
                },
              }),
              (v) => v.toUpperCase(),
            )}
          />
        </div>
        <Input
          label="MICR code"
          spellCheck={false}
          autoComplete="off"
          inputMode="numeric"
          maxLength={9}
          placeholder="e.g. 400002001"
          hint="Optional. 9 digits, printed at the bottom of your cheques."
          error={errors.micrCode?.message}
          className="sm:w-1/2 sm:pr-2"
          {...sanitized(
            register('micrCode', {
              validate: (v) => {
                const m = digitsOnly(v);
                if (!m) return true;
                return MICR_PATTERN.test(m) ? true : 'MICR code must be exactly 9 digits';
              },
            }),
            digitsOnly,
          )}
        />
        <AddressFields name="bankBranchAddress" label="Bank branch address" register={register} errors={errors} />
      </fieldset>

      {/* Payment preferences (used by the Payment information card) */}
      <fieldset className="space-y-4 border-t border-slate-100 pt-5">
        <SectionTitle>Payment preferences</SectionTitle>
        <div className="grid gap-4 sm:grid-cols-2">
          <Select
            label="Payment method"
            required
            placeholder="Choose a method"
            options={PAYMENT_METHODS}
            error={errors.paymentMethod?.message}
            {...register('paymentMethod', { required: 'Please choose a payment method', deps: ['swiftCode'] })}
          />
          <Select
            label="Currency"
            required
            placeholder="Choose a currency"
            options={CURRENCIES}
            error={errors.currency?.message}
            {...register('currency', { required: 'Please choose a currency' })}
          />
        </div>
        {isFirst ? (
          <p className="text-xs text-slate-500">Your first bank account becomes the default account for payments.</p>
        ) : account?.primary ? (
          <p className="text-xs text-slate-500">This is your default account for payments.</p>
        ) : (
          <Checkbox label="Use as the default account for payments" {...register('primary')} />
        )}
      </fieldset>

      <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:justify-end">
        <Button variant="secondary" onClick={onCancel} disabled={isSubmitting}>
          Cancel
        </Button>
        <Button type="submit" icon={Save} loading={isSubmitting} loadingText="Saving…">
          Save Bank Account
        </Button>
      </div>
    </form>
  );
}
