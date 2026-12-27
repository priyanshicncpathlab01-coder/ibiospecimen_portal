import { AlertCircle, ChevronDown } from 'lucide-react';

/**
 * One collapsible card of the Collection Requirements form, built on native <details>/<summary>.
 * Controlled through `open` / `onToggle` so the form can open every section that has a validation error.
 */
export default function RequirementSection({ number, title, description, open, onToggle, hasError, children }) {
  return (
    <details open={open} onToggle={(event) => onToggle(event.currentTarget.open)} className="card group">
      <summary className="flex cursor-pointer rounded-2xl group-open:rounded-b-none list-none items-center gap-3 px-4 py-3.5 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-cyan-500 sm:px-5 [&::-webkit-details-marker]:hidden">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-navy-50 text-xs font-semibold text-navy-700">
          {number}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-slate-900">{title}</span>
          {description && <span className="block text-xs text-slate-500">{description}</span>}
        </span>
        {hasError && (
          <span className="flex items-center gap-1 text-xs font-medium text-red-600">
            <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
            Needs attention
          </span>
        )}
        <ChevronDown className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-open:rotate-180" aria-hidden="true" />
      </summary>
      <div className="border-t border-slate-100 px-4 py-5 sm:px-5">{children}</div>
    </details>
  );
}
