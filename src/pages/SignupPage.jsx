import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { ArrowLeft, ArrowRight, Building2, Check, Globe, Hash, Mail, MapPin, User } from 'lucide-react';
import CenteredLayout from '../layouts/CenteredLayout';
import ProgressSteps from '../components/ProgressSteps';
import Input from '../components/Input';
import PasswordInput from '../components/PasswordInput';
import PasswordRequirements from '../components/PasswordRequirements';
import Select from '../components/Select';
import Checkbox from '../components/Checkbox';
import Button from '../components/Button';
import Alert from '../components/Alert';
import { FieldError } from '../components/FieldMessage';
import CompanyProfileFields from '../components/CompanyProfileFields';
import { checkEmailAvailable, signupOrganization } from '../api/organizationApi';
import { useToast } from '../hooks/useToast';
import { getErrorMessage, getFieldErrors } from '../services/errors';
import { ACCOUNT_PURPOSES, ORGANIZATION_TYPES } from '../utils/constants';
import { buildCompanyProfilePayload, emptyCompanyProfile, toFormFieldName } from '../utils/companyProfile';
import { COUNTRIES, findCountry } from '../utils/countries';
import {
  confirmPasswordRules,
  emailRules,
  nameRules,
  newPasswordRules,
  normalizeWebsite,
  phoneRules,
  toE164,
  websiteRules,
} from '../utils/validation';
import { cn } from '../utils/cn';

const STEPS = [
  { title: 'Account', description: 'Your details' },
  { title: 'Organization', description: 'Who you represent' },
  { title: 'Company', description: 'Details & contacts' },
  { title: 'Purpose', description: 'How you’ll use it' },
];

// A parent name ("companyProfile") covers every field nested under it.
const STEP_FIELDS = [
  ['firstName', 'lastName', 'email', 'password', 'confirmPassword', 'phoneCountry', 'phoneNumber', 'acceptTerms'],
  ['organizationType', 'organizationTypeOther', 'organizationName', 'website', 'country', 'stateProvince', 'city', 'registrationNumber'],
  ['companyProfile'],
  ['purposes'],
];

const belongsTo = (fields, name) => fields.some((field) => name === field || name.startsWith(`${field}.`));

// Maps backend DTO field paths back to form fields so server errors land on the right step.
const SERVER_FIELD_MAP = {
  phoneNumber: 'phoneNumber',
  acceptedTerms: 'acceptTerms',
  'organization.name': 'organizationName',
  'organization.type': 'organizationType',
  'organization.typeOther': 'organizationTypeOther',
  'organization.website': 'website',
  'organization.country': 'country',
  'organization.stateProvince': 'stateProvince',
  'organization.city': 'city',
  'organization.registrationNumber': 'registrationNumber',
};

const DEFAULT_VALUES = {
  firstName: '',
  lastName: '',
  email: '',
  password: '',
  confirmPassword: '',
  phoneCountry: 'US',
  phoneNumber: '',
  acceptTerms: false,
  organizationType: '',
  organizationTypeOther: '',
  organizationName: '',
  website: '',
  country: '',
  stateProvince: '',
  city: '',
  registrationNumber: '',
  companyProfile: emptyCompanyProfile(),
  purposes: [],
};

function buildSignupPayload(values) {
  const dialCode = findCountry(values.phoneCountry)?.dialCode ?? '';
  return {
    firstName: values.firstName.trim(),
    lastName: values.lastName.trim(),
    email: values.email.trim().toLowerCase(),
    password: values.password,
    confirmPassword: values.confirmPassword,
    phoneNumber: toE164(dialCode, values.phoneNumber),
    acceptedTerms: values.acceptTerms === true,
    organization: {
      name: values.organizationName.trim(),
      // Self-declared; the backend must treat it as unverified input, never as a permission.
      type: values.organizationType,
      typeOther: values.organizationType === 'OTHER' ? values.organizationTypeOther.trim() : null,
      website: normalizeWebsite(values.website),
      country: values.country,
      stateProvince: values.stateProvince.trim(),
      city: values.city.trim(),
      registrationNumber: values.registrationNumber.trim() || null,
    },
    companyProfile: buildCompanyProfilePayload(values.companyProfile),
    purposes: values.purposes,
  };
}

function SectionHeading({ headingRef, title, description }) {
  return (
    <div className="mb-6">
      <h2 ref={headingRef} tabIndex={-1} className="text-lg font-semibold text-slate-900 focus:outline-none">
        {title}
      </h2>
      <p className="mt-1 text-sm text-slate-500">{description}</p>
    </div>
  );
}

