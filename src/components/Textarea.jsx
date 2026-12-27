import { forwardRef, useId } from 'react';
import { cn } from '../utils/cn';
import { FieldError, FieldHint, describedBy } from './FieldMessage';

/** Multi-line counterpart of Input: same label, required marker, icon, hint and error. */
const Textarea = forwardRef(function Textarea(
  { label, error, hint, icon: Icon, required, id, className, inputClassName, rows = 3, ...props },
  ref,
) {
  const autoId = useId();
  const inputId = id || autoId;
  const { hintId, errorId, 'aria-describedby': ariaDescribedBy } = describedBy(inputId, { hint, error });

  return (
    <div className={className}>
      {label && (
        <label htmlFor={inputId} className="label">
          {label}
          {required && (
            <span className="ml-0.5 text-red-600" aria-hidden="true">
              *
            </span>
          )}
        </label>
      )}
      <div className="relative">
        {Icon && (
          // Pinned to the first line rather than centered, so it stays put as the box grows
          <Icon className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" aria-hidden="true" />
        )}
        <textarea
          ref={ref}
          id={inputId}
          rows={rows}
          aria-invalid={error ? 'true' : 'false'}
          aria-required={required || undefined}
          aria-describedby={ariaDescribedBy}
          className={cn('input h-auto resize-y py-2.5', Icon && 'pl-10', error && 'input-error', inputClassName)}
          {...props}
        />
      </div>
      <FieldHint id={hintId}>{hint}</FieldHint>
      <FieldError id={errorId}>{error}</FieldError>
    </div>
  );
});

export default Textarea;
