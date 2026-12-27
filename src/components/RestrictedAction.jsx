import { ArrowRight, Lock } from 'lucide-react';
import { cn } from '../utils/cn';

/**
 * A marketplace entry point that is visually disabled until the account is approved.
 * This is presentation only — the backend must reject these actions for unverified accounts.
 */
export default function RestrictedAction({ icon: Icon, title, description, locked, lockedReason }) {
  return (
    <div
      className={cn(
        'group relative flex flex-col rounded-2xl border bg-white p-5 transition-all duration-200',
        locked ? 'border-slate-200' : 'border-slate-200 hover:-translate-y-0.5 hover:border-navy-200 hover:shadow-card',
      )}
      aria-disabled={locked || undefined}
    >
      <div className="flex items-start justify-between">
        <span
          className={cn(
            'flex h-10 w-10 items-center justify-center rounded-xl',
            locked ? 'bg-slate-100 text-slate-400' : 'bg-gradient-to-br from-navy-50 to-cyan-50 text-navy-700',
          )}
        >
          <Icon className="h-5 w-5" aria-hidden="true" />
        </span>
        {locked && (
          <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-500">
            <Lock className="h-3 w-3" aria-hidden="true" /> Locked
          </span>
        )}
      </div>
      <h3 className={cn('mt-4 text-sm font-semibold', locked ? 'text-slate-500' : 'text-slate-900')}>{title}</h3>
      <p className="mt-1 flex-1 text-sm leading-relaxed text-slate-500">{locked ? lockedReason : description}</p>
      {!locked && (
        <span className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-slate-400">
          Coming soon <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </span>
      )}
    </div>
  );
}
