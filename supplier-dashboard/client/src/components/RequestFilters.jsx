import { useEffect, useState } from 'react';
import { PRIORITIES, SPECIMEN_TYPES } from '../utils/constants';

/**
 * Filter bar. `value` = { specimenType, disease|q, priority, status }.
 * The text box is debounced so we don't call the API on every keystroke.
 */
export default function RequestFilters({ value, onChange, statuses, searchField = 'disease', searchPlaceholder = 'Search disease…' }) {
  const [text, setText] = useState(value[searchField] || '');

  const external = value[searchField] || '';
  useEffect(() => {
    setText(external);
  }, [external]);

  useEffect(() => {
    if (text === (value[searchField] || '')) return undefined;
    const t = setTimeout(() => onChange({ ...value, [searchField]: text }), 350);
    return () => clearTimeout(t);
  }, [text]); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (k) => (e) => onChange({ ...value, [k]: e.target.value });
  const active = ['specimenType', 'priority', 'status', searchField].some((k) => value[k]);

  return (
    <div className="filters">
      <div className="filter search">
        <span className="search-icon" aria-hidden>
          ⌕
        </span>
        <input
          className="input"
          type="search"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={searchPlaceholder}
          aria-label={searchPlaceholder}
        />
      </div>
      <select className="input filter" value={value.specimenType || ''} onChange={set('specimenType')} aria-label="Specimen type">
        <option value="">All specimen types</option>
        {SPECIMEN_TYPES.map((s) => (
          <option key={s}>{s}</option>
        ))}
      </select>
      <select className="input filter" value={value.priority || ''} onChange={set('priority')} aria-label="Priority">
        <option value="">All priorities</option>
        {PRIORITIES.map((s) => (
          <option key={s}>{s}</option>
        ))}
      </select>
      <select className="input filter" value={value.status || ''} onChange={set('status')} aria-label="Status">
        <option value="">All statuses</option>
        {statuses.map((s) => (
          <option key={s}>{s}</option>
        ))}
      </select>
      {active && (
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => onChange({})}>
          Clear filters
        </button>
      )}
    </div>
  );
}
