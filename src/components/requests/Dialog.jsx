import { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';
import { cn } from '../../utils/cn';

/**
 * Modal built on the native <dialog>, which already traps focus, closes on Esc and returns focus
 * to the opener. Rendered only while open; `onClose` runs for Esc, the X button and a backdrop click.
 * `widthClassName` replaces the default max-w-lg (e.g. max-w-2xl for a longer form).
 */
export default function Dialog({ title, description, onClose, widthClassName = 'max-w-lg', children }) {
  const ref = useRef(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      // A click on the dialog element itself (not its content) is a click on the backdrop
      onClick={(event) => event.target === ref.current && onClose()}
      className={cn('w-[calc(100%-2rem)] rounded-2xl p-0 shadow-xl backdrop:bg-slate-900/40', widthClassName)}
    >
      <div className="p-6">
        <div className="flex items-start gap-4">
          <div className="min-w-0 flex-1">
            <h2 id={titleId} className="text-lg font-semibold text-slate-900">
              {title}
            </h2>
            {description && <p className="mt-1 text-sm text-slate-500">{description}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="-mr-2 -mt-1 rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        <div className="mt-6">{children}</div>
      </div>
    </dialog>
  );
}
