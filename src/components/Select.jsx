import { forwardRef, useId } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '../utils/cn';
import { FieldError, FieldHint, describedBy } from './FieldMessage';

const Select = forwardRef(function Select(
  { label, error, hint, required, placeholder, options, id, className, selectClassName, children, ...props },
  ref,
) {
  const autoId = useId();
  const selectId = id || autoId;
  const { hintId, errorId, 'aria-describedby': ariaDescribedBy } = describedBy(selectId, { hint, error });

  return (
    <div className={className}>
      {label && (
        <label htmlFor={selectId} className="label">
          {label}
          {required && (
            <span className="ml-0.5 text-red-600" aria-hidden="true">
              *
            </span>
          )}
        </label>
      )}
      <div className="relative">
        <select
          ref={ref}
          id={selectId}
          aria-invalid={error ? 'true' : 'false'}
          aria-required={required || undefined}
          aria-describedby={ariaDescribedBy}
          className={cn('input appearance-none pr-10', error && 'input-error', selectClassName)}
          {...props}
        >
          {placeholder && (
            <option value="" disabled>
              {placeholder}
            </option>
          )}
          {options?.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
          {children}
        </select>
        <ChevronDown
          className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
          aria-hidden="true"
        />
      </div>
      <FieldHint id={hintId}>{hint}</FieldHint>
      <FieldError id={errorId}>{error}</FieldError>
    </div>
  );
});

export default Select;
