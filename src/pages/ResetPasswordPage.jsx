import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { ArrowLeft, KeyRound } from 'lucide-react';
import AuthLayout from '../layouts/AuthLayout';
import PasswordInput from '../components/PasswordInput';
import PasswordRequirements from '../components/PasswordRequirements';
import Button from '../components/Button';
import Alert from '../components/Alert';
import { authService } from '../services/authService';
import { getErrorMessage } from '../services/errors';
import { useToast } from '../hooks/useToast';
import { confirmPasswordRules, newPasswordRules } from '../utils/validation';

export default function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') ?? '';
  const navigate = useNavigate();
  const toast = useToast();
  const [formError, setFormError] = useState('');

  const {
    register,
    handleSubmit,
    watch,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm({ mode: 'onTouched', defaultValues: { password: '', confirmPassword: '' } });

  const password = watch('password');

  const onSubmit = async ({ password: newPassword }) => {
    setFormError('');
    try {
      await authService.resetPassword({ token, password: newPassword });
      toast.success('Password updated', 'You can now sign in with your new password.');
      navigate('/login', { replace: true, state: { notice: 'Your password has been updated. Please sign in.' } });
    } catch (error) {
      const message = getErrorMessage(error, { 400: 'This reset link is invalid or has expired. Request a new one.' });
      setFormError(message);
      toast.error('Reset failed', message);
    }
  };

  return (
    <AuthLayout>
      <div className="card p-6 sm:p-8">
        <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-navy-50 to-cyan-50 text-navy-700">
          <KeyRound className="h-6 w-6" aria-hidden="true" />
        </span>
        <h2 className="mt-5 text-2xl font-bold tracking-tight text-slate-900">Choose a new password</h2>

        {!token ? (
          <>
            <Alert type="error" className="mt-6" title="Reset link missing">
              This page needs a valid reset link. Request a new one and open it from your email.
            </Alert>
            <Button as={Link} to="/forgot-password" fullWidth size="lg" className="mt-6">
              Request a new link
            </Button>
          </>
        ) : (
          <>
            <p className="mt-2 text-sm leading-relaxed text-slate-500">
              Use a strong password you don’t use anywhere else. You’ll be signed out of other sessions.
            </p>
            {formError && (
              <Alert
                type="error"
                className="mt-6"
                action={
                  <Link to="/forgot-password" className="link text-sm">
                    Request a new reset link
                  </Link>
                }
              >
                {formError}
              </Alert>
            )}
            <form className="mt-6 space-y-5" onSubmit={handleSubmit(onSubmit)} noValidate>
              <div>
                <PasswordInput
                  label="New password"
                  autoComplete="new-password"
                  required
                  error={errors.password?.message}
                  aria-describedby="reset-password-requirements"
                  {...register('password', newPasswordRules)}
                />
                <PasswordRequirements id="reset-password-requirements" password={password} />
              </div>
              <PasswordInput
                label="Confirm new password"
                autoComplete="new-password"
                required
                error={errors.confirmPassword?.message}
                {...register('confirmPassword', confirmPasswordRules(() => getValues('password')))}
              />
              <Button type="submit" size="lg" fullWidth loading={isSubmitting} loadingText="Updating password…">
                Update password
              </Button>
            </form>
          </>
        )}

        <p className="mt-6 text-center text-sm">
          <Link to="/login" className="link inline-flex items-center gap-1">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to sign in
          </Link>
        </p>
      </div>
    </AuthLayout>
  );
}
