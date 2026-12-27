import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Save } from 'lucide-react';
import Button from './Button';
import Alert from './Alert';
import CompanyProfileFields from './CompanyProfileFields';
import { organizationService } from '../services/organizationService';
import { getErrorMessage, getFieldErrors } from '../services/errors';
import { useToast } from '../hooks/useToast';
import { buildCompanyProfilePayload, profileToFormValues, toFormFieldName } from '../utils/companyProfile';

/**
 * Dashboard editor for company details & contacts: the same fields as the signup step, pre-filled
 * from `profile` (or empty when there is none yet), saved with PUT /organizations/me/profile.
 */
export default function CompanyProfileForm({ profile, onSaved, onCancel }) {
  const toast = useToast();
  const [formError, setFormError] = useState('');
  const form = useForm({ mode: 'onTouched', defaultValues: { companyProfile: profileToFormValues(profile) } });
  const {
    handleSubmit,
    trigger,
    getFieldState,
    setError,
    formState: { isSubmitting },
  } = form;

  const onSubmit = async (values) => {
    setFormError('');
    try {
      const saved = await organizationService.updateMyProfile(buildCompanyProfilePayload(values.companyProfile));
      toast.success('Company details saved', 'Your company details and contacts have been updated.');
      await onSaved?.(saved);
    } catch (error) {
      // The PUT body is the profile itself, so server keys have no "companyProfile." prefix.
      getFieldErrors(error).forEach(({ field, message }, index) => {
        setError(toFormFieldName(`companyProfile.${field}`), { type: 'server', message }, { shouldFocus: index === 0 });
      });
      const message = getErrorMessage(error, {}, 'We couldn’t save your company details. Please try again.');
      setFormError(message);
      toast.error('Save failed', message);
    }
  };

  // Same as signup: re-check an errored field while typing, not only on blur.
  const handleFormChange = (event) => {
    const { name } = event.target;
    if (name && getFieldState(name).error) trigger(name);
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} onChange={handleFormChange} noValidate>
      {formError && (
        <Alert type="error" className="mb-6">
          {formError}
        </Alert>
      )}

      <CompanyProfileFields form={form} />

      <div className="mt-8 flex flex-col-reverse gap-3 border-t border-slate-100 pt-6 sm:flex-row sm:items-center sm:justify-end">
        <Button variant="secondary" onClick={onCancel} disabled={isSubmitting}>
          Cancel
        </Button>
        <Button type="submit" icon={Save} loading={isSubmitting} loadingText="Saving…">
          Save details
        </Button>
      </div>
    </form>
  );
}
