import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Loader2, XCircle } from 'lucide-react';
import CenteredLayout from '../layouts/CenteredLayout';
import Button from '../components/Button';
import { authService } from '../services/authService';
import { getErrorMessage } from '../services/errors';
import { useAuth } from '../hooks/useAuth';

export default function VerifyEmailPage() {
  
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') ?? '';
  const { isAuthenticated, refreshUser } = useAuth();
  const [state, setState] = useState(token ? 'verifying' : 'error');
  const [message, setMessage] = useState(token ? '' : 'This verification link is missing its token.');
  const requested = useRef(false);

  useEffect(() => {
    // Guard against React StrictMode's double effect run: verification tokens are single-use.
    if (!token || requested.current) return;
    requested.current = true;

    authService
      .verifyEmail(token)
      .then(() => setState('success'))
      .catch((error) => {
        setMessage(getErrorMessage(error, { 400: 'This verification link is invalid or has expired.', 410: 'This verification link has expired.' }));
        setState('error');
      });
  }, [token]);

  useEffect(() => {
    if (state === 'success' && isAuthenticated) refreshUser().catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  const continueTo = isAuthenticated ? '/verification-pending' : '/login';

  return (
    <CenteredLayout maxWidth="max-w-lg">
      <div className="card p-8 text-center sm:p-10" aria-live="polite">
        {state === 'verifying' && (
          <>
            <Loader2 className="mx-auto h-10 w-10 animate-spin text-navy-600" aria-hidden="true" />
            <h1 className="mt-5 text-xl font-bold text-slate-900">Verifying your email…</h1>
            <p className="mt-2 text-sm text-slate-500">This only takes a moment.</p>
          </>
        )}
        {state === 'success' && (
          <>
            <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-500" aria-hidden="true" />
            <h1 className="mt-5 text-xl font-bold text-slate-900">Email verified</h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-500">
              Thanks for confirming your work email. Your organization is now in the verification queue — we’ll let you know once
              it has been reviewed.
            </p>
            <Button as={Link} to={continueTo} size="lg" fullWidth className="mt-8">
              {isAuthenticated ? 'View verification status' : 'Continue to sign in'}
            </Button>
          </>
        )}
        {state === 'error' && (
          <>
            <XCircle className="mx-auto h-12 w-12 text-red-500" aria-hidden="true" />
            <h1 className="mt-5 text-xl font-bold text-slate-900">We couldn’t verify your email</h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-500">{message}</p>
            <p className="mt-1 text-sm text-slate-500">
              {isAuthenticated ? 'You can request a fresh link from your verification page.' : 'Sign in to request a fresh link.'}
            </p>
            <Button as={Link} to={continueTo} size="lg" fullWidth className="mt-8">
              {isAuthenticated ? 'Go to verification status' : 'Go to sign in'}
            </Button>
          </>
        )}
      </div>
    </CenteredLayout>
  );
}
