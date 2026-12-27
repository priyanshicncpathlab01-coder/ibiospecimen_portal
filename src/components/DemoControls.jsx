import { useNavigate } from 'react-router-dom';
import { FlaskConical, MailCheck, ShieldCheck, ShieldX } from 'lucide-react';
import { IS_DEMO_MODE } from '../config';
import { demoTools } from '../services/demoAuthService';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import Button from './Button';

/**
 * DEMO MODE ONLY. Simulates what the backend email link and a platform
 * administrator would do. Never rendered when talking to the real API.
 */
export default function DemoControls({ status, onChange }) {
  const navigate = useNavigate();
  const { refreshUser } = useAuth();
  const toast = useToast();

  if (!IS_DEMO_MODE) return null;

  const setOrgStatus = async (next, reason) => {
    demoTools.setOrganizationStatus(next, reason);
    await refreshUser();
    await onChange?.();
    toast.info('Demo', `Organization status set to ${next.toLowerCase().replace('_', ' ')}.`);
  };

  return (
    <section className="rounded-2xl border border-dashed border-amber-300 bg-amber-50/70 p-5">
      <div className="flex items-center gap-2 text-amber-900">
        <FlaskConical className="h-4 w-4" aria-hidden="true" />
        <h2 className="text-sm font-semibold">Demo controls (simulation only)</h2>
      </div>
      <p className="mt-1 text-xs leading-relaxed text-amber-800">
        These buttons stand in for the verification email and for a platform administrator. They do not exist when the real
        backend is connected.
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button
          size="sm"
          variant="secondary"
          icon={MailCheck}
          disabled={status?.emailVerified}
          onClick={() => navigate(`/verify-email?token=${encodeURIComponent(demoTools.getVerificationToken())}`)}
        >
          Open verification link
        </Button>
        <Button
          size="sm"
          variant="secondary"
          icon={ShieldCheck}
          disabled={!status?.emailVerified || status?.organizationStatus === 'APPROVED'}
          onClick={() => setOrgStatus('APPROVED')}
        >
          Approve organization (as admin)
        </Button>
        <Button
          size="sm"
          variant="secondary"
          icon={ShieldX}
          disabled={!status?.emailVerified || status?.organizationStatus === 'REJECTED'}
          onClick={() => setOrgStatus('REJECTED', 'Registration number could not be matched to a public register (demo).')}
        >
          Reject organization
        </Button>
      </div>
    </section>
  );
}
