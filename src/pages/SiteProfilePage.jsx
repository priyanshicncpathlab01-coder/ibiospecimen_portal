import { useCallback, useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Loader2, Mail, RefreshCw, Save, UserRound } from 'lucide-react';
import AppLayout from '../layouts/AppLayout';
import Input from '../components/Input';
import Select from '../components/Select';
import Button from '../components/Button';
import Alert from '../components/Alert';
import SearchableInput from '../components/requests/collection/SearchableInput';
import { EmptyState } from '../components/BookmarkPage';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { siteProfileService } from '../services/siteProfileService';
import { getErrorMessage, getFieldErrors } from '../services/errors';
import { IS_DEMO_MODE } from '../config';
import { COUNTRIES } from '../utils/countries';
import { emailRules, nameRules } from '../utils/validation';
import {
  BUSINESS_ROLES,
  DEFAULT_COUNTRY,
  DEFAULT_TIME_ZONE,
  PHONE_PATTERN,
  TIME_ZONES,
  countryCodeForName,
  countryName,
  normalizePhone,
  timeZoneForLabel,
  timeZoneLabel,
} from '../utils/siteProfile';

const COUNTRY_NAMES = COUNTRIES.map((c) => c.name);
const TIME_ZONE_LABELS = TIME_ZONES.map((tz) => tz.label);

// Saved values win; India and New Delhi are used only for fields never saved.
function toFormValues(profile) {
  return {
    email: profile?.email ?? '',
    firstName: profile?.firstName ?? '',
    lastName: profile?.lastName ?? '',
    jobTitle: profile?.jobTitle ?? '',
    phoneNumber: profile?.phoneNumber ?? '',
    country: countryName(profile?.country || DEFAULT_COUNTRY),
    businessRole: profile?.businessRole ?? '',
    timeZone: timeZoneLabel(profile?.timeZone || DEFAULT_TIME_ZONE),
  };
}

function toPayload(values) {
  return {
    firstName: values.firstName.trim(),
    lastName: values.lastName.trim(),
    jobTitle: values.jobTitle.trim(),
    phoneNumber: normalizePhone(values.phoneNumber),
    country: countryCodeForName(values.country),
    businessRole: values.businessRole,
    timeZone: timeZoneForLabel(values.timeZone),
  };
}

const jobTitleRules = {
  required: 'Job title is required',
  maxLength: { value: 120, message: 'Job title must be at most 120 characters' },
  validate: (value) => value.trim().length > 0 || 'Job title is required',
};

const phoneRules = {
  validate: (value) => {
    if (!value?.trim()) return true;
    return PHONE_PATTERN.test(normalizePhone(value)) || 'Enter a valid phone number with country code, e.g. +91 98765 43210';
  },
};

const countryRules = {
  required: 'Country is required',
  validate: (value) => Boolean(countryCodeForName(value)) || 'Select a country from the list',
};

const timeZoneRules = {
  required: 'Time zone is required',
  validate: (value) => Boolean(timeZoneForLabel(value)) || 'Select a time zone from the list',
};

