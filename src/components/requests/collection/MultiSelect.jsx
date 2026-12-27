import { useEffect, useId, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '../../../utils/cn';
import { FieldError, FieldHint, describedBy } from '../../FieldMessage';

/**
 * Multi-select dropdown with checkboxes, styled like the existing Select. `exclusiveValue` (e.g. "Not applicable")
 * can't be combined with other choices: picking it clears the rest, and picking anything else clears it.
 */
export default function MultiSelect({ label, options, value, onChange, onBlur, error, hint, exclusiveValue, placeholder = 'Choose…', className }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const buttonId = useId();
  const listId = useId();
  const { hintId, errorId, 'aria-describedby': ariaDescribedBy } = describedBy(buttonId, { hint, error });
  const selected = Array.isArray(value) ? value : [];

  useEffect(() => {
    if (!open) return undefined;
    const close = (event) => {
      if (!rootRef.current?.contains(event.target)) {
        setOpen(false);
        onBlur?.();
      }
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open, onBlur]);

  const toggle = (optionValue) => {
    if (selected.includes(optionValue)) {
      onChange(selected.filter((v) => v !== optionValue));
    } else if (optionValue === exclusiveValue) {
      onChange([optionValue]);
    } else {
      onChange([...selected.filter((v) => v !== exclusiveValue), optionValue]);
    }
  };

  const summary = options.filter((o) => selected.includes(o.value)).map((o) => o.label).join(', ');

  return (
    <div ref={rootRef} className={cn('relative', className)}>
      {label && (
        <label htmlFor={buttonId} className="label">
          {label}
        </label>
      )}
      <button
        id={buttonId}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-invalid={error ? 'true' : 'false'}
        aria-describedby={ariaDescribedBy}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={(event) => {
          // Close the list without letting Esc also close the surrounding dialog
          if (event.key === 'Escape' && open) {
            event.preventDefault();
            event.stopPropagation();
            setOpen(false);
          }
        }}
        className={cn('input flex items-center pr-10 text-left', error && 'input-error')}
      >
        <span className={cn('truncate', !summary && 'text-slate-400')}>{summary || placeholder}</span>
        <ChevronDown className="pointer-events-none absolute right-3 h-4 w-4 text-slate-400" aria-hidden="true" />
      </button>
      {open && (
        <ul
          id={listId}
          role="listbox"
          aria-multiselectable="true"
          aria-label={label}
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              event.preventDefault();
              event.stopPropagation();
              setOpen(false);
            }
          }}
          className="absolute z-20 mt-1 max-h-64 w-full overflow-auto rounded-lg border border-slate-200 bg-white p-1 shadow-lg"
        >
          {options.map((option) => {
            const checked = selected.includes(option.value);
            return (
              <li key={option.value} role="option" aria-selected={checked}>
                <label className="flex cursor-pointer items-center gap-3 rounded-md px-2.5 py-2 text-sm text-slate-700 hover:bg-slate-50">
                  <input type="checkbox" className="checkbox" checked={checked} onChange={() => toggle(option.value)} />
                  {option.label}
                </label>
              </li>
            );
          })}
        </ul>
      )}
      <FieldHint id={hintId}>{hint}</FieldHint>
      <FieldError id={errorId}>{error}</FieldError>
    </div>
  );
}
