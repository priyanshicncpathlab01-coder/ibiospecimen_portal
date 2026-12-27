import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, ClipboardList, FilePlus2, ListChecks } from 'lucide-react';
import { BookmarkPage, EmptyState } from '../../components/BookmarkPage';
import Button from '../../components/Button';
import LineItemRequirementsForm from '../../components/requests/collection/LineItemRequirementsForm';
import LineItemsTable from '../../components/requests/collection/LineItemsTable';
import { IS_DEMO_MODE } from '../../config';

const DISCARD_PROMPT = 'Discard your unsaved changes to the collection requirements?';

/**
 * Request › Collection Requirements: generate a Request ID, enter the Patient Criteria and the line items (product
 * type, description, quantity, unit price) and save. Saving creates a new company request under that Request ID with
 * its Patient Criteria and all of its line items; the saved data then shows on the Request page (main navbar),
 * read-only.
 * Collection requirements saved earlier with the six-section form are kept in the database unchanged.
 */
export default function CollectionRequirementsPage() {
  // Bumped to give Cancel and "New collection requirements" a fresh, empty form
  const [formKey, setFormKey] = useState(0);
  // The server's copy of the last save, shown as a confirmation until a new form is started
  const [saved, setSaved] = useState(null);
  const dirty = useRef(false);
  const setDirty = useCallback((value) => {
    dirty.current = value;
  }, []);

  // Unsaved edits: ask before a refresh/close, and before following an in-app link (e.g. the sidebar).
  // The app uses <BrowserRouter>, which has no navigation blocker, so links are intercepted here instead.
  useEffect(() => {
    const beforeUnload = (event) => {
      if (dirty.current) event.preventDefault();
    };
    const onLinkClick = (event) => {
      const link = event.target.closest?.('a[href]');
      if (!dirty.current || !link || link.target === '_blank') return;
      if (window.confirm(DISCARD_PROMPT)) {
        dirty.current = false;
      } else {
        // React Router's <Link> skips navigation when the click was already prevented
        event.preventDefault();
        event.stopPropagation();
      }
    };
    window.addEventListener('beforeunload', beforeUnload);
    document.addEventListener('click', onLinkClick, true);
    return () => {
      window.removeEventListener('beforeunload', beforeUnload);
      document.removeEventListener('click', onLinkClick, true);
    };
  }, []);

  const startNew = () => {
    dirty.current = false;
    setSaved(null);
    setFormKey((k) => k + 1);
  };

  if (IS_DEMO_MODE) {
    return (
      <BookmarkPage section="Request" title="Collection Requirements">
        <EmptyState icon={ClipboardList} title="Not available in demo mode">
          Collection requirements are stored on the server, which demo mode does not use.
        </EmptyState>
      </BookmarkPage>
    );
  }

  if (saved) {
    const count = saved.lineItems.length;
    return (
      <BookmarkPage section="Request" title="Collection Requirements">
        <section aria-labelledby="saved-heading" className="card overflow-hidden">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 p-5">
            <div className="flex min-w-0 items-start gap-3">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" aria-hidden="true" />
              <div>
                <h2 id="saved-heading" tabIndex={-1} className="text-base font-semibold text-slate-900">
                  Request ID {saved.requestCode} saved
                </h2>
                <p className="mt-0.5 text-sm text-slate-500">
                  Patient criteria and {count} line item{count === 1 ? '' : 's'} stored. They are listed, read-only, on the
                  Request page.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-3">
              <Button as={Link} to="/requests" variant="secondary" icon={ListChecks}>
                View on Request page
              </Button>
              <Button icon={FilePlus2} onClick={startNew}>
                New collection requirements
              </Button>
            </div>
          </div>
          <LineItemsTable
            label={`Saved collection requirements of Request ID ${saved.requestCode}`}
            requests={[{ id: saved.requestId, requestNumber: String(saved.requestCode), collectionLineItems: saved }]}
          />
        </section>
      </BookmarkPage>
    );
  }

  return (
    <BookmarkPage
      section="Request"
      title="Collection Requirements"
      description="Generate a Request ID, fill in the patient criteria and product line items, and save to create the request."
    >
      <LineItemRequirementsForm
        key={formKey}
        onSaved={(result) => {
          dirty.current = false;
          setSaved(result);
          requestAnimationFrame(() => document.getElementById('saved-heading')?.focus());
        }}
        onCancel={startNew}
        onDirtyChange={setDirty}
      />
    </BookmarkPage>
  );
}