function ProfileForm({ profile, onSaved }) {
  const toast = useToast();
  const { refreshUser } = useAuth();
  const [formError, setFormError] = useState('');
  // Blocks a second submit that slips in before the button re-renders as disabled
  const submittingRef = useRef(false);

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ mode: 'onTouched', defaultValues: toFormValues(profile) });

  const onSubmit = async (values) => {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setFormError('');
    try {
      const saved = await siteProfileService.updateMyProfile(toPayload(values));
      reset(toFormValues(saved));
      onSaved(saved);
      toast.success('Profile updated successfully.');
      // The header shows the signed-in name; refresh it. A failure here doesn't undo the save.
      refreshUser().catch(() => {});
    } catch (error) {
      getFieldErrors(error).forEach(({ field, message }, index) => {
        setError(field, { type: 'server', message }, { shouldFocus: index === 0 });
      });
      const message = getErrorMessage(error, {}, 'We couldn’t update your profile. Please try again.');
      setFormError(message);
      toast.error('Couldn’t update profile', message);
    } finally {
      submittingRef.current = false;
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="card p-6 sm:p-8" aria-labelledby="site-profile-form-heading">
      <h2 id="site-profile-form-heading" className="sr-only">
        Profile details
      </h2>
      {formError && (
        <Alert type="error" title="Profile not updated" className="mb-6">
          {formError}
        </Alert>
      )}
      <div className="grid grid-cols-1 gap-x-6 gap-y-5 md:grid-cols-2">
        <Input
          label="Email"
          type="email"
          required
          readOnly
          icon={Mail}
          autoComplete="email"
          inputClassName="cursor-not-allowed bg-slate-50 text-slate-600"
          hint="Your sign-in email can’t be changed here."
          error={errors.email?.message}
          {...register('email', emailRules)}
        />
        <Input
          label="First Name"
          required
          autoComplete="given-name"
          error={errors.firstName?.message}
          {...register('firstName', nameRules('First name'))}
        />
        <Input
          label="Last Name"
          required
          autoComplete="family-name"
          error={errors.lastName?.message}
          {...register('lastName', nameRules('Last name'))}
        />
        <Input
          label="Job Title"
          required
          autoComplete="organization-title"
          error={errors.jobTitle?.message}
          {...register('jobTitle', jobTitleRules)}
        />
        <Input
          label="Phone"
          type="tel"
          autoComplete="tel"
          placeholder="+91 98765 43210"
          hint="Optional. Include the country code."
          error={errors.phoneNumber?.message}
          {...register('phoneNumber', phoneRules)}
        />
        <SearchableInput
          label="Country"
          required
          suggestions={COUNTRY_NAMES}
          placeholder="Search countries"
          error={errors.country?.message}
          {...register('country', countryRules)}
        />
        <Select
          label="Role"
          required
          placeholder="Select a role"
          options={BUSINESS_ROLES}
          hint="Your business role. It doesn’t change your access permissions."
          error={errors.businessRole?.message}
          {...register('businessRole', { required: 'Role is required' })}
        />
        <SearchableInput
          label="Time Zone"
          required
          suggestions={TIME_ZONE_LABELS}
          placeholder="Search time zones"
          error={errors.timeZone?.message}
          {...register('timeZone', timeZoneRules)}
        />
      </div>
      <div className="mt-8 flex justify-end border-t border-slate-100 pt-6">
        <Button type="submit" icon={Save} loading={isSubmitting} loadingText="Updating…" className="w-full sm:w-auto">
          Update Profile
        </Button>
      </div>
    </form>
  );
}

export default function SiteProfilePage() {
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(!IS_DEMO_MODE);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (IS_DEMO_MODE) return;
    setLoading(true);
    setError('');
    try {
      setProfile(await siteProfileService.getMyProfile());
    } catch (err) {
      setError(getErrorMessage(err, {}, 'Could not load your profile.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  let content;
  if (IS_DEMO_MODE) {
    content = (
      <EmptyState icon={UserRound} title="Not available in demo mode">
        Your profile is stored on the server, which demo mode does not use.
      </EmptyState>
    );
  } else if (loading) {
    content = (
      <div className="card flex items-center gap-3 p-6 text-sm text-slate-500">
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        Loading your profile…
      </div>
    );
  } else if (error || !profile) {
    content = (
      <Alert
        type="error"
        title="Profile unavailable"
        action={
          <Button size="sm" variant="secondary" icon={RefreshCw} onClick={load}>
            Try again
          </Button>
        }
      >
        {error || 'Could not load your profile.'}
      </Alert>
    );
  } else {
    content = <ProfileForm profile={profile} onSaved={setProfile} />;
  }

  return (
    <AppLayout>
      <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">Site Profile</h1>
      <p className="mt-1 text-sm text-slate-500">View and update your personal details.</p>
      <div className="mt-8">{content}</div>
    </AppLayout>
  );
}
