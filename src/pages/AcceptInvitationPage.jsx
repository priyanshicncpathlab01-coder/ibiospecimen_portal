import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { ArrowLeft, Loader2, Mail, User, UserPlus } from 'lucide-react';
import AuthLayout from '../layouts/AuthLayout';
import Input from '../components/Input';
import PasswordInput from '../components/PasswordInput';
import PasswordRequirements from '../components/PasswordRequirements';
import Button from '../components/Button';
import Alert from '../components/Alert';
import { companyUserService } from '../services/companyUserService';
import { getFieldErrors } from '../services/errors';
import { useToast } from '../hooks/useToast';
import { companyUsersErrorMessage, formatDate, roleLabel } from '../utils/companyUsers';
import { confirmPasswordRules, newPasswordRules } from '../utils/validation';
import { IS_DEMO_MODE } from '../config';

/**
 * The emailed link is /accept-invitation#token=…  The token sits in the URL fragment, which browsers never send to a
 * server, so it stays out of access logs and Referer headers. It is read once, then removed from the address bar.
 */
function readToken(location) {
  const fromHash = new URLSearchParams(location.hash.replace(/^#/, '')).get('token');
  return (fromHash || new URLSearchParams(location.search).get('token') || '').trim();
}

export default function AcceptInvitationPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const toast = useToast();
  const [token] = useState(() => readToken(location));
  const [invitation, setInvitation] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [loading, setLoading] = useState(Boolean(token) && !IS_DEMO_MODE);
  const [formError, setFormError] = useState('');

  const {
    register,
    handleSubmit,
    watch,
    getValues,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ mode: 'onTouched', defaultValues: { fullName: '', password: '', confirmPassword: '' } });
  const password = watch('password');

  useEffect(() => {
    if (location.hash || location.search) {
      navigate(location.pathname, { replace: true });
    }
    // Only on first render: the token is already captured in state
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!token || IS_DEMO_MODE) return undefined;
    let cancelled = false;
    companyUserService
      .previewInvitation(token)
      .then((data) => {
        if (cancelled) return;
        setInvitation(data);
        reset({ fullName: data.fullName ?? '', password: '', confirmPassword: '' });
      })
      .catch((err) => !cancelled && setLoadError(companyUsersErrorMessage(err, {}, 'We couldn’t open this invitation.')))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [token, reset]);

  const onSubmit = async (values) => {
    setFormError('');
    try {
      await companyUserService.acceptInvitation({
        token,
        fullName: values.fullName.trim(),
        password: values.password,
        confirmPassword: values.confirmPassword,
      });
      toast.success('Welcome aboard', `You’ve joined ${invitation.organizationName}. Sign in to continue.`);
      navigate('/login', {
        replace: true,
        state: { notice: `Your account for ${invitation.organizationName} is ready. Sign in with ${invitation.email}.` },
      });
    } catch (error) {
      getFieldErrors(error).forEach(({ field, message }) => {
        if (field !== 'token') setError(field, { type: 'server', message });
      });
      setFormError(companyUsersErrorMessage(error, {}, 'We couldn’t create your account. Please try again.'));
    }
  };

  let body;
  if (IS_DEMO_MODE) {
    body = <Alert type="info" className="mt-6">Invitations need the real backend; demo mode does not support them.</Alert>;
  } else if (!token) {
    body = (
      <Alert type="error" className="mt-6" title="Invitation link missing">
        Open the full link from your invitation email. If it still doesn’t work, ask your company admin to resend it.
      </Alert>
    );
  } else if (loading) {
    body = (
      <p className="mt-6 flex items-center gap-2 text-sm text-slate-500">
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Checking your invitation…
      </p>
    );
  } else if (loadError) {
    body = (
      <Alert type="error" className="mt-6" title="This invitation can’t be used">
        {loadError}
      </Alert>
    );
  } else {
    body = (
      <>
        <p className="mt-2 text-sm leading-relaxed text-slate-500">
          You’ve been invited to join <span className="font-semibold text-slate-900">{invitation.organizationName}</span> as{' '}
          <span className="font-semibold text-slate-900">{roleLabel(invitation.role)}</span>. Create your password to finish
          setting up your account.
        </p>
        <p className="mt-1 text-xs text-slate-400">This invitation expires on {formatDate(invitation.expiresAt, true)}.</p>
        {formError && <Alert type="error" className="mt-6">{formError}</Alert>}
        <form className="mt-6 space-y-5" onSubmit={handleSubmit(onSubmit)} noValidate>
          <Input label="Email address" icon={Mail} value={invitation.email} readOnly disabled hint="Your sign-in email. It can’t be changed." />
          <Input
            label="Full name"
            icon={User}
            required
            autoComplete="name"
            error={errors.fullName?.message}
            {...register('fullName', {
              required: 'Full name is required',
              maxLength: { value: 120, message: 'Full name must be at most 120 characters' },
              validate: (v) => v.trim().length > 0 || 'Full name is required',
            })}
          />
          <div>
            <PasswordInput
              label="Password"
              autoComplete="new-password"
              required
              error={errors.password?.message}
              aria-describedby="invite-password-requirements"
              {...register('password', newPasswordRules)}
            />
            <PasswordRequirements id="invite-password-requirements" password={password} />
          </div>
          <PasswordInput
            label="Confirm password"
            autoComplete="new-password"
            required
            error={errors.confirmPassword?.message}
            {...register('confirmPassword', confirmPasswordRules(() => getValues('password')))}
          />
          <Button type="submit" size="lg" fullWidth icon={UserPlus} loading={isSubmitting} loadingText="Creating your account…">
            Accept invitation
          </Button>
        </form>
      </>
    );
  }

  return (
    <AuthLayout>
      <div className="card p-6 sm:p-8">
        <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-navy-50 to-cyan-50 text-navy-700">
          <UserPlus className="h-6 w-6" aria-hidden="true" />
        </span>
        <h2 className="mt-5 text-2xl font-bold tracking-tight text-slate-900">Join your team</h2>
        {body}
        <p className="mt-6 text-center text-sm">
          <Link to="/login" className="link inline-flex items-center gap-1">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to sign in
          </Link>
        </p>
      </div>
    </AuthLayout>
  );
}
