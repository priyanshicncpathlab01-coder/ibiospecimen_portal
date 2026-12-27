import { forwardRef, useId } from 'react';
import { cn } from '../utils/cn';
import { FieldError, FieldHint, describedBy } from './FieldMessage';

const Input = forwardRef(function Input(
  { label, error, hint, icon: Icon, trailing, required, id, className, inputClassName, 'aria-describedby': extraDescribedBy, ...props },
  ref,
) {
  const autoId = useId();
  const inputId = id || autoId;
  const { hintId, errorId, 'aria-describedby': ownDescribedBy } = describedBy(inputId, { hint, error });
  const ariaDescribedBy = [ownDescribedBy, extraDescribedBy].filter(Boolean).join(' ') || undefined;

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
          <Icon
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
        )}
        <input
          ref={ref}
          id={inputId}
          aria-invalid={error ? 'true' : 'false'}
          aria-required={required || undefined}
          aria-describedby={ariaDescribedBy}
          className={cn('input', Icon && 'pl-10', trailing && 'pr-12', error && 'input-error', inputClassName)}
          {...props}
        />
        {trailing && <div className="absolute inset-y-0 right-0 flex items-center pr-1.5">{trailing}</div>}
      </div>
      <FieldHint id={hintId}>{hint}</FieldHint>
      <FieldError id={errorId}>{error}</FieldError>
    </div>
  );
});

export default Input;
