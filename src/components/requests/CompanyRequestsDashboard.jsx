import { useCallback, useMemo, useRef, useState } from 'react';
import { ClipboardList, Loader2, Plus, RefreshCw, Search, SearchX } from 'lucide-react';
import Alert from '../Alert';
import Button from '../Button';
import Input from '../Input';
import { EmptyState } from '../BookmarkPage';
import Dialog from './Dialog';
import CollectionRequirements, { collectionRequirementsHeadingId } from './collection/CollectionRequirements';
import NewRequestForm from './NewRequestForm';
import RequestDetails from './RequestDetails';
import RequestSummaryCards, { matchesFilter } from './RequestSummaryCards';
import RequestTable from './RequestTable';
import { useCompanyRequests } from '../../hooks/useCompanyRequests';
import { cn } from '../../utils/cn';
import { REQUEST_STATUSES } from '../../utils/constants';
import { specimenLabel } from '../../utils/requests';
import { IS_DEMO_MODE } from '../../config';

const TABS = [{ value: 'ALL', label: 'All' }, ...REQUEST_STATUSES];

/**
 * The "All Company Requests" dashboard: count tiles, search, status tabs, the request list,
 * and dialogs for creating a request and viewing (or cancelling) one.
 */
export default function CompanyRequestsDashboard() {
  const { requests, loading, error, refresh, upsert } = useCompanyRequests();
  const [filter, setFilter] = useState('ALL');
  const [query, setQuery] = useState('');
  const [creating, setCreating] = useState(false);
  const [openId, setOpenId] = useState(null);
  // Read from the list so the dialog shows the latest copy after a cancel
  const openRequest = requests.find((r) => r.id === openId);
  // True while the Collection Requirements form in the open dialog has unsaved edits
  const requirementsDirty = useRef(false);
  const setRequirementsDirty = useCallback((dirty) => {
    requirementsDirty.current = dirty;
  }, []);
  const closeDetails = () => {
    if (requirementsDirty.current && !window.confirm('Discard your unsaved changes to the collection requirements?')) return;
    requirementsDirty.current = false;
    setOpenId(null);
  };

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return requests.filter(
      (r) =>
        matchesFilter(r, filter) &&
        (!q || r.requestNumber.toLowerCase().includes(q) || specimenLabel(r).toLowerCase().includes(q)),
    );
  }, [requests, filter, query]);

  const newRequestButton = (
    <Button icon={Plus} onClick={() => setCreating(true)}>
      New request
    </Button>
  );

  let content;
  if (IS_DEMO_MODE) {
    content = (
      <EmptyState icon={ClipboardList} title="Not available in demo mode">
        Requests are stored on the server, which demo mode does not use.
      </EmptyState>
    );
  } else if (loading) {
    content = (
      <div className="card flex items-center gap-3 p-6 text-sm text-slate-500">
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        Loading your requests…
      </div>
    );
  } else if (error) {
    content = (
      <Alert
        type="error"
        title="Requests unavailable"
        action={
          <Button size="sm" variant="secondary" icon={RefreshCw} onClick={refresh}>
            Try again
          </Button>
        }
      >
        {error}
      </Alert>
    );
  } else if (requests.length === 0) {
    content = (
      <EmptyState icon={ClipboardList} title="No requests yet">
        When your company asks for specimens, each request appears here so you can follow its progress.
      </EmptyState>
    );
  } else {
    content = (
      <>
        <RequestSummaryCards requests={requests} active={filter} onSelect={setFilter} />

        <div className="space-y-3">
          <Input
            type="search"
            icon={Search}
            aria-label="Search requests"
            placeholder="Search by request ID or specimen type…"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          <div role="group" aria-label="Filter by status" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
            {TABS.map((tab) => (
              <button
                key={tab.value}
                type="button"
                aria-pressed={filter === tab.value}
                onClick={() => setFilter(tab.value)}
                className={cn(
                  'shrink-0 rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500',
                  filter === tab.value
                    ? 'bg-navy-800 text-white'
                    : 'bg-white text-slate-600 ring-1 ring-inset ring-slate-200 hover:bg-slate-50',
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {visible.length > 0 ? (
          <>
            <p className="text-xs text-slate-500" aria-live="polite">
              Showing {visible.length} of {requests.length} requests. Click a request to see its details.
            </p>
            <RequestTable requests={visible} onOpen={(r) => setOpenId(r.id)} />
          </>
        ) : (
          <EmptyState
            icon={SearchX}
            title="No matching requests"
            action={
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  setFilter('ALL');
                  setQuery('');
                }}
              >
                Show all requests
              </Button>
            }
          >
            Nothing matches this search or filter.
          </EmptyState>
        )}
      </>
    );
  }

  return (
    <>
      {!IS_DEMO_MODE && !loading && !error && requests.length > 0 && (
        <div className="flex justify-end">{newRequestButton}</div>
      )}
      {content}

      {creating && (
        <Dialog
          title="New specimen request"
          description="Tell us what you need. Our team will review it and update the status here."
          onClose={() => setCreating(false)}
        >
          <NewRequestForm
            onCancel={() => setCreating(false)}
            onCreated={(created) => {
              upsert(created);
              setCreating(false);
              setFilter('ALL');
              setQuery('');
            }}
          />
        </Dialog>
      )}

      {openRequest && (
        <Dialog
          title={openRequest.requestCode != null ? `Request ID ${openRequest.requestNumber}` : openRequest.requestNumber}
          description={
            <>
              Request details and{' '}
              <button
                type="button"
                className="link"
                onClick={() => {
                  const heading = document.getElementById(collectionRequirementsHeadingId(openRequest.id));
                  heading?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  heading?.focus({ preventScroll: true });
                }}
              >
                collection requirements
              </button>
              .
            </>
          }
          onClose={closeDetails}
          widthClassName="max-w-4xl"
        >
          <RequestDetails request={openRequest} onUpdated={upsert} onClose={() => setOpenId(null)} />
          <div className="mt-8 border-t border-slate-100 pt-6">
            <CollectionRequirements
              key={openRequest.id}
              requestId={openRequest.id}
              requestNumber={openRequest.requestNumber}
              lineItems={openRequest.collectionLineItems}
              onDirtyChange={setRequirementsDirty}
            />
          </div>
        </Dialog>
      )}
    </>
  );
}
