import { useMemo, useState } from 'react';
import { CLINICAL_DATA_OPTIONS, PRIORITIES, SPECIMEN_TYPES, YES_NO } from '../utils/constants';
import { validateRequest } from '../utils/validation';
import { todayISO } from '../utils/format';
import { CheckboxChips, Segmented } from './MultiSelect';
import Button from './Button';

function Field({ label, htmlFor, required, hint, error, children }) {
  return (
    <div className={`field ${error ? 'has-error' : ''}`}>
      <label className="field-label" htmlFor={htmlFor}>
        {label}
        {required ? <span className="req"> *</span> : <span className="optional"> (optional)</span>}
      </label>
      {children}
      {error ? <p className="field-error">{error}</p> : hint ? <p className="field-hint">{hint}</p> : null}
    </div>
  );
}

/**
 * Shared form for "Single Request" and "Edit request".
 * Props: initial, isCreate, submitLabel, onSubmit(row) => Promise, serverErrors, onCancel
 */
export default function RequestForm({ initial, isCreate = true, submitLabel, submittingLabel, onSubmit, serverErrors = {}, onCancel }) {
  const [row, setRow] = useState(initial);
  const [touched, setTouched] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [hiddenServerErrors, setHiddenServerErrors] = useState({});

  const errors = useMemo(() => validateRequest(row, { isCreate }), [row, isCreate]);
  const show = (f) => (submitted || touched[f]) && errors[f];
  const errorFor = (f) => show(f) || (!hiddenServerErrors[f] && serverErrors[f]) || null;

  const set = (field, value) => {
    setRow((r) => ({ ...r, [field]: value }));
    setHiddenServerErrors((h) => ({ ...h, [field]: true }));
  };
  const touch = (field) => setTouched((t) => ({ ...t, [field]: true }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitted(true);
    if (Object.keys(errors).length) {
      const first = document.querySelector('.field.has-error input, .field.has-error select, .field.has-error textarea');
      first?.focus();
      return;
    }
    setSaving(true);
    try {
      setHiddenServerErrors({});
      const ok = await onSubmit(row);
      if (ok === 'reset') {
        setRow(initial);
        setTouched({});
        setSubmitted(false);
      }
    } finally {
      setSaving(false);
    }
  };

  const errorCount = Object.keys(errors).length;

  return (
    <form className="card form-card" onSubmit={handleSubmit} noValidate>
      <div className="form-grid">
        <Field label="Specimen type" htmlFor="specimenType" required error={errorFor('specimenType')}>
          <select
            id="specimenType"
            className={`input ${errorFor('specimenType') ? 'is-invalid' : ''}`}
            value={row.specimenType}
            onChange={(e) => set('specimenType', e.target.value)}
            onBlur={() => touch('specimenType')}
          >
            <option value="">Choose a specimen type…</option>
            {row.specimenType && !SPECIMEN_TYPES.includes(row.specimenType) && <option value={row.specimenType}>⚠ {row.specimenType}</option>}
            {SPECIMEN_TYPES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </Field>

        <Field label="Disease" htmlFor="disease" required error={errorFor('disease')} hint="For example: Breast Cancer, Type 2 Diabetes">
          <input
            id="disease"
            className={`input ${errorFor('disease') ? 'is-invalid' : ''}`}
            value={row.disease}
            maxLength={200}
            onChange={(e) => set('disease', e.target.value)}
            onBlur={() => touch('disease')}
            placeholder="e.g. Colorectal Cancer"
          />
        </Field>

        <Field label="Quantity" htmlFor="quantity" required error={errorFor('quantity')} hint="Number of samples needed">
          <input
            id="quantity"
            type="number"
            inputMode="numeric"
            min={1}
            step={1}
            className={`input ${errorFor('quantity') ? 'is-invalid' : ''}`}
            value={row.quantity}
            onChange={(e) => set('quantity', e.target.value)}
            onBlur={() => touch('quantity')}
            placeholder="e.g. 20"
          />
        </Field>

        <Field label="Deadline" htmlFor="deadline" error={errorFor('deadline')} hint="Leave empty if there is no deadline">
          <input
            id="deadline"
            type="date"
            min={isCreate ? todayISO() : undefined}
            className={`input ${errorFor('deadline') ? 'is-invalid' : ''}`}
            value={row.deadline}
            onChange={(e) => set('deadline', e.target.value)}
            onBlur={() => touch('deadline')}
          />
        </Field>

        <Field label="Paired samples?" required error={errorFor('paired')} hint="Yes = matched samples from the same donor (e.g. tumour + normal)">
          <Segmented name="Paired" options={YES_NO} value={row.paired} onChange={(v) => set('paired', v)} />
        </Field>

        <Field label="Priority" required error={errorFor('priority')}>
          <Segmented name="Priority" options={PRIORITIES} value={row.priority} onChange={(v) => set('priority', v)} />
        </Field>

        <div className="span-2">
          <Field label="Clinical data needed" error={errorFor('clinicalData')} hint="Tick everything the supplier must provide">
            <CheckboxChips name="Clinical data" options={CLINICAL_DATA_OPTIONS} value={row.clinicalData} onChange={(v) => set('clinicalData', v)} />
          </Field>
        </div>

        <div className="span-2">
          <Field label="Notes" htmlFor="notes" error={errorFor('notes')} hint="Anything else suppliers should know">
            <textarea
              id="notes"
              rows={3}
              maxLength={2000}
              className={`input ${errorFor('notes') ? 'is-invalid' : ''}`}
              value={row.notes}
              onChange={(e) => set('notes', e.target.value)}
              onBlur={() => touch('notes')}
            />
          </Field>
        </div>
      </div>

      <div className="form-actions">
        {submitted && errorCount > 0 && (
          <p className="form-actions-msg text-danger">
            Please fix {errorCount === 1 ? 'the field' : `the ${errorCount} fields`} marked in red.
          </p>
        )}
        {onCancel && (
          <Button variant="secondary" onClick={onCancel} disabled={saving}>
            Cancel
          </Button>
        )}
        <Button type="submit" loading={saving} loadingText={submittingLabel || 'Saving…'}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
