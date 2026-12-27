import { AlertCircle } from 'lucide-react';

export function FieldHint({ id, children }) {
  if (!children) return null;
  return (
    <p id={id} className="hint">
      {children}
    </p>
  );
}

export function FieldError({ id, children }) {
  if (!children) return null;
  return (
    <p id={id} className="field-error animate-fade-in">
      <AlertCircle className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{children}</span>
    </p>
  );
}

/** Builds aria-describedby / ids for a field's hint and error. */
export function describedBy(baseId, { hint, error }) {
  const hintId = hint ? `${baseId}-hint` : undefined;
  const errorId = error ? `${baseId}-error` : undefined;
  return {
    hintId,
    errorId,
    'aria-describedby': [hintId, errorId].filter(Boolean).join(' ') || undefined,
  };
}
