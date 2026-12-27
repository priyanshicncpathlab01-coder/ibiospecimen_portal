import { APP_NAME } from '../config';
import { cn } from '../utils/cn';

/** Brand logo placeholder — replace the mark and name with the final brand assets. */
export default function Logo({ inverted = false, className }) {
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <svg viewBox="0 0 32 32" className="h-9 w-9 shrink-0" aria-hidden="true">
        <rect width="32" height="32" rx="9" fill={inverted ? 'rgba(255,255,255,0.12)' : '#1c315d'} />
        <path d="M11 7c0 6 10 12 10 18M21 7c0 6-10 12-10 18" stroke="#22d3ee" strokeWidth="2.2" fill="none" strokeLinecap="round" />
        <path d="M12.5 11h7M12.5 21h7M14.5 16h3" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
      <span className="leading-tight">
        <span className={cn('block text-base font-bold tracking-tight', inverted ? 'text-white' : 'text-navy-900')}>{APP_NAME}</span>
        <span className={cn('block text-[11px] font-medium uppercase tracking-[0.14em]', inverted ? 'text-cyan-200/80' : 'text-slate-500')}>
          Research Network
        </span>
      </span>
    </span>
  );
}
