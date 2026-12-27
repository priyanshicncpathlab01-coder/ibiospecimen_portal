import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { ArrowLeft, Mail, MailCheck } from 'lucide-react';
import AuthLayout from '../layouts/AuthLayout';
import Input from '../components/Input';
import Button from '../components/Button';
import Alert from '../components/Alert';
import { authService } from '../services/authService';
import { getErrorMessage } from '../services/errors';
import { useToast } from '../hooks/useToast';
import { emailRules } from '../utils/validation';
import { IS_DEMO_MODE } from '../config';

export default function ForgotPasswordPage() {
  const toast = useToast();
  const [sentTo, setSentTo] = useState('');
  const [demoToken, setDemoToken] = useState('');
  const [formError, setFormError] = useState('');

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({ mode: 'onTouched', defaultValues: { email: '' } });

  const onSubmit = async ({ email }) => {
    setFormError('');
    try {
      const result = await authService.forgotPassword({ email: email.trim() });
      setSentTo(email.trim());
      setDemoToken(IS_DEMO_MODE ? result?.demoResetToken ?? '' : '');
    } catch (error) {
      const message = getErrorMessage(error);
      setFormError(message);
      toast.error('Request failed', message);
    }
  };

  return (
    <AuthLayout>
      <div className="card p-6 sm:p-8">
        {sentTo ? (
          <div className="text-center">
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-navy-50 to-cyan-50 text-navy-700">
              <MailCheck className="h-7 w-7" aria-hidden="true" />
            </span>
            <h2 className="mt-5 text-2xl font-bold tracking-tight text-slate-900">Check your inbox</h2>
            {/* Same message whether or not the account exists. */}
            <p className="mt-2 text-sm leading-relaxed text-slate-500">
              If an account exists for <span className="font-medium text-slate-700">{sentTo}</span>, we’ve sent a link to reset
              your password. The link expires shortly for your security.
            </p>
            {demoToken && (
              <Alert type="warning" title="Demo mode" className="mt-6 text-left">
                No email is sent in demo mode.{' '}
                <Link to={`/reset-password?token=${encodeURIComponent(demoToken)}`} className="link">
                  Open the simulated reset link
                </Link>
                .
              </Alert>
            )}
            <Button as={Link} to="/login" variant="secondary" fullWidth className="mt-8" icon={ArrowLeft}>
              Back to sign in
            </Button>
          </div>
        ) : (
          <>
            <h2 className="text-2xl font-bold tracking-tight text-slate-900">Reset your password</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-500">
              Enter the work email you registered with and we’ll send you a secure link to choose a new password.
            </p>
            {formError && (
              <Alert type="error" className="mt-6">
                {formError}
              </Alert>
            )}
            <form className="mt-6 space-y-5" onSubmit={handleSubmit(onSubmit)} noValidate>
              <Input
                label="Work email"
                type="email"
                icon={Mail}
                autoComplete="email"
                inputMode="email"
                placeholder="name@organization.com"
                required
                error={errors.email?.message}
                {...register('email', emailRules)}
              />
              <Button type="submit" size="lg" fullWidth loading={isSubmitting} loadingText="Sending link…">
                Send reset link
              </Button>
            </form>
            <p className="mt-6 text-center text-sm">
              <Link to="/login" className="link inline-flex items-center gap-1">
                <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to sign in
              </Link>
            </p>
          </>
        )}
      </div>
    </AuthLayout>
  );
}
