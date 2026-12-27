import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ChevronDown, ClipboardList, Loader2, RefreshCw } from 'lucide-react';
import AppLayout from '../../layouts/AppLayout';
import Alert from '../../components/Alert';
import Button from '../../components/Button';
import { EmptyState } from '../../components/BookmarkPage';
import ProposalForm from '../../components/proposals/ProposalForm';
import RequestReadOnlyView from '../../components/requests/RequestReadOnlyView';
import { useAuth } from '../../hooks/useAuth';
import { useCompanyRequests } from '../../hooks/useCompanyRequests';
import { proposalService } from '../../services/proposalService';
import { getErrorMessage } from '../../services/errors';
import { IS_DEMO_MODE } from '../../config';
import { REQUEST_EDIT_ROLES } from '../../utils/collectionRequirements';
import { lineItemRequests } from '../../utils/myRequests';

/** Requests in these states take no new proposals (the backend refuses them too). */
export const CLOSED_REQUEST_STATUSES = ['CANCELLED', 'REJECTED'];

/** Whether the signed-in user's company role may create proposals. The backend enforces the same roles. */
export const canCreateProposal = (user) => Boolean(user?.companyOwner) || REQUEST_EDIT_ROLES.includes(user?.companyRole);

/**
 * Request page › Create Proposal (/requests/:requestId/proposal). The existing proposal form, linked to one saved
 * request: its Request ID is filled in and read-only, and the request's saved Collection Requirements are shown as a
 * read-only reference. The request itself is never changed here; submitting stores a new proposal (its own Proposal ID
 * and pricing) linked to the request, then returns to the Request page.
 */
export default function CreateRequestProposalPage() {
  const { requestId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { requests, loading, error, refresh } = useCompanyRequests();
  const [options, setOptions] = useState({ data: null, loading: !IS_DEMO_MODE, error: '' });
  const [showReference, setShowReference] = useState(true);
  const dirty = useRef(false);
  const setDirty = useCallback((value) => {
    dirty.current = value;
  }, []);

  const request = useMemo(
    () => lineItemRequests(requests).find((r) => String(r.id) === String(requestId)),
    [requests, requestId],
  );

  const loadOptions = useCallback(async () => {
    if (IS_DEMO_MODE) return;
    setOptions((o) => ({ ...o, loading: true, error: '' }));
    try {
      setOptions({ data: await proposalService.getOptions(), loading: false, error: '' });
    } catch (err) {
      setOptions({ data: null, loading: false, error: getErrorMessage(err, {}, 'Could not load the proposal options.') });
    }
  }, []);

  useEffect(() => {
    loadOptions();
  }, [loadOptions]);

  useEffect(() => {
    const beforeUnload = (event) => {
      if (dirty.current) event.preventDefault();
    };
    window.addEventListener('beforeunload', beforeUnload);
    return () => window.removeEventListener('beforeunload', beforeUnload);
  }, []);

  const backToRequests = () => {
    dirty.current = false;
    navigate('/requests');
  };

  const handleSaved = (proposal, mode) => {
    if (mode !== 'submit') return;
    dirty.current = false;
    navigate('/requests', {
      replace: true,
      state: { proposalSubmitted: { proposalId: proposal.id, requestNumber: proposal.requestNumber ?? request?.requestNumber } },
    });
  };

  let body;
  if (IS_DEMO_MODE) {
    body = (
      <EmptyState icon={ClipboardList} title="Not available in demo mode">
        Requests and proposals are stored on the server, which demo mode does not use.
      </EmptyState>
    );
  } else if (loading && !request) {
    body = (
      <div className="card flex items-center gap-3 p-6 text-sm text-slate-500" role="status">
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        Loading the request…
      </div>
    );
  } else if (error && !request) {
    body = (
      <Alert
        type="error"
        title="Request unavailable"
        action={<Button size="sm" variant="secondary" icon={RefreshCw} onClick={refresh}>Try again</Button>}
      >
        {error}
      </Alert>
    );
  } else if (!request) {
    body = (
      <Alert type="error" title="Request not found">
        This request doesn’t exist or you don’t have access to it.
      </Alert>
    );
  } else if (!canCreateProposal(user)) {
    body = (
      <Alert type="warning" title="You can’t create proposals">
        Your role doesn’t allow creating proposals. Ask your company admin for access.
      </Alert>
    );
  } else if (CLOSED_REQUEST_STATUSES.includes(request.status)) {
    body = (
      <Alert type="warning" title="This request no longer takes proposals">
        Request ID {request.requestNumber} was {request.status === 'CANCELLED' ? 'cancelled' : 'rejected'}, so proposals
        can’t be submitted against it.
      </Alert>
    );
  } else {
    body = (
      <>
        <section aria-labelledby="request-reference-heading" className="card overflow-hidden">
          <button
            type="button"
            aria-expanded={showReference}
            aria-controls="request-reference"
            onClick={() => setShowReference((v) => !v)}
            className="flex w-full items-center justify-between gap-4 p-5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-cyan-500"
          >
            <span>
              <span id="request-reference-heading" className="block text-base font-semibold text-slate-900">
                Original Collection Requirements · Request ID {request.requestNumber}
              </span>
              <span className="mt-0.5 block text-sm text-slate-500">
                Read-only reference. Your proposal doesn’t change the request or its pricing.
              </span>
            </span>
            <ChevronDown
              className={`h-5 w-5 shrink-0 text-slate-400 transition-transform ${showReference ? 'rotate-180' : ''}`}
              aria-hidden="true"
            />
          </button>
          {showReference && (
            <div id="request-reference" className="border-t border-slate-100 p-5">
              <RequestReadOnlyView request={request} />
            </div>
          )}
        </section>

        {options.error && (
          <Alert
            type="warning"
            title="Some choices couldn’t be loaded"
            action={<Button size="sm" variant="secondary" icon={RefreshCw} onClick={loadOptions}>Try again</Button>}
          >
            {options.error} You can keep filling in the proposal.
          </Alert>
        )}

        {options.loading ? (
          <div className="card flex items-center gap-3 p-6 text-sm text-slate-500" role="status">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            Loading the proposal form…
          </div>
        ) : (
          <ProposalForm
            saved={null}
            options={options.data}
            optionsLoading={options.loading}
            requests={requests}
            requestsLoading={loading}
            lockedRequest={request}
            onSaved={handleSaved}
            onCancel={backToRequests}
            onDirtyChange={setDirty}
          />
        )}
      </>
    );
  }

  return (
    <AppLayout>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="text-sm font-medium text-cyan-700">
            Request{request ? ` · Request ID ${request.requestNumber}` : ''}
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">Create Proposal</h1>
          <p className="mt-1 text-sm text-slate-500">
            Enter your proposal for this request. It is saved as a separate proposal linked to the request.
          </p>
        </div>
        <Button
          as={Link}
          to="/requests"
          variant="secondary"
          icon={ArrowLeft}
          onClick={(event) => {
            if (dirty.current && !window.confirm('Discard your unsaved changes to this proposal?')) event.preventDefault();
          }}
        >
          Back to My Requests
        </Button>
      </div>
      <div className="mt-8 space-y-6">{body}</div>
    </AppLayout>
  );
}