export default function SignupPage() {
  const toast = useToast();
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [formError, setFormError] = useState('');
  const [checkingEmail, setCheckingEmail] = useState(false);
  const headingRefs = useRef([]);
  const hasMounted = useRef(false);

  const form = useForm({ mode: 'onTouched', defaultValues: DEFAULT_VALUES });
  const {
    register,
    handleSubmit,
    trigger,
    watch,
    getValues,
    getFieldState,
    setError,
    formState: { errors, isSubmitting },
  } = form;

  const password = watch('password');
  const organizationType = watch('organizationType');
  const selectedPurposes = watch('purposes') || [];
  const isLastStep = step === STEPS.length - 1;

  // Move focus to the new step's heading so keyboard and screen-reader users follow along.
  useEffect(() => {
    if (!hasMounted.current) {
      hasMounted.current = true;
      return;
    }
    headingRefs.current[step]?.focus();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [step]);

  const goNext = async () => {
    if (checkingEmail) return;
    const valid = await trigger(STEP_FIELDS[step], { shouldFocus: true });
    if (!valid) return;

    // Step 1: don't let the user fill in three more steps with an email that's already registered.
    if (step === 0) {
      setFormError('');
      setCheckingEmail(true);
      try {
        const available = await checkEmailAvailable(getValues('email'));
        if (!available) {
          setError('email', { type: 'server', message: 'An account with this email already exists.' }, { shouldFocus: true });
          return;
        }
      } catch (error) {
        setFormError(getErrorMessage(error, {}, 'We couldn’t check your email right now. Please try again.'));
        return;
      } finally {
        setCheckingEmail(false);
      }
    }

    setStep((s) => Math.min(s + 1, STEPS.length - 1));
  };

  const goBack = () => setStep((s) => Math.max(s - 1, 0));

  const onSubmit = async (values) => {
    setFormError('');
    try {
      // 201 Created: the organization is saved with status PENDING.
      await signupOrganization(buildSignupPayload(values));
      toast.success('Account created', 'Your organization has been submitted for review.');
      navigate('/login', {
        replace: true,
        state: { email: values.email, notice: 'Account created. Your organization is pending review.' },
      });
    } catch (error) {
      const fieldErrors = getFieldErrors(error);
      let firstStep = null;
      fieldErrors.forEach(({ field, message }) => {
        const name = SERVER_FIELD_MAP[field] ?? toFormFieldName(field);
        const owner = STEP_FIELDS.findIndex((fields) => belongsTo(fields, name));
        if (owner === -1) return;
        setError(name, { type: 'server', message });
        if (firstStep === null || owner < firstStep) firstStep = owner;
      });
      // 409: the email is already registered.
      if (error?.response?.status === 409) {
        setError('email', { type: 'server', message: 'An account with this email already exists.' });
        firstStep = 0;
      }
      if (firstStep !== null) setStep(firstStep);

      const message = getErrorMessage(error, {}, 'We couldn’t create your account. Please review the form and try again.');
      setFormError(message);
      toast.error('Signup failed', message);
    }
  };

  // Enter on an intermediate step advances instead of submitting the whole form.
  const handleFormSubmit = (event) => {
    if (!isLastStep) {
      event.preventDefault();
      goNext();
      return;
    }
    handleSubmit(onSubmit)(event);
  };

  // A failed "Continue" doesn't count as a submit, so RHF would only re-check errored fields on blur —
  // the error then vanishes mid-click and shifts the layout under the pointer. Re-check while typing instead.
  const handleFormChange = (event) => {
    const { name } = event.target;
    if (name && getFieldState(name).error) trigger(name);
  };

  const setHeadingRef = (index) => (el) => {
    headingRefs.current[index] = el;
  };

  return (
    <CenteredLayout
      headerRight={
        <p className="text-sm text-slate-500">
          <span className="hidden sm:inline">Already registered? </span>
          <Link to="/login" className="link">
            Sign in
          </Link>
        </p>
      }
    >
      <div className="mb-8 text-center">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">Create your organization account</h1>
        <p className="mx-auto mt-2 max-w-xl text-sm leading-relaxed text-slate-500 sm:text-base">
          Join a verified network of research organizations. Every account is reviewed before marketplace access is granted.
        </p>
      </div>

      <div className="card overflow-hidden">
        <div className="border-b border-slate-100 bg-slate-50/60 px-5 py-5 sm:px-8">
          <ProgressSteps steps={STEPS} current={step} label="Signup progress" />
        </div>

        <form className="px-5 py-7 sm:px-8 sm:py-8" onSubmit={handleFormSubmit} onChange={handleFormChange} noValidate>
          {formError && (
            <Alert type="error" className="mb-6">
              {formError}
            </Alert>
          )}

          {/* All steps stay mounted (just hidden) so values and validation survive Back/Continue. */}
          <fieldset hidden={step !== 0} className="animate-fade-in">
            <legend className="sr-only">Step 1 of 4: Account information</legend>
            <SectionHeading headingRef={setHeadingRef(0)} title="Account information" description="Tell us who you are. Use your work email address." />
            <div className="grid gap-5 sm:grid-cols-2">
              <Input
                label="First name"
                icon={User}
                autoComplete="given-name"
                required
                error={errors.firstName?.message}
                {...register('firstName', nameRules('First name'))}
              />
              <Input
                label="Last name"
                autoComplete="family-name"
                required
                error={errors.lastName?.message}
                {...register('lastName', nameRules('Last name'))}
              />
              <Input
                className="sm:col-span-2"
                label="Work email"
                type="email"
                icon={Mail}
                autoComplete="email"
                inputMode="email"
                placeholder="name@organization.com"
                hint="We’ll send a verification link to this address."
                required
                error={errors.email?.message}
                {...register('email', emailRules)}
              />
              <div className="sm:col-span-2">
                <PasswordInput
                  autoComplete="new-password"
                  required
                  error={errors.password?.message}
                  aria-describedby="password-requirements"
                  {...register('password', newPasswordRules)}
                />
                <PasswordRequirements id="password-requirements" password={password} />
              </div>
              <PasswordInput
                className="sm:col-span-2"
                label="Confirm password"
                autoComplete="new-password"
                required
                error={errors.confirmPassword?.message}
                {...register('confirmPassword', confirmPasswordRules(() => getValues('password')))}
              />

              <fieldset className="sm:col-span-2">
                <legend className="label">
                  Phone number
                  <span className="ml-0.5 text-red-600" aria-hidden="true">
                    *
                  </span>
                </legend>
                <div className="grid grid-cols-[minmax(0,9.5rem)_minmax(0,1fr)] gap-3">
                  <Select aria-label="Country calling code" {...register('phoneCountry', { required: true })}>
                    {COUNTRIES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.code} {c.dialCode}
                      </option>
                    ))}
                  </Select>
                  <Input
                    aria-label="Phone number"
                    type="tel"
                    autoComplete="tel-national"
                    inputMode="tel"
                    placeholder="555 010 2030"
                    required
                    error={errors.phoneNumber?.message}
                    {...register('phoneNumber', phoneRules)}
                  />
                </div>
              </fieldset>

              <Checkbox
                className="sm:col-span-2"
                label={
                  <>
                    I agree to the{' '}
                    <a href="/terms" target="_blank" rel="noopener noreferrer" className="link">
                      Terms of Service
                    </a>{' '}
                    and{' '}
                    <a href="/privacy" target="_blank" rel="noopener noreferrer" className="link">
                      Privacy Policy
                    </a>
                    .
                  </>
                }
                error={errors.acceptTerms?.message}
                {...register('acceptTerms', { required: 'You must accept the Terms of Service and Privacy Policy' })}
              />
            </div>
          </fieldset>

          <fieldset hidden={step !== 1} className="animate-fade-in">
            <legend className="sr-only">Step 2 of 4: Organization information</legend>
            <SectionHeading
              headingRef={setHeadingRef(1)}
              title="Organization information"
              description="Details about the organization you represent. Our team verifies these before granting access."
            />
            <div className="grid gap-5 sm:grid-cols-2">
              <Select
                className="sm:col-span-2"
                label="Organization type"
                placeholder="Select organization type"
                options={ORGANIZATION_TYPES}
                required
                error={errors.organizationType?.message}
                {...register('organizationType', { required: 'Select your organization type' })}
              />
              {organizationType === 'OTHER' && (
                <Input
                  className="sm:col-span-2"
                  label="Describe your organization type"
                  required
                  error={errors.organizationTypeOther?.message}
                  {...register('organizationTypeOther', {
                    validate: (value, all) =>
                      all.organizationType !== 'OTHER' || value.trim().length > 0 || 'Please describe your organization type',
                    maxLength: { value: 120, message: 'Keep this under 120 characters' },
                  })}
                />
              )}
              <Input
                className="sm:col-span-2"
                label="Organization name"
                icon={Building2}
                autoComplete="organization"
                required
                error={errors.organizationName?.message}
                {...register('organizationName', nameRules('Organization name'))}
              />
              <Input
                className="sm:col-span-2"
                label="Organization website"
                icon={Globe}
                type="url"
                inputMode="url"
                autoComplete="url"
                placeholder="www.example.org"
                hint="Optional, but helps speed up verification."
                error={errors.website?.message}
                {...register('website', websiteRules)}
              />
              <Select
                label="Country"
                placeholder="Select country"
                autoComplete="country"
                options={COUNTRIES.map((c) => ({ value: c.code, label: c.name }))}
                required
                error={errors.country?.message}
                {...register('country', { required: 'Select a country' })}
              />
              <Input
                label="State or province"
                autoComplete="address-level1"
                required
                error={errors.stateProvince?.message}
                {...register('stateProvince', nameRules('State or province'))}
              />
              <Input
                label="City"
                icon={MapPin}
                autoComplete="address-level2"
                required
                error={errors.city?.message}
                {...register('city', nameRules('City'))}
              />
              <Input
                label="Business registration number"
                icon={Hash}
                hint="Where applicable (e.g. company or charity number)."
                error={errors.registrationNumber?.message}
                {...register('registrationNumber', { maxLength: { value: 64, message: 'Keep this under 64 characters' } })}
              />
            </div>
          </fieldset>

          <fieldset hidden={step !== 2} className="animate-fade-in">
            <legend className="sr-only">Step 3 of 4: Company details and contacts</legend>
            <SectionHeading
              headingRef={setHeadingRef(2)}
              title="Company details & contacts"
              description="Tell us more about your company and who we can contact. Our team reviews these before granting access."
            />
            <CompanyProfileFields form={form} />
          </fieldset>

          <fieldset hidden={step !== 3} className="animate-fade-in" aria-describedby={errors.purposes ? 'purposes-error' : undefined}>
            <legend className="sr-only">Step 4 of 4: Account purpose</legend>
            <SectionHeading
              headingRef={setHeadingRef(3)}
              title="How will you use the platform?"
              description="Select all that apply. This tailors your workspace — it does not grant any permissions."
            />
            <div className="grid gap-3 sm:grid-cols-2">
              {ACCOUNT_PURPOSES.map((purpose) => {
                const checked = selectedPurposes.includes(purpose.value);
                return (
                  <label
                    key={purpose.value}
                    className={cn(
                      'group relative flex cursor-pointer gap-3 rounded-xl border p-4 transition-all duration-150',
                      'has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-cyan-500 has-[:focus-visible]:ring-offset-2',
                      checked ? 'border-navy-600 bg-navy-50/60 shadow-sm' : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50',
                    )}
                  >
                    <input
                      type="checkbox"
                      value={purpose.value}
                      className="sr-only"
                      {...register('purposes', {
                        validate: (value) => (Array.isArray(value) && value.length > 0) || 'Select at least one option',
                      })}
                    />
                    <span
                      className={cn(
                        'mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors',
                        checked ? 'border-navy-700 bg-navy-700 text-white' : 'border-slate-300 bg-white',
                      )}
                      aria-hidden="true"
                    >
                      {checked && <Check className="h-3.5 w-3.5" />}
                    </span>
                    <span>
                      <span className="block text-sm font-semibold text-slate-900">{purpose.label}</span>
                      <span className="mt-0.5 block text-xs leading-relaxed text-slate-500">{purpose.description}</span>
                    </span>
                  </label>
                );
              })}
            </div>
            <FieldError id="purposes-error">{errors.purposes?.message}</FieldError>
          </fieldset>

          <div className="mt-8 flex flex-col-reverse gap-3 border-t border-slate-100 pt-6 sm:flex-row sm:items-center sm:justify-between">
            {step > 0 ? (
              <Button variant="secondary" icon={ArrowLeft} onClick={goBack} disabled={isSubmitting}>
                Back
              </Button>
            ) : (
              <span className="hidden sm:block" />
            )}
            {isLastStep ? (
              <Button type="submit" size="lg" loading={isSubmitting} loadingText="Creating account…" icon={Check}>
                Create Account
              </Button>
            ) : (
              <Button type="submit" size="lg" iconRight={ArrowRight} loading={checkingEmail} loadingText="Checking email…">
                Continue
              </Button>
            )}
          </div>
        </form>
      </div>

      <p className="mt-6 text-center text-xs leading-relaxed text-slate-400">
        Registration does not grant marketplace access. Your organization will be reviewed by our compliance team.
      </p>
    </CenteredLayout>
  );
}
