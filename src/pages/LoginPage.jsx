import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { ArrowRight, Mail } from 'lucide-react';
import AuthLayout from '../layouts/AuthLayout';
import Input from '../components/Input';
import PasswordInput from '../components/PasswordInput';
import Checkbox from '../components/Checkbox';
import Button from '../components/Button';
import Alert from '../components/Alert';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { getErrorMessage } from '../services/errors';
import { getPostAuthDestination } from '../utils/access';
import { emailRules, loginPasswordRules } from '../utils/validation';

// Deliberately identical for unknown email and wrong password.
const GENERIC_LOGIN_ERROR = 'Invalid email or password.';

export default function LoginPage() {
  const { login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [formError, setFormError] = useState('');

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    mode: 'onTouched',
    defaultValues: { email: location.state?.email ?? '', password: '', rememberMe: false },
  });

  const onSubmit = async ({ email, password, rememberMe }) => {
    setFormError('');
    try {
      const user = await login({ email: email.trim(), password, rememberMe });
      toast.success('Signed in', `Welcome back${user?.firstName ? `, ${user.firstName}` : ''}.`);
      navigate(getPostAuthDestination(user, location.state?.from), { replace: true });
    } catch (error) {
      const message = getErrorMessage(error, { 400: GENERIC_LOGIN_ERROR, 401: GENERIC_LOGIN_ERROR, 404: GENERIC_LOGIN_ERROR });
      setFormError(message);
      toast.error('Sign-in failed', message);
    }
  };

  return (
    <AuthLayout>
      <div className="card p-6 sm:p-8">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900">Welcome Back to Your Research Network</h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-500">
            Access your organization workspace to discover trusted specimen providers, research services, and collaboration
            opportunities.
          </p>
        </div>

        {location.state?.notice && (
          <Alert type="success" className="mt-6">
            {location.state.notice}
          </Alert>
        )}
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
            autoComplete="username"
            inputMode="email"
            placeholder="name@organization.com"
            required
            error={errors.email?.message}
            {...register('email', emailRules)}
          />

          <PasswordInput
            autoComplete="current-password"
            placeholder="Enter your password"
            required
            error={errors.password?.message}
            {...register('password', loginPasswordRules)}
          />

          <div className="flex items-center justify-between gap-4">
            <Checkbox label="Remember me" {...register('rememberMe')} />
            <Link to="/forgot-password" className="link text-sm">
              Forgot password?
            </Link>
          </div>

          <Button type="submit" size="lg" fullWidth loading={isSubmitting} loadingText="Signing in…" iconRight={ArrowRight}>
            Sign in
          </Button>
        </form>

        <p className="mt-6 border-t border-slate-100 pt-6 text-center text-sm text-slate-500">
          New to the network?{' '}
          <Link to="/signup" className="link">
            Create an organization account
          </Link>
        </p>
      </div>
      <p className="mt-6 text-center text-xs text-slate-400">
        Protected by encrypted connections. Never share your password with anyone.
      </p>
    </AuthLayout>
  );
}
