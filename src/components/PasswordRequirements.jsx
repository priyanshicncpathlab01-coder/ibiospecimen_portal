import { Check, Circle } from 'lucide-react';
import { getPasswordChecks } from '../utils/validation';
import { cn } from '../utils/cn';

const STRENGTH = [
  { label: 'Too weak', color: 'bg-red-500' },
  { label: 'Weak', color: 'bg-red-500' },
  { label: 'Fair', color: 'bg-amber-500' },
  { label: 'Fair', color: 'bg-amber-500' },
  { label: 'Good', color: 'bg-cyan-500' },
  { label: 'Strong', color: 'bg-emerald-500' },
];

export default function PasswordRequirements({ password, id }) {
  const checks = getPasswordChecks(password);
  const score = checks.filter((c) => c.met).length;
  const strength = STRENGTH[score];

  return (
    <div id={id} className="mt-3 rounded-lg border border-slate-200 bg-slate-50/70 p-3">
      <div className="flex items-center gap-3">
        <div className="flex flex-1 gap-1" aria-hidden="true">
          {checks.map((check, index) => (
            <span
              key={check.id}
              className={cn('h-1.5 flex-1 rounded-full transition-colors duration-300', index < score ? strength.color : 'bg-slate-200')}
            />
          ))}
        </div>
        <span className="text-xs font-medium text-slate-600" aria-live="polite">
          {password ? strength.label : ''}
        </span>
      </div>
      <ul className="mt-2.5 grid grid-cols-1 gap-x-4 gap-y-1 sm:grid-cols-2">
        {checks.map((check) => (
          <li key={check.id} className={cn('flex items-center gap-1.5 text-xs', check.met ? 'text-emerald-700' : 'text-slate-500')}>
            {check.met ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Circle className="h-3 w-3" aria-hidden="true" />}
            {check.label}
            <span className="sr-only">{check.met ? '(met)' : '(not met)'}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
