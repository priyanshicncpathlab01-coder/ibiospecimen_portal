import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api/client';
import Button from '../../components/Button';
import MultiSelect from '../../components/MultiSelect';
import { useConfirm } from '../../context/ConfirmContext';
import { useToast } from '../../context/ToastContext';
import {
  CLINICAL_DATA_OPTIONS,
  MAX_BULK_ROWS,
  PRIORITIES,
  SPECIMEN_TYPES,
  YES_NO,
  emptyRequest,
} from '../../utils/constants';
import { downloadTemplate, parseRequestFile } from '../../utils/excel';
import { plural, todayISO } from '../../utils/format';
import { toPayload, validateRequest } from '../../utils/validation';

const DRAFT_KEY = 'ibs.uploadDraft';
let keySeq = 0;
const newKey = () => `r${Date.now().toString(36)}${(keySeq++).toString(36)}`;
const makeRow = (data, source) => ({ key: newKey(), data, source, touched: {} });

function loadDraft() {
  try {
    const d = JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null');
    return Array.isArray(d) ? d.map((r) => ({ ...r, key: newKey() })) : [];
  } catch {
    return [];
  }
}

// ---------------------------------------------------------------------------
// One editable row of the preview table (memoised: 500 rows stay fast)
// ---------------------------------------------------------------------------
const PreviewRow = memo(function PreviewRow({ row, index, errors, serverErrors, onChange, onTouch, onRemove, onDuplicate }) {
  const { data, source, touched } = row;

  const cellState = (field) => {
    const err = (serverErrors && serverErrors[field]) || errors[field];
    if (!err) return { err: null, cls: '' };
    const visible = source === 'file' || touched[field] || (serverErrors && serverErrors[field]);
    return visible ? { err, cls: 'is-invalid' } : { err: null, cls: 'is-pending' };
  };

  const hasError = Object.keys(errors).length > 0 || (serverErrors && Object.keys(serverErrors).length > 0);
  const set = (field) => (e) => onChange(row.key, field, e.target.value);
  const blur = (field) => () => onTouch(row.key, field);

  const select = (field, options, placeholder) => {
    const { err, cls } = cellState(field);
    const unknown = data[field] && !options.includes(data[field]);
    return (
      <td className={err ? 'cell-error' : ''}>
        <select className={`input input-sm ${cls}`} value={data[field]} onChange={set(field)} onBlur={blur(field)} aria-label={`Row ${index + 1} ${field}`}>
          {placeholder && <option value="">{placeholder}</option>}
          {unknown && <option value={data[field]}>⚠ {data[field]}</option>}
          {options.map((o) => (
            <option key={o}>{o}</option>
          ))}
        </select>
        {err && <div className="cell-msg">{err}</div>}
      </td>
    );
  };

  const disease = cellState('disease');
  const quantity = cellState('quantity');
  const clinical = cellState('clinicalData');
  const deadline = cellState('deadline');
  const notes = cellState('notes');

  return (
    <tr data-row-key={row.key} className={hasError ? 'row-has-error' : 'row-ok'}>
      <td className="col-num">
        <span className={`row-dot ${hasError ? 'bad' : 'ok'}`} title={hasError ? 'Needs attention' : 'Ready'} />
        {index + 1}
      </td>
      {select('specimenType', SPECIMEN_TYPES, 'Choose…')}
      <td className={disease.err ? 'cell-error' : ''}>
        <input
          className={`input input-sm ${disease.cls}`}
          value={data.disease}
          maxLength={200}
          onChange={set('disease')}
          onBlur={blur('disease')}
          placeholder="e.g. Lung Cancer"
          aria-label={`Row ${index + 1} disease`}
        />
        {disease.err && <div className="cell-msg">{disease.err}</div>}
      </td>
      <td className={quantity.err ? 'cell-error' : ''}>
        <input
          className={`input input-sm input-qty ${quantity.cls}`}
          type="number"
          inputMode="numeric"
          min={1}
          step={1}
          value={data.quantity}
          onChange={set('quantity')}
          onBlur={blur('quantity')}
          aria-label={`Row ${index + 1} quantity`}
        />
        {quantity.err && <div className="cell-msg">{quantity.err}</div>}
      </td>
      {select('paired', YES_NO)}
      <td className={clinical.err ? 'cell-error' : ''}>
        <MultiSelect
          options={CLINICAL_DATA_OPTIONS}
          value={data.clinicalData}
          onChange={(v) => onChange(row.key, 'clinicalData', v)}
          onBlur={() => onTouch(row.key, 'clinicalData')}
          invalid={!!clinical.err}
          placeholder="None"
          ariaLabel={`Row ${index + 1} clinical data`}
        />
        {clinical.err && <div className="cell-msg">{clinical.err}</div>}
      </td>
      <td className={deadline.err ? 'cell-error' : ''}>
        <input
          className={`input input-sm ${deadline.cls}`}
          type="date"
          min={todayISO()}
          // A date input can't show invalid text, so we show it in the error message instead.
          value={/^\d{4}-\d{2}-\d{2}$/.test(data.deadline) ? data.deadline : ''}
          onChange={set('deadline')}
          onBlur={blur('deadline')}
          aria-label={`Row ${index + 1} deadline`}
        />
        {deadline.err && <div className="cell-msg">{deadline.err}</div>}
      </td>
      {select('priority', PRIORITIES)}
      <td className={notes.err ? 'cell-error' : ''}>
        <input
          className={`input input-sm ${notes.cls}`}
          value={data.notes}
          maxLength={2000}
          onChange={set('notes')}
          onBlur={blur('notes')}
          placeholder="Optional"
          title={data.notes}
          aria-label={`Row ${index + 1} notes`}
        />
        {notes.err && <div className="cell-msg">{notes.err}</div>}
      </td>
      <td className="col-actions">
        <button type="button" className="icon-btn" onClick={() => onDuplicate(row.key)} title="Copy this row" aria-label={`Copy row ${index + 1}`}>
          ⧉
        </button>
        <button type="button" className="icon-btn icon-danger" onClick={() => onRemove(row.key)} title="Remove this row" aria-label={`Remove row ${index + 1}`}>
          ✕
        </button>
      </td>
    </tr>
  );
});

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------
export default function UploadRequestsPage() {
  const toast = useToast();
  const confirm = useConfirm();
  const fileInput = useRef(null);
  const errorCache = useRef(new WeakMap());

  const [rows, setRows] = useState(loadDraft);
  const [serverErrors, setServerErrors] = useState({}); // key -> { field: msg }
  const [parsing, setParsing] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [onlyErrors, setOnlyErrors] = useState(false);
  const [notice, setNotice] = useState(null); // { type, text, warnings? }
  const [dragOver, setDragOver] = useState(false);
  const [downloading, setDownloading] = useState(false);

  const handleDownload = async () => {
    setDownloading(true);
    try {
      await downloadTemplate();
    } catch {
      toast.error('We could not create the template. Please try again.');
    } finally {
      setDownloading(false);
    }
  };

  // Tell the user we restored their unsaved rows (once, even in React StrictMode)
  const restoredToastShown = useRef(false);
  useEffect(() => {
    if (restoredToastShown.current) return;
    restoredToastShown.current = true;
    if (rows.length) toast.info(`We restored ${plural(rows.length, 'unsaved row')} from your last visit.`);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Keep an unsaved draft so nothing is lost if the page is closed
  useEffect(() => {
    const t = setTimeout(() => {
      try {
        if (rows.length) localStorage.setItem(DRAFT_KEY, JSON.stringify(rows.map(({ data, source, touched }) => ({ data, source, touched }))));
        else localStorage.removeItem(DRAFT_KEY);
      } catch {
        /* storage full or blocked: ignore */
      }
    }, 400);
    return () => clearTimeout(t);
  }, [rows]);

  useEffect(() => {
    if (!rows.length) return undefined;
    const warn = (e) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [rows.length]);

  const errorsFor = useCallback((data) => {
    let e = errorCache.current.get(data);
    if (!e) {
      e = validateRequest(data, { isCreate: true });
      errorCache.current.set(data, e);
    }
    return e;
  }, []);

  const stats = useMemo(() => {
    let bad = 0;
    for (const r of rows) {
      if (Object.keys(errorsFor(r.data)).length || (serverErrors[r.key] && Object.keys(serverErrors[r.key]).length)) bad += 1;
    }
    return { total: rows.length, bad, ready: rows.length - bad };
  }, [rows, serverErrors, errorsFor]);

  // ---- row operations (stable callbacks so memoised rows don't re-render) ----
  const onChange = useCallback((key, field, value) => {
    setRows((rs) => rs.map((r) => (r.key === key ? { ...r, data: { ...r.data, [field]: value }, touched: { ...r.touched, [field]: true } } : r)));
    setServerErrors((se) => {
      if (!se[key]?.[field]) return se;
      const { [field]: _drop, ...rest } = se[key];
      return { ...se, [key]: rest };
    });
  }, []);

  const onTouch = useCallback((key, field) => {
    setRows((rs) => rs.map((r) => (r.key === key && !r.touched[field] ? { ...r, touched: { ...r.touched, [field]: true } } : r)));
  }, []);

  const rowsRef = useRef(rows);
  rowsRef.current = rows;

  const onRemove = useCallback(
    async (key) => {
      const idx = rowsRef.current.findIndex((r) => r.key === key);
      const row = rowsRef.current[idx];
      if (!row) return;
      const isBlank = JSON.stringify(row.data) === JSON.stringify(emptyRequest());
      if (!isBlank) {
        const ok = await confirm({
          title: `Remove row ${idx + 1}?`,
          message: `${row.data.specimenType || 'This row'}${row.data.disease ? ` · ${row.data.disease}` : ''} will be removed from the table.`,
          confirmText: 'Remove row',
          danger: true,
        });
        if (!ok) return;
      }
      setRows((rs) => rs.filter((r) => r.key !== key));
    },
    [confirm]
  );

  const onDuplicate = useCallback((key) => {
    setRows((rs) => {
      const i = rs.findIndex((r) => r.key === key);
      if (i === -1) return rs;
      const copy = makeRow({ ...rs[i].data, clinicalData: [...rs[i].data.clinicalData] }, 'manual');
      copy.touched = { ...rs[i].touched };
      return [...rs.slice(0, i + 1), copy, ...rs.slice(i + 1)];
    });
  }, []);

  const addRow = () => {
    const row = makeRow(emptyRequest(), 'manual');
    setRows((rs) => [...rs, row]);
    setOnlyErrors(false);
    setTimeout(() => {
      const el = document.querySelector(`[data-row-key="${row.key}"] select`);
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el?.focus({ preventScroll: true });
    }, 50);
  };

  const clearAll = async () => {
    const ok = await confirm({
      title: 'Clear all rows?',
      message: `All ${plural(rows.length, 'row')} in the table will be removed. Nothing has been published yet, so this cannot be undone.`,
      confirmText: 'Yes, clear all',
      danger: true,
    });
    if (!ok) return;
    setRows([]);
    setServerErrors({});
    setNotice(null);
  };

  const handleFile = async (file) => {
    if (!file) return;
    setParsing(true);
    setNotice(null);
    try {
      const { rows: parsed, warnings } = await parseRequestFile(file);
      const newRows = parsed.map((d) => makeRow(d, 'file'));
      setRows((rs) => [...rs, ...newRows]);
      const withErrors = parsed.filter((d) => Object.keys(validateRequest(d)).length).length;
      setNotice({
        type: withErrors ? 'warning' : 'success',
        text: `Added ${plural(parsed.length, 'row')} from "${file.name}".${
          withErrors ? ` ${plural(withErrors, 'row')} need${withErrors === 1 ? 's' : ''} fixing — look for the red cells.` : ' Everything looks good.'
        }`,
        warnings,
      });
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    } finally {
      setParsing(false);
      if (fileInput.current) fileInput.current.value = '';
    }
  };

  const publish = async () => {
    const n = rows.length;
    const ok = await confirm({
      title: `Publish ${plural(n, 'request')}?`,
      message: 'Suppliers will be able to see them straight away.',
      confirmText: `Publish ${n}`,
    });
    if (!ok) return;

    setPublishing(true);
    setNotice(null);
    try {
      const res = await api.bulkCreate(rows.map((r) => toPayload(r.data)));
      setRows([]);
      setServerErrors({});
      localStorage.removeItem(DRAFT_KEY);
      toast.success(res.message);
      setNotice({ type: 'success', text: res.message, published: res.requestIds });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      if (err.rowErrors.length) {
        const map = {};
        err.rowErrors.forEach(({ index, errors }) => {
          if (rows[index]) map[rows[index].key] = errors;
        });
        setServerErrors(map);
        setOnlyErrors(true);
      }
      setNotice({ type: 'error', text: err.message });
      toast.error(err.message);
    } finally {
      setPublishing(false);
    }
  };

  const visibleRows = onlyErrors
    ? rows.map((r, i) => [r, i]).filter(([r]) => Object.keys(errorsFor(r.data)).length || serverErrors[r.key])
    : rows.map((r, i) => [r, i]);

  const tooMany = rows.length > MAX_BULK_ROWS;
  const canPublish = rows.length > 0 && stats.bad === 0 && !tooMany && !publishing;

  return (
    <div
      className={`page ${dragOver ? 'is-dragging' : ''}`}
      onDragOver={(e) => {
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setDragOver(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setDragOver(false);
        handleFile(e.dataTransfer.files?.[0]);
      }}
    >
      <div className="page-header">
        <div>
          <h1>Upload Requests</h1>
          <p className="muted">Add many sourcing requests at once — from Excel, or by typing them into the table below.</p>
        </div>
      </div>

      {/* Step cards */}
      <div className="steps">
        <div className="step card">
          <span className="step-num">1</span>
          <div>
            <h3>Get the template</h3>
            <p className="muted">An Excel file with the right columns and a list of allowed values.</p>
            <Button variant="secondary" loading={downloading} loadingText="Preparing…" onClick={handleDownload}>
              ⬇ Download Excel Template
            </Button>
          </div>
        </div>
        <div className="step card">
          <span className="step-num">2</span>
          <div>
            <h3>Upload your file</h3>
            <p className="muted">.xlsx or .csv — or drag the file onto this page.</p>
            <input ref={fileInput} type="file" accept=".xlsx,.xls,.csv" hidden onChange={(e) => handleFile(e.target.files?.[0])} />
            <Button variant="secondary" loading={parsing} loadingText="Reading file…" onClick={() => fileInput.current?.click()}>
              ⬆ Upload Excel
            </Button>
          </div>
        </div>
        <div className="step card">
          <span className="step-num">3</span>
          <div>
            <h3>Or type them in</h3>
            <p className="muted">No file needed — add rows and fill them in like a spreadsheet.</p>
            <Button variant="secondary" onClick={addRow}>
              + Add Row
            </Button>
          </div>
        </div>
      </div>

      {notice && (
        <div className={`alert alert-${notice.type}`} role={notice.type === 'error' ? 'alert' : 'status'}>
          <div>
            <strong>{notice.text}</strong>
            {notice.warnings?.length > 0 && (
              <ul>
                {notice.warnings.map((w) => (
                  <li key={w}>{w}</li>
                ))}
              </ul>
            )}
            {notice.published?.length > 0 && (
              <p className="small">
                Request IDs: {notice.published.length > 6 ? `${notice.published[0]} … ${notice.published.at(-1)}` : notice.published.join(', ')} ·{' '}
                <Link to="/admin/requests">View in Manage Requests</Link>
              </p>
            )}
          </div>
          <button className="alert-close" onClick={() => setNotice(null)} aria-label="Dismiss">
            ✕
          </button>
        </div>
      )}

      {/* Preview */}
      <section className="card preview">
        <div className="preview-head">
          <h2>Preview &amp; check</h2>
          <div className="summary">
            <span className="summary-item">
              Total rows <strong>{stats.total}</strong>
            </span>
            <span className="summary-item ok">
              Ready <strong>{stats.ready}</strong>
            </span>
            <span className={`summary-item ${stats.bad ? 'bad' : ''}`}>
              Rows with errors <strong>{stats.bad}</strong>
            </span>
          </div>
        </div>

        {rows.length === 0 ? (
          <div className="empty">
            <div className="empty-icon" aria-hidden>
              ▦
            </div>
            <p>
              <strong>No rows yet.</strong>
            </p>
            <p className="muted">Upload an Excel file or click “+ Add Row” to start.</p>
            <Button onClick={addRow}>+ Add Row</Button>
          </div>
        ) : (
          <>
            <div className="preview-toolbar">
              <label className="toggle">
                <input type="checkbox" checked={onlyErrors} onChange={(e) => setOnlyErrors(e.target.checked)} disabled={!stats.bad && !onlyErrors} />
                <span>Show only rows with errors</span>
              </label>
              <div className="toolbar-actions">
                <Button variant="ghost" size="sm" onClick={addRow}>
                  + Add Row
                </Button>
                <Button variant="ghost" size="sm" className="text-danger" onClick={clearAll} disabled={publishing}>
                  Clear all
                </Button>
              </div>
            </div>

            <div className="table-wrap">
              <table className="grid">
                <thead>
                  <tr>
                    <th className="col-num">#</th>
                    <th>
                      Specimen type <span className="req">*</span>
                    </th>
                    <th>
                      Disease <span className="req">*</span>
                    </th>
                    <th>
                      Qty <span className="req">*</span>
                    </th>
                    <th>Paired</th>
                    <th>Clinical data</th>
                    <th>Deadline</th>
                    <th>Priority</th>
                    <th>Notes</th>
                    <th className="col-actions" aria-label="Actions" />
                  </tr>
                </thead>
                <tbody>
                  {visibleRows.map(([r, i]) => (
                    <PreviewRow
                      key={r.key}
                      row={r}
                      index={i}
                      errors={errorsFor(r.data)}
                      serverErrors={serverErrors[r.key]}
                      onChange={onChange}
                      onTouch={onTouch}
                      onRemove={onRemove}
                      onDuplicate={onDuplicate}
                    />
                  ))}
                  {visibleRows.length === 0 && (
                    <tr>
                      <td colSpan={10} className="empty-row">
                        No rows with errors. 🎉
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}

        {rows.length > 0 && (
          <div className="publish-bar">
            <p className="muted small">
              {tooMany
                ? `You can publish up to ${MAX_BULK_ROWS} rows at a time. Please remove ${rows.length - MAX_BULK_ROWS}.`
                : stats.bad
                  ? `Fix ${plural(stats.bad, 'row')} to enable publishing. Empty required cells have an orange outline.`
                  : 'All rows look good. Ready to publish!'}
            </p>
            <Button onClick={publish} disabled={!canPublish} loading={publishing} loadingText={`Publishing ${rows.length}…`}>
              Publish {plural(rows.length, 'Request')}
            </Button>
          </div>
        )}
      </section>

      {dragOver && (
        <div className="drop-overlay" aria-hidden>
          Drop your Excel or CSV file to add it
        </div>
      )}
    </div>
  );
}
