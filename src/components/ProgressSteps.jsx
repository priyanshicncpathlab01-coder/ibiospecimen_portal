import { Check } from 'lucide-react';
import { cn } from '../utils/cn';

export default function ProgressSteps({ steps, current, label = 'Progress' }) {
  return (
    <nav aria-label={label}>
      <ol className="flex items-center">
        {steps.map((step, index) => {
          const state = index < current ? 'complete' : index === current ? 'current' : 'upcoming';
          const isLast = index === steps.length - 1;
          return (
            <li key={step.title} className={cn('flex items-center', !isLast && 'flex-1')}>
              <div className="flex items-center gap-3" aria-current={state === 'current' ? 'step' : undefined}>
                <span
                  className={cn(
                    'flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-semibold transition-all duration-300',
                    state === 'complete' && 'bg-navy-800 text-white',
                    state === 'current' && 'bg-white text-navy-800 ring-2 ring-navy-800 shadow-[0_0_0_6px_rgba(34,211,238,0.15)]',
                    state === 'upcoming' && 'bg-white text-slate-400 ring-1 ring-slate-300',
                  )}
                >
                  {state === 'complete' ? <Check className="h-4 w-4" aria-hidden="true" /> : index + 1}
                  <span className="sr-only">
                    {state === 'complete' ? ' (completed)' : state === 'current' ? ' (current step)' : ''}
                  </span>
                </span>
                <span className="hidden min-w-0 md:block">
                  <span className={cn('block text-sm font-semibold', state === 'upcoming' ? 'text-slate-400' : 'text-slate-900')}>
                    {step.title}
                  </span>
                  <span className="block text-xs text-slate-500">{step.description}</span>
                </span>
              </div>
              {!isLast && (
                <div className="mx-3 h-0.5 flex-1 overflow-hidden rounded-full bg-slate-200 md:mx-4" aria-hidden="true">
                  <div
                    className={cn(
                      'h-full rounded-full bg-gradient-to-r from-navy-700 to-cyan-500 transition-all duration-500',
                      index < current ? 'w-full' : 'w-0',
                    )}
                  />
                </div>
              )}
            </li>
          );
        })}
      </ol>
      <p className="mt-3 text-sm text-slate-600 md:hidden">
        Step {current + 1} of {steps.length}: <span className="font-semibold text-slate-900">{steps[current].title}</span>
      </p>
    </nav>
  );
}
