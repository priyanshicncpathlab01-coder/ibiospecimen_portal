import { useId } from 'react';
import { Building, CalendarDays, Check, Landmark, Mail, MapPin, Package, Receipt, User, Users } from 'lucide-react';
import Input from './Input';
import Textarea from './Textarea';
import { FieldError } from './FieldMessage';
import { COMPANY_TYPES, CONTACT_ROLES } from '../utils/constants';
import { PRODUCTS_SERVICES_MAX } from '../utils/companyProfile';
import { EMAIL_PATTERN } from '../utils/validation';
import { cn } from '../utils/cn';

// Every field lives under this key, in both the signup form and the dashboard edit form.
const P = 'companyProfile';
const MIN_YEAR = 1800;
const MAX_EMPLOYEES = 10_000_000;

const requiredText = (label, max) => ({
  required: `${label} is required`,
  maxLength: { value: max, message: `Keep this under ${max} characters` },
  validate: (value) => value.trim().length > 0 || `${label} is required`,
});

const optionalText = (max) => ({
  maxLength: { value: max, message: `Keep this under ${max} characters` },
});

function SubHeading({ title, description }) {
  return (
    <div className="sm:col-span-2">
      <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
      {description && <p className="mt-0.5 text-xs text-slate-500">{description}</p>}
    </div>
  );
}

/**
 * "Company details & contacts" fields. Takes the whole useForm() result so it can sit inside any form
 * whose values have a `companyProfile` object (see emptyCompanyProfile()).
 */
