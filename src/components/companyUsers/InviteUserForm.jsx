import { useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Mail, Send, User } from 'lucide-react';
import Input from '../Input';
import Select from '../Select';
import Textarea from '../Textarea';
import Button from '../Button';
import Alert from '../Alert';
import { companyUserService } from '../../services/companyUserService';
import { getFieldErrors } from '../../services/errors';
import { COMPANY_ROLES, companyUsersErrorMessage } from '../../utils/companyUsers';
import { emailRules } from '../../utils/validation';

const MESSAGE_MAX = 1000;

/** Invite New User. `onSent(invitation)` runs only after the backend confirms the email was handed to the mail server. */
export default function InviteUserForm({ onSent, onCancel }) {
  const [formError, setFormError] = useState('');
  const inFlight = useRef(false);
  const {
    register,
    handleSubmit,
    setError,
    watch,
    formState: { errors, isSubmitting },
  } = useForm({ mode: 'onTouched', defaultValues: { fullName: '', email: '', role: '', personalMessage: '' } });

  const selectedRole = COMPANY_ROLES.find((r) => r.value === watch('role'));
  const messageLength = watch('personalMessage')?.length ?? 0;

  const onSubmit = async (values) => {
    if (inFlight.current) return;
    inFlight.current = true;
    setFormError('');
    try {
      const invitation = await companyUserService.invite({
        fullName: values.fullName?.trim() || null,
        email: values.email?.trim() || '',
        role: values.role,
        personalMessage: values.personalMessage?.trim() || null,
      });
      onSent?.(invitation);
    } catch (error) {
      getFieldErrors(error).forEach(({ field, message }, index) => {
        setError(field, { type: 'server', message }, { shouldFocus: index === 0 });
      });
      setFormError(
        companyUsersErrorMessage(
          error,
          { 403: 'Only Company Admins can invite new users.' },
          'We couldn’t send the invitation. Nothing was saved.',
        ),
      );
    } finally {
      inFlight.current = false;
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
      {formError && <Alert type="error">{formError}</Alert>}

      <Input
        label="Full name"
        icon={User}
        autoComplete="off"
        hint="Optional. The invitee can enter or correct it when accepting."
        error={errors.fullName?.message}
        {...register('fullName', { maxLength: { value: 120, message: 'Full name must be at most 120 characters' } })}
      />
      <Input
        label="Email address"
        type="email"
        icon={Mail}
        required
        autoComplete="off"
        error={errors.email?.message}
        {...register('email', emailRules)}
      />
      <Select
        label="User role"
        required
        placeholder="Select a role"
        options={COMPANY_ROLES}
        hint={selectedRole?.description}
        error={errors.role?.message}
        {...register('role', {
  required: 'Select a user role',
  validate: (value) =>
    COMPANY_ROLES.some((role) => role.value === value) ||
    'Invalid user role',
})}
      />
      <Textarea
        label="Personal message"
        rows={3}
        hint={`Optional. Included in the invitation email. ${messageLength}/${MESSAGE_MAX}`}
        error={errors.personalMessage?.message}
        {...register('personalMessage', {
          maxLength: { value: MESSAGE_MAX, message: `Personal message must be at most ${MESSAGE_MAX} characters` },
        })}
      />

      <p className="text-xs leading-relaxed text-slate-500">
        The invitee receives a secure link that works once and expires after 72 hours.
      </p>

      <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:justify-end">
        <Button
  type="button"
  variant="secondary"
  onClick={onCancel}
  disabled={isSubmitting}
>
  Cancel
</Button>
        <Button type="submit" icon={Send} loading={isSubmitting} loadingText="Sending…">
          Send Invitation
        </Button>
      </div>
    </form>
  );
}
