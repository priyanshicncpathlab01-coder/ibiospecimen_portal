import { useRef, useState } from 'react';
import { Download, FileText, Loader2, Trash2, UploadCloud, X } from 'lucide-react';
import Alert from '../Alert';
import Button from '../Button';
import Checkbox from '../Checkbox';
import { proposalService } from '../../services/proposalService';
import { getErrorMessage } from '../../services/errors';
import { formatBytes } from '../../utils/proposals';
import { cn } from '../../utils/cn';

const FALLBACK_RULES = { maxFiles: 10, maxFileBytes: 10 * 1024 * 1024, extensions: [] };
const extensionOf = (name) => (name.includes('.') ? name.split('.').pop().toLowerCase() : '');

/**
 * Upload Supplemental Files. Files go to the server one by one (with progress) and are stored against the saved
 * draft, so `ensureSaved()` saves the draft first when the proposal is new. The server re-checks type, content and
 * size; the checks here only give quicker feedback. `onChange(list)` receives the new list of saved files.
 */
export default function SupplementalFiles({ proposalId, attachments, onChange, rules = FALLBACK_RULES, ensureSaved, disabled, agreementNotice }) {
  const inputRef = useRef(null);
  const [confirmed, setConfirmed] = useState(false);
  const [markIcf, setMarkIcf] = useState(false);
  const [queue, setQueue] = useState([]);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);
  const uploading = queue.some((item) => item.progress !== null && !item.error);
  const accept = rules.extensions.map((e) => `.${e}`).join(',');
  const allowedText = rules.extensions.length ? rules.extensions.map((e) => e.toUpperCase()).join(', ') : 'PDF, Word, Excel, CSV, TXT, PNG, JPG';

  const updateItem = (key, patch) => setQueue((prev) => prev.map((item) => (item.key === key ? { ...item, ...patch } : item)));

  const handleFiles = async (fileList) => {
    setError('');
    const files = Array.from(fileList ?? []);
    if (!files.length || disabled) return;
    if (!confirmed) {
      setError('Confirm that the files contain no identifiable patient or donor information before uploading.');
      return;
    }
    const room = rules.maxFiles - attachments.length;
    if (files.length > room) {
      setError(`A proposal can have up to ${rules.maxFiles} files. You can add ${Math.max(room, 0)} more.`);
      return;
    }
    const items = files.map((file, i) => {
      const ext = extensionOf(file.name);
      let problem = '';
      if (rules.extensions.length && !rules.extensions.includes(ext)) problem = `Not an allowed file type (${allowedText})`;
      else if (file.size === 0) problem = 'The file is empty';
      else if (file.size > rules.maxFileBytes) problem = `Larger than ${formatBytes(rules.maxFileBytes)}`;
      return { key: `${Date.now()}-${i}-${file.name}`, file, name: file.name, size: file.size, progress: problem ? null : 0, error: problem };
    });
    setQueue((prev) => [...prev, ...items]);
    const valid = items.filter((item) => !item.error);
    if (!valid.length) return;

    const id = proposalId ?? (await ensureSaved());
    if (!id) {
      valid.forEach((item) => updateItem(item.key, { progress: null, error: 'Save the draft first (fix the highlighted fields)' }));
      return;
    }
    let list = attachments;
    for (const item of valid) {
      try {
        const saved = await proposalService.uploadAttachment(
          id,
          item.file,
          { icfTemplate: markIcf, confirmNoIdentifiableData: confirmed },
          (percent) => updateItem(item.key, { progress: percent }),
        );
        list = [...list, saved];
        onChange(list);
        setQueue((prev) => prev.filter((q) => q.key !== item.key));
      } catch (err) {
        updateItem(item.key, { progress: null, error: getErrorMessage(err, { 413: 'Larger than 10 MB' }, 'Upload failed. Please try again.') });
      }
    }
  };

  const toggleIcf = async (file) => {
    setBusyId(file.id);
    setError('');
    try {
      const updated = await proposalService.setAttachmentIcf(proposalId, file.id, !file.icfTemplate);
      onChange(attachments.map((a) => (a.id === file.id ? updated : a)));
    } catch (err) {
      setError(getErrorMessage(err, {}, 'Could not update the file.'));
    } finally {
      setBusyId(null);
    }
  };

  const removeFile = async (file) => {
    setBusyId(file.id);
    setError('');
    try {
      await proposalService.deleteAttachment(proposalId, file.id);
      onChange(attachments.filter((a) => a.id !== file.id));
    } catch (err) {
      setError(getErrorMessage(err, {}, 'Could not remove the file.'));
    } finally {
      setBusyId(null);
    }
  };

  const download = async (file) => {
    setError('');
    try {
      await proposalService.downloadAttachment(proposalId, file);
    } catch (err) {
      setError(getErrorMessage(err, {}, 'Could not download the file.'));
    }
  };

  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-600">
        Add any relevant files with supporting information for the request. Be sure to include any pricing in the line items above.
      </p>
      <Alert type="warning">
        Do not upload identifiable patient or donor records (names, medical record numbers, dates of birth, contact details
        or similar).
      </Alert>

      {!disabled && (
        <>
          <div className="space-y-2">
            <Checkbox
              label="I confirm these files contain no identifiable patient or donor information."
              checked={confirmed}
              onChange={(e) => setConfirmed(e.target.checked)}
            />
            <Checkbox
              label="These files are Informed Consent Form (ICF) templates"
              checked={markIcf}
              onChange={(e) => setMarkIcf(e.target.checked)}
            />
          </div>
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              handleFiles(e.dataTransfer.files);
            }}
            className={cn(
              'flex flex-col items-center rounded-xl border-2 border-dashed px-6 py-8 text-center transition-colors',
              dragging ? 'border-navy-400 bg-navy-50' : 'border-slate-200 bg-slate-50/60',
            )}
          >
            <UploadCloud className="h-8 w-8 text-slate-400" aria-hidden="true" />
            <p className="mt-2 text-sm font-medium text-slate-700">Drag and drop files here, or</p>
            <Button
              className="mt-3"
              variant="secondary"
              icon={UploadCloud}
              onClick={() => inputRef.current?.click()}
              disabled={uploading}
            >
              Upload Files
            </Button>
            <input
              ref={inputRef}
              type="file"
              multiple
              accept={accept}
              className="sr-only"
              tabIndex={-1}
              aria-hidden="true"
              onChange={(e) => {
                handleFiles(e.target.files);
                e.target.value = '';
              }}
            />
            <p className="mt-3 text-xs text-slate-500">
              {allowedText} · up to {formatBytes(rules.maxFileBytes)} each · up to {rules.maxFiles} files
            </p>
          </div>
        </>
      )}

      {error && <Alert type="error">{error}</Alert>}

      {(queue.length > 0 || attachments.length > 0) && (
        <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
          {queue.map((item) => (
            <li key={item.key} className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm">
              <FileText className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium text-slate-900">{item.name}</p>
                <p className="text-xs text-slate-500">{formatBytes(item.size)}</p>
                {item.error ? (
                  <p className="mt-1 text-xs font-medium text-red-600">{item.error}</p>
                ) : (
                  <div
                    className="mt-1.5 h-1.5 w-full max-w-xs overflow-hidden rounded-full bg-slate-100"
                    role="progressbar"
                    aria-label={`Uploading ${item.name}`}
                    aria-valuenow={item.progress ?? 0}
                    aria-valuemin={0}
                    aria-valuemax={100}
                  >
                    <div className="h-full bg-navy-600 transition-[width]" style={{ width: `${item.progress ?? 0}%` }} />
                  </div>
                )}
              </div>
              {item.error && (
                <button
                  type="button"
                  onClick={() => setQueue((prev) => prev.filter((q) => q.key !== item.key))}
                  aria-label={`Dismiss ${item.name}`}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </li>
          ))}
          {attachments.map((file) => (
            <li key={file.id} className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm">
              <FileText className="h-4 w-4 shrink-0 text-navy-600" aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium text-slate-900">{file.fileName}</p>
                <p className="text-xs text-slate-500">
                  {formatBytes(file.sizeBytes)}
                  {file.icfTemplate && <span className="ml-2 rounded-full bg-navy-50 px-2 py-0.5 font-semibold text-navy-700">ICF template</span>}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1">
                {!disabled && (
                  <label className="mr-2 flex items-center gap-2 text-xs text-slate-600">
                    <input
                      type="checkbox"
                      className="checkbox"
                      checked={file.icfTemplate}
                      disabled={busyId === file.id}
                      onChange={() => toggleIcf(file)}
                    />
                    ICF template
                  </label>
                )}
                <Button size="sm" variant="ghost" icon={Download} onClick={() => download(file)} aria-label={`Download ${file.fileName}`}>
                  <span className="hidden sm:inline">Download</span>
                </Button>
                {!disabled && (
                  <Button
                    size="sm"
                    variant="ghost"
                    icon={busyId === file.id ? Loader2 : Trash2}
                    disabled={busyId === file.id}
                    onClick={() => removeFile(file)}
                    className="text-red-600 hover:bg-red-50 hover:text-red-700"
                    aria-label={`Remove ${file.fileName}`}
                  >
                    <span className="hidden sm:inline">Remove</span>
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      {agreementNotice && <p className="text-xs leading-relaxed text-slate-500">{agreementNotice}</p>}
    </div>
  );
}
