import { Building2, Check, Clock, KeyRound, Mail, UserCheck, X } from 'lucide-react';
import { cn } from '../utils/cn';

/** Derives the four verification steps from the server-reported status. */
export function buildVerificationSteps(status) {
  const emailVerified = Boolean(status?.emailVerified);
  const orgStatus = status?.organizationStatus ?? 'PENDING';
  const accessApproved = Boolean(status?.accessApproved);

  const orgState =
    orgStatus === 'APPROVED' ? 'complete' : orgStatus === 'REJECTED' ? 'rejected' : emailVerified ? 'current' : 'upcoming';

  return [
    {
      id: 'account',
      icon: UserCheck,
      title: 'Account created',
      description: 'Your user account and organization profile have been submitted.',
      state: 'complete',
    },
    {
      id: 'email',
      icon: Mail,
      title: emailVerified ? 'Email verified' : 'Email verification pending',
      description: emailVerified
        ? 'Your work email address has been confirmed.'
        : 'Open the link we sent to your work email to confirm it.',
      state: emailVerified ? 'complete' : 'current',
    },
    {
      id: 'organization',
      icon: Building2,
      title:
        orgState === 'complete'
          ? 'Organization verified'
          : orgState === 'rejected'
            ? 'Organization verification unsuccessful'
            : 'Organization verification pending',
      description:
        orgState === 'complete'
          ? 'Our compliance team has verified your organization.'
          : orgState === 'rejected'
            ? status?.rejectionReason || 'We could not verify your organization. Contact support for next steps.'
            : 'Our compliance team reviews registration details, usually within 2 business days.',
      state: orgState,
    },
    {
      id: 'access',
      icon: KeyRound,
      title: accessApproved ? 'Access approved' : 'Access approval',
      description: accessApproved
        ? 'Your workspace is fully enabled.'
        : 'Marketplace actions unlock once all checks above are complete.',
      state: accessApproved ? 'complete' : orgState === 'complete' && emailVerified ? 'current' : 'upcoming',
    },
  ];
}

const BADGE = {
  complete: { label: 'Complete', className: 'bg-emerald-50 text-emerald-700 ring-emerald-200' },
  current: { label: 'In progress', className: 'bg-cyan-50 text-cyan-800 ring-cyan-200' },
  upcoming: { label: 'Waiting', className: 'bg-slate-100 text-slate-500 ring-slate-200' },
  rejected: { label: 'Action needed', className: 'bg-red-50 text-red-700 ring-red-200' },
};

export default function VerificationTimeline({ status }) {
  const steps = buildVerificationSteps(status);
  return (
    <ol className="relative">
      {steps.map((step, index) => {
        const isLast = index === steps.length - 1;
        const StepIcon = step.icon;
        return (
          <li key={step.id} className="relative flex gap-4 pb-7 last:pb-0">
            {!isLast && (
              <span
                className={cn(
                  'absolute left-5 top-11 -ml-px h-[calc(100%-2.75rem)] w-0.5',
                  step.state === 'complete' ? 'bg-navy-700' : 'bg-slate-200',
                )}
                aria-hidden="true"
              />
            )}
            <span
              className={cn(
                'relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-full',
                step.state === 'complete' && 'bg-navy-800 text-white',
                step.state === 'current' && 'bg-cyan-50 text-cyan-700 ring-2 ring-cyan-400',
                step.state === 'upcoming' && 'bg-slate-100 text-slate-400',
                step.state === 'rejected' && 'bg-red-50 text-red-600 ring-2 ring-red-300',
              )}
              aria-hidden="true"
            >
              {step.state === 'complete' ? (
                <Check className="h-5 w-5" />
              ) : step.state === 'rejected' ? (
                <X className="h-5 w-5" />
              ) : step.state === 'current' ? (
                <Clock className="h-5 w-5" />
              ) : (
                <StepIcon className="h-5 w-5" />
              )}
            </span>
            <div className="min-w-0 flex-1 pt-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className={cn('text-sm font-semibold', step.state === 'upcoming' ? 'text-slate-500' : 'text-slate-900')}>
                  {index + 1}. {step.title}
                </p>
                <span className={cn('rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset', BADGE[step.state].className)}>
                  {BADGE[step.state].label}
                </span>
              </div>
              <p className="mt-1 text-sm leading-relaxed text-slate-500">{step.description}</p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
