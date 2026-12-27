import { forwardRef, useId } from 'react';
import { cn } from '../utils/cn';
import { FieldError } from './FieldMessage';

const Checkbox = forwardRef(function Checkbox({ label, error, id, className, ...props }, ref) {
  const autoId = useId();
  const inputId = id || autoId;
  const errorId = error ? `${inputId}-error` : undefined;

  return (
    <div className={className}>
      <div className="flex items-start gap-3">
        <input
          ref={ref}
          id={inputId}
          type="checkbox"
          aria-invalid={error ? 'true' : 'false'}
          aria-describedby={errorId}
          className={cn('checkbox mt-0.5', error && 'border-red-400')}
          {...props}
        />
        <label htmlFor={inputId} className="cursor-pointer select-none text-sm leading-5 text-slate-600">
          {label}
        </label>
      </div>
      <FieldError id={errorId}>{error}</FieldError>
    </div>
  );
});

export default Checkbox;
