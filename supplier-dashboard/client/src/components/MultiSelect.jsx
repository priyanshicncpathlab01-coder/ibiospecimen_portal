import { useEffect, useLayoutEffect, useRef, useState } from 'react';

/**
 * Compact dropdown with checkboxes (used inside the preview table).
 * Values that are not in `options` (e.g. typos from Excel) are shown in red so they can be removed.
 */
export default function MultiSelect({ options, value = [], onChange, invalid, placeholder = 'Select…', id, ariaLabel, onBlur }) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState(null);
  const btnRef = useRef(null);
  const panelRef = useRef(null);

  const extras = value.filter((v) => !options.includes(v));

  // Position the panel with `fixed` so it isn't clipped by the scrolling table.
  useLayoutEffect(() => {
    if (!open || !btnRef.current) return;
    const r = btnRef.current.getBoundingClientRect();
    const width = Math.max(r.width, 230);
    const left = Math.min(r.left, window.innerWidth - width - 8);
    const spaceBelow = window.innerHeight - r.bottom;
    const top = spaceBelow < 300 && r.top > 300 ? undefined : r.bottom + 4;
    const bottom = top === undefined ? window.innerHeight - r.top + 4 : undefined;
    setPos({ left: Math.max(8, left), top, bottom, width });
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const close = () => {
      setOpen(false);
      onBlur?.();
    };
    const onDown = (e) => {
      if (!panelRef.current?.contains(e.target) && !btnRef.current?.contains(e.target)) close();
    };
    const onKey = (e) => {
      if (e.key === 'Escape') {
        close();
        btnRef.current?.focus();
      }
    };
    const onScroll = (e) => {
      if (!panelRef.current?.contains(e.target)) close();
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', close);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', close);
    };
  }, [open, onBlur]);

  const toggle = (opt) => {
    onChange(value.includes(opt) ? value.filter((v) => v !== opt) : [...value, opt]);
  };

  const label = value.length === 0 ? placeholder : value.join(', ');

  return (
    <>
      <button
        type="button"
        id={id}
        ref={btnRef}
        className={`input multiselect-btn ${invalid ? 'is-invalid' : ''} ${value.length ? '' : 'is-placeholder'}`}
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
        title={value.join(', ')}
      >
        <span className="multiselect-label">{label}</span>
        <span className="multiselect-caret" aria-hidden>
          ▾
        </span>
      </button>
      {open && pos && (
        <div
          ref={panelRef}
          className="multiselect-panel"
          style={{ left: pos.left, top: pos.top, bottom: pos.bottom, width: pos.width }}
          role="listbox"
          aria-multiselectable="true"
        >
          {extras.map((x) => (
            <label key={`x-${x}`} className="multiselect-option is-invalid">
              <input type="checkbox" checked onChange={() => toggle(x)} />
              <span>
                {x} <em>(not on the list — untick to remove)</em>
              </span>
            </label>
          ))}
          {options.map((opt) => (
            <label key={opt} className="multiselect-option">
              <input type="checkbox" checked={value.includes(opt)} onChange={() => toggle(opt)} />
              <span>{opt}</span>
            </label>
          ))}
          <div className="multiselect-footer">
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => onChange([])}>
              Clear
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => {
                setOpen(false);
                onBlur?.();
              }}
            >
              Done
            </button>
          </div>
        </div>
      )}
    </>
  );
}

/** Larger checkbox "chips" for the full-page form. */
export function CheckboxChips({ options, value = [], onChange, name }) {
  const extras = value.filter((v) => !options.includes(v));
  return (
    <div className="chip-group" role="group" aria-label={name}>
      {[...extras, ...options].map((opt) => {
        const checked = value.includes(opt);
        const bad = extras.includes(opt);
        return (
          <label key={opt} className={`chip-toggle ${checked ? 'is-on' : ''} ${bad ? 'is-invalid' : ''}`}>
            <input
              type="checkbox"
              checked={checked}
              onChange={() => onChange(checked ? value.filter((v) => v !== opt) : [...value, opt])}
            />
            <span>{opt}</span>
          </label>
        );
      })}
    </div>
  );
}

/** Two or three big buttons acting like radio buttons (e.g. Yes/No, Low/Medium/High). */
export function Segmented({ options, value, onChange, name }) {
  return (
    <div className="segmented" role="radiogroup" aria-label={name}>
      {options.map((opt) => (
        <button
          type="button"
          key={opt}
          role="radio"
          aria-checked={value === opt}
          className={`segmented-btn ${value === opt ? 'is-on' : ''}`}
          onClick={() => onChange(opt)}
        >
          {opt}
        </button>
      ))}
    </div>
  );
}
