import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, LogOut, MailCheck, RefreshCw, Send } from 'lucide-react';
import CenteredLayout from '../layouts/CenteredLayout';
import VerificationTimeline from '../components/VerificationTimeline';
import DemoControls from '../components/DemoControls';
import Button from '../components/Button';
import Alert from '../components/Alert';
import FullPageLoader from '../components/FullPageLoader';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { useResendCooldown } from '../hooks/useResendCooldown';
import { useVerificationStatus } from '../hooks/useVerificationStatus';
import { authService } from '../services/authService';
import { getErrorMessage, getRetryAfterSeconds } from '../services/errors';

export default function VerificationPendingPage() {
  const { user, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const { status, loading, error, refresh } = useVerificationStatus();
  const cooldown = useResendCooldown();
  const [resending, setResending] = useState(false);

  const handleResend = async () => {
    setResending(true);
    try {
      await authService.resendVerificationEmail();
      cooldown.start();
      toast.success('Verification email sent', `We sent a new link to ${user?.email}.`);
    } catch (err) {
      const retryAfter = getRetryAfterSeconds(err);
      if (err?.response?.status === 429) cooldown.start(retryAfter ?? undefined);
      toast.error('Could not resend email', getErrorMessage(err));
    } finally {
      setResending(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  if (loading && !status) return <FullPageLoader label="Checking verification status…" />;

  const emailVerified = Boolean(status?.emailVerified);
  const accessApproved = Boolean(status?.accessApproved);

  return (
    <CenteredLayout
      maxWidth="max-w-2xl"
      headerRight={
        <Button variant="ghost" size="sm" icon={LogOut} onClick={handleLogout}>
          Sign out
        </Button>
      }
    >
      <div className="mb-8 text-center">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-navy-700 to-cyan-600 text-white shadow-lg shadow-navy-900/20">
          <MailCheck className="h-7 w-7" aria-hidden="true" />
        </span>
        <h1 className="mt-5 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          {accessApproved ? 'Your workspace is ready' : 'Verification in progress'}
        </h1>
        <p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-slate-500 sm:text-base">
          {accessApproved
            ? 'All checks are complete. You now have full access to the research network.'
            : 'To keep the network trusted, we verify every account and organization before enabling marketplace access.'}
        </p>
      </div>

      {error && (
        <Alert type="error" className="mb-6" action={<Button size="sm" variant="secondary" icon={RefreshCw} onClick={refresh}>Try again</Button>}>
          {error}
        </Alert>
      )}

      <div className="card p-6 sm:p-8">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-slate-900">Status</h2>
          <Button variant="ghost" size="sm" icon={RefreshCw} onClick={refresh} loading={loading} loadingText="Refreshing…">
            Refresh
          </Button>
        </div>

        <VerificationTimeline status={status} />

        {!emailVerified && (
          <div className="mt-8 rounded-xl border border-slate-200 bg-slate-50/70 p-5">
            <p className="text-sm text-slate-600">
              We sent a verification link to <span className="font-semibold text-slate-900">{user?.email}</span>. Didn’t get it?
              Check your spam folder or request another.
            </p>
            <Button
              className="mt-4"
              variant="secondary"
              icon={Send}
              onClick={handleResend}
              loading={resending}
              loadingText="Sending…"
              disabled={cooldown.isCoolingDown}
            >
              {cooldown.isCoolingDown ? `Resend available in ${cooldown.secondsLeft}s` : 'Resend verification email'}
            </Button>
          </div>
        )}

        <div className="mt-8 flex flex-col gap-3 border-t border-slate-100 pt-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs leading-relaxed text-slate-500">
            Questions about verification? Contact your platform support team.
          </p>
          <Button as={Link} to="/dashboard" variant={accessApproved ? 'primary' : 'secondary'} iconRight={ArrowRight}>
            Go to dashboard
          </Button>
        </div>
      </div>

      <div className="mt-6">
        <DemoControls status={status} onChange={refresh} />
      </div>
    </CenteredLayout>
  );
}
