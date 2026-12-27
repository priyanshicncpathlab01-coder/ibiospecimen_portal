import { useCallback, useEffect, useState } from 'react';
import { Loader2, Lock, Pencil, RefreshCw } from 'lucide-react';
import Alert from '../../Alert';
import Button from '../../Button';
import CollectionRequirementsForm from './CollectionRequirementsForm';
import LineItemsTable from './LineItemsTable';
import { requestService } from '../../../services/requestService';
import { getErrorMessage } from '../../../services/errors';
import { useAuth } from '../../../hooks/useAuth';
import { REQUEST_EDIT_ROLES } from '../../../utils/collectionRequirements';
import { formatRequestDate } from '../../../utils/requests';

export const collectionRequirementsHeadingId = (requestId) => `collection-requirements-${requestId}`;

/**
 * "Collection Requirements" section of a request's details. The full six-part form is always rendered:
 *  - nothing saved yet: an empty form, editable straight away by users who may change requests;
 *  - saved: the form filled with the saved values, locked until "Edit Collection Requirements";
 *  - loading or load error: the form stays on screen (locked) with a status message above it.
 * Only Company Admins, Managers and Request Managers can unlock it; the backend enforces the same roles.
 * `onDirtyChange(bool)` tells the parent whether there are unsaved edits, so closing the dialog can ask first.
 */
export default function CollectionRequirements(props) {
  // Saved through the line-item form of Request › Collection Requirements: shown read-only, never as the older form
  if (props.lineItems?.lineItems?.length) return <SavedLineItems {...props} />;
  return <SixSectionRequirements {...props} />;
}

/** Patient Criteria and line items saved for this request, read-only. */
function SavedLineItems({ requestId, requestNumber, lineItems, heading = 'Collection Requirements' }) {
  const headingId = collectionRequirementsHeadingId(requestId);
  return (
    <section aria-labelledby={headingId} className="space-y-4">
      <div className="min-w-0">
        <h3 id={headingId} tabIndex={-1} className="text-base font-semibold text-slate-900 focus:outline-none">
          {heading}
        </h3>
        <p className="mt-0.5 text-sm text-slate-500">
          Saved {formatRequestDate(lineItems.createdAt)}
          {lineItems.createdByEmail ? ` by ${lineItems.createdByEmail}` : ''}. Patient criteria and line items are read-only.
        </p>
      </div>
      <div className="card overflow-hidden">
        <LineItemsTable
          label={`Collection requirements of request ${requestNumber}`}
          requests={[{ id: requestId, requestNumber, collectionLineItems: lineItems }]}
        />
      </div>
    </section>
  );
}

/** Collection requirements in the earlier six-section format (records saved before the line-item form). */
function SixSectionRequirements({ requestId, onDirtyChange, heading = 'Collection Requirements' }) {
  const { user } = useAuth();
  const canEdit = REQUEST_EDIT_ROLES.includes(user?.companyRole);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [saved, setSaved] = useState(null);
  const [editing, setEditing] = useState(false);
  // Bumped to remount the form with fresh values (after load, save or cancel)
  const [formKey, setFormKey] = useState(0);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    setEditing(false);
    try {
      const data = await requestService.getCollectionRequirements(requestId);
      setSaved(data);
      // Nothing saved yet: open the empty form for users who can fill it in
      setEditing(data === null && canEdit);
      setFormKey((k) => k + 1);
    } catch (err) {
      setLoadError(
        getErrorMessage(
          err,
          { 404: 'This request no longer exists.' },
          'We couldn’t load the saved collection requirements.',
        ),
      );
    } finally {
      setLoading(false);
    }
  }, [requestId, canEdit]);

  useEffect(() => {
    load();
  }, [load]);

  const handleSaved = (result) => {
    setSaved(result);
    setEditing(false);
    setFormKey((k) => k + 1);
  };

  const handleCancel = () => {
    setFormKey((k) => k + 1);
    // With nothing saved there is no saved copy to return to, so the blank form stays editable
    if (saved) setEditing(false);
  };

  const headingId = collectionRequirementsHeadingId(requestId);
  let subtitle = 'Patient, specimen and data criteria, shipping, instructions and terms for this request.';
  if (saved && !loading) subtitle = `Last updated ${formatRequestDate(saved.updatedAt)} by ${saved.updatedByEmail}.`;

  return (
    <section aria-labelledby={headingId} className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 id={headingId} tabIndex={-1} className="text-base font-semibold text-slate-900 focus:outline-none">
            {heading}
          </h3>
          <p className="mt-0.5 text-sm text-slate-500">{subtitle}</p>
        </div>
        {canEdit && saved && !editing && !loading && !loadError && (
          <Button size="sm" variant="secondary" icon={Pencil} onClick={() => setEditing(true)}>
            Edit Collection Requirements
          </Button>
        )}
      </div>

      {loading && (
        <div className="flex items-center gap-2 text-sm text-slate-500" role="status">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          Loading saved collection requirements…
        </div>
      )}
      {loadError && (
        <Alert
          type="error"
          title="Saved requirements couldn’t be loaded"
          action={
            <Button size="sm" variant="secondary" icon={RefreshCw} onClick={load}>
              Try again
            </Button>
          }
        >
          {loadError} The form is locked until they load, so nothing is overwritten by mistake.
        </Alert>
      )}
      {!loading && !loadError && !canEdit && (
        <p className="flex items-center gap-2 text-sm text-slate-500">
          <Lock className="h-4 w-4" aria-hidden="true" />
          {saved
            ? 'View only. Company Admins, Managers and Request Managers can change these requirements.'
            : 'No collection requirements saved yet. Company Admins, Managers and Request Managers can fill them in.'}
        </p>
      )}

      <CollectionRequirementsForm
        key={formKey}
        requestId={requestId}
        saved={saved}
        readOnly={!editing}
        onSaved={handleSaved}
        onCancel={handleCancel}
        onDirtyChange={onDirtyChange}
        onConflict={load}
      />
    </section>
  );
}