export default function CompanyProfileFields({ form }) {
  const {
    register,
    watch,
    trigger,
    getFieldState,
    formState: { errors },
  } = form;
  const err = errors.companyProfile ?? {};
  const typesId = useId();
  const currentYear = new Date().getFullYear();

  const companyTypes = watch(`${P}.companyTypes`) || [];
  const productsLength = (watch(`${P}.productsServices`) || '').length;

  // A contact's name and email validate each other: clear the partner's stale error as soon as this one changes.
  const withPartner = (field, partnerName) => ({
    ...field,
    onChange: (event) => {
      const result = field.onChange(event);
      if (getFieldState(partnerName).error) trigger(partnerName);
      return result;
    },
  });

  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <SubHeading title="Company details" />

      <Textarea
        className="sm:col-span-2"
        label="Full address"
        icon={MapPin}
        rows={3}
        autoComplete="street-address"
        placeholder={'Street and number\nPostal code'}
        hint="Street and postal code of your main business location."
        required
        error={err.address?.message}
        {...register(`${P}.address`, requiredText('Full address', 500))}
      />
      <Input
        label="VAT ID"
        icon={Receipt}
        placeholder="e.g. DE123456789"
        hint="Only for EU-registered companies"
        error={err.vatId?.message}
        {...register(`${P}.vatId`, optionalText(32))}
      />
      <Input
        label="Place of registration"
        icon={Landmark}
        hint="e.g. the commercial register's city."
        error={err.placeOfRegistration?.message}
        {...register(`${P}.placeOfRegistration`, optionalText(120))}
      />
      <Input
        label="Year of foundation"
        icon={CalendarDays}
        inputMode="numeric"
        maxLength={4}
        placeholder={String(currentYear - 10)}
        required
        error={err.yearOfFoundation?.message}
        {...register(`${P}.yearOfFoundation`, {
          validate: (value) => {
            const text = String(value).trim();
            if (!text) return 'Year of foundation is required';
            const year = Number(text);
            if (!/^\d{4}$/.test(text) || year < MIN_YEAR || year > currentYear) {
              return `Enter a year between ${MIN_YEAR} and ${currentYear}`;
            }
            return true;
          },
        })}
      />
      <Input
        label="Total number of employees"
        icon={Users}
        inputMode="numeric"
        placeholder="e.g. 50"
        required
        error={err.employeeCount?.message}
        {...register(`${P}.employeeCount`, {
          validate: (value) => {
            const text = String(value).trim();
            if (!text) return 'Total number of employees is required';
            if (!/^\d+$/.test(text) || Number(text) < 1) return 'Enter a whole number of 1 or more (digits only)';
            if (Number(text) > MAX_EMPLOYEES) return 'Enter a realistic number of employees';
            return true;
          },
        })}
      />
      <Textarea
        className="sm:col-span-2"
        label="Other business locations"
        icon={Building}
        rows={2}
        hint="If you have more than one business location, please specify"
        error={err.otherLocations?.message}
        {...register(`${P}.otherLocations`, optionalText(1000))}
      />

      <fieldset className="sm:col-span-2" aria-describedby={err.companyTypes ? `${typesId}-error` : `${typesId}-hint`}>
        <legend className="label">
          Type of company
          <span className="ml-0.5 text-red-600" aria-hidden="true">
            *
          </span>
        </legend>
        <p id={`${typesId}-hint`} className="-mt-0.5 mb-2.5 text-xs text-slate-500">
          Check all that apply.
        </p>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {COMPANY_TYPES.map((type) => {
            const checked = companyTypes.includes(type.value);
            return (
              <label
                key={type.value}
                className={cn(
                  'flex cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-3 transition-all duration-150',
                  'has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-cyan-500 has-[:focus-visible]:ring-offset-2',
                  checked ? 'border-navy-600 bg-navy-50/60 shadow-sm' : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50',
                  err.companyTypes && !checked && 'border-red-300',
                )}
              >
                <input
                  type="checkbox"
                  value={type.value}
                  className="sr-only"
                  {...register(`${P}.companyTypes`, {
                    validate: (value) => (Array.isArray(value) && value.length > 0) || 'Select at least one type of company',
                  })}
                />
                <span
                  className={cn(
                    'flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors',
                    checked ? 'border-navy-700 bg-navy-700 text-white' : 'border-slate-300 bg-white',
                  )}
                  aria-hidden="true"
                >
                  {checked && <Check className="h-3.5 w-3.5" />}
                </span>
                <span className="text-sm font-semibold leading-tight text-slate-900">{type.label}</span>
              </label>
            );
          })}
        </div>
        <FieldError id={`${typesId}-error`}>{err.companyTypes?.message}</FieldError>
      </fieldset>

      {companyTypes.includes('OTHER') && (
        <Input
          className="sm:col-span-2"
          label="Please specify the type of company"
          required
          error={err.companyTypeOther?.message}
          {...register(`${P}.companyTypeOther`, {
            validate: (value, all) =>
              !all.companyProfile.companyTypes?.includes('OTHER') ||
              value.trim().length > 0 ||
              'Please specify the type of company',
            maxLength: { value: 120, message: 'Keep this under 120 characters' },
          })}
        />
      )}

      <Textarea
        className="sm:col-span-2"
        label="Products / services offered"
        icon={Package}
        rows={4}
        maxLength={PRODUCTS_SERVICES_MAX}
        hint={`${productsLength} / ${PRODUCTS_SERVICES_MAX} characters`}
        required
        error={err.productsServices?.message}
        {...register(`${P}.productsServices`, requiredText('Products / services offered', PRODUCTS_SERVICES_MAX))}
      />

      <div className="border-t border-slate-100 pt-5 sm:col-span-2">
        <SubHeading
          title="Contact information"
          description="The Managing Director is required. For the other roles, fill in both name and email, or leave both empty."
        />
      </div>

      {CONTACT_ROLES.map((role, i) => {
        const nameName = `${P}.contacts.${i}.name`;
        const emailName = `${P}.contacts.${i}.email`;
        const contactErrors = err.contacts?.[i];
        const partnerOf = (all) => all.companyProfile.contacts[i];

        const nameField = register(nameName, {
          maxLength: { value: 120, message: 'Name must be at most 120 characters' },
          validate: (value, all) => {
            if (value.trim()) return true;
            if (role.required) return `${role.label}'s name is required`;
            return !partnerOf(all).email.trim() || 'Enter a name for this contact, or clear the email';
          },
        });
        const emailField = register(emailName, {
          maxLength: { value: 254, message: 'Email address is too long' },
          validate: (value, all) => {
            const email = value.trim();
            if (!email) {
              if (role.required) return `${role.label}'s email is required`;
              return !partnerOf(all).name.trim() || 'Enter an email for this contact, or clear the name';
            }
            return EMAIL_PATTERN.test(email) || 'Enter a valid email address';
          },
        });

        return (
          <fieldset key={role.value} className="rounded-xl border border-slate-200 p-4 sm:col-span-2 sm:p-5">
            <legend className="float-left mb-3 w-full text-sm font-semibold text-slate-900">
              {role.label}
              {role.required ? (
                <span className="ml-0.5 text-red-600" aria-hidden="true">
                  *
                </span>
              ) : (
                <span className="ml-1.5 text-xs font-normal text-slate-400">Optional</span>
              )}
            </legend>
            <div className="clear-left grid gap-4 sm:grid-cols-2">
              <Input
                label="Name"
                icon={User}
                autoComplete="off"
                required={role.required}
                error={contactErrors?.name?.message}
                {...withPartner(nameField, emailName)}
              />
              <Input
                label="Email"
                type="email"
                icon={Mail}
                inputMode="email"
                autoComplete="off"
                placeholder="name@company.com"
                required={role.required}
                error={contactErrors?.email?.message}
                {...withPartner(emailField, nameName)}
              />
            </div>
          </fieldset>
        );
      })}
    </div>
  );
}
