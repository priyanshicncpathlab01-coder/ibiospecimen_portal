import { useId } from 'react';
import { cn } from '../../utils/cn';
import { FieldError } from '../FieldMessage';

/**
 * Radio group (one answer) or checkbox group (any number) registered under one react-hook-form `name`.
 * Rendered as a <fieldset> so the question is announced with its options; the error shows below the options.
 */
export default function ChoiceGroup({
  name,
  legend,
  description,
  options,
  register,
  multiple = false,
  required = false,
  error,
  columns = false,
  disabled = false,
  children,
}) {
  const id = useId();
  const errorId = error ? `${id}-error` : undefined;
  return (
    <fieldset aria-describedby={errorId} aria-invalid={error ? 'true' : undefined} disabled={disabled} className="min-w-0">
      <legend className="text-sm font-semibold text-slate-900">
        {legend}
        {required && (
          <span className="ml-0.5 text-red-600" aria-hidden="true">
            *
          </span>
        )}
      </legend>
      {description && <p className="mt-1 text-sm leading-relaxed text-slate-600">{description}</p>}
      <div className={cn('mt-3 grid gap-2.5', columns && 'sm:grid-cols-2 lg:grid-cols-3')}>
        {options.map((option) => {
          const optionId = `${id}-${option.value}`;
          return (
            <div key={option.value} className="flex items-start gap-3">
              <input
                id={optionId}
                type={multiple ? 'checkbox' : 'radio'}
                value={option.value}
                className={cn(multiple ? 'checkbox' : 'radio', 'mt-0.5', error && 'border-red-400')}
                {...register(name)}
              />
              <label htmlFor={optionId} className="cursor-pointer select-none text-sm leading-5 text-slate-700">
                {option.label}
                {option.hint && <span className="text-slate-500"> ({option.hint})</span>}
              </label>
            </div>
          );
        })}
      </div>
      <FieldError id={errorId}>{error}</FieldError>
      {children}
    </fieldset>
  );
}
