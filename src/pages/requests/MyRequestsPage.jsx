import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ChevronLeft, ChevronRight, ClipboardList, FilePen, FilePlus2, Info, Loader2, RefreshCw, Search } from 'lucide-react';
import AppLayout from '../../layouts/AppLayout';
import Alert from '../../components/Alert';
import Button from '../../components/Button';
import Input from '../../components/Input';
import { EmptyState } from '../../components/BookmarkPage';
import Dialog from '../../components/requests/Dialog';
import RequestReadOnlyView, { OverallStatusBadge } from '../../components/requests/RequestReadOnlyView';
import { useAuth } from '../../hooks/useAuth';
import { useCompanyRequests } from '../../hooks/useCompanyRequests';
import { CLOSED_REQUEST_STATUSES, canCreateProposal } from './CreateRequestProposalPage';
import { IS_DEMO_MODE } from '../../config';
import {
  deadlineOf,
  earlierFormRequests,
  formatDayMonthYear,
  lineItemRequests,
  matchesKeyword,
  submittedProposals,
  totalAmountLabel,
} from '../../utils/myRequests';

const PAGE_SIZES = [10, 25, 50];

const COLUMNS = [
  { key: 'requestId', label: 'Request ID', className: 'w-32' },
  { key: 'description', label: 'Description', className: 'min-w-[20rem]' },
  { key: 'total', label: 'Total Amount', className: 'w-40 text-right' },
  { key: 'status', label: 'Overall Request Status', className: 'w-52' },
  { key: 'created', label: 'Created Date', className: 'w-36' },
  { key: 'deadline', label: 'Deadline Date', className: 'w-36' },
  { key: 'action', label: 'Action', className: 'w-44' },
];

/**
 * Request page (main navbar "Request"), "My Requests". Strictly read-only: one row per saved Collection Requirements
 * record of the signed-in company (Request ID, line item descriptions, grand total, status, created and deadline
 * dates), read from GET /requests (PostgreSQL, scoped to the company by the session). Clicking a Request ID opens the
 * complete saved record (Patient, Specimen and Data Criteria, Product Requirements, Grand Total) read-only. The only
 * action is Create Proposal, which opens /requests/:id/proposal; this page itself calls no create, update or delete
 * API. Requests are created through Profile › Request › Collection Requirements.
 */
export default function MyRequestsPage() {
  const { requests, loading, error, refresh } = useCompanyRequests();
  const { user } = useAuth();
  const mayPropose = canCreateProposal(user);
  const location = useLocation();
  const navigate = useNavigate();
  // Set by Create Proposal after a successful submit; kept here so a refresh doesn't show it again
  const [submittedNotice] = useState(() => location.state?.proposalSubmitted ?? null);
  useEffect(() => {
    if (location.state?.proposalSubmitted) navigate(location.pathname, { replace: true, state: null });
    // Once, on arrival
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [keyword, setKeyword] = useState('');
  const [pageSize, setPageSize] = useState(PAGE_SIZES[0]);
  const [page, setPage] = useState(1);
  const [openId, setOpenId] = useState(null);

  const saved = useMemo(() => lineItemRequests(requests), [requests]);
  const earlierCount = useMemo(() => earlierFormRequests(requests).length, [requests]);
  const filtered = useMemo(() => saved.filter((r) => matchesKeyword(r, keyword)), [saved, keyword]);
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const shown = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const openRequest = saved.find((r) => r.id === openId);

  // A new search or page size starts again at page 1
  useEffect(() => {
    setPage(1);
  }, [keyword, pageSize]);

  let body;
  if (IS_DEMO_MODE) {
    body = (
      <EmptyState icon={ClipboardList} title="Not available in demo mode">
        Requests are stored on the server, which demo mode does not use.
      </EmptyState>
    );
  } else if (loading && requests.length === 0) {
    body = (
      <div className="card flex items-center gap-3 p-6 text-sm text-slate-500" role="status">
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        Loading your requests…
      </div>
    );
  } else if (error && requests.length === 0) {
    body = (
      <Alert
        type="error"
        title="Requests unavailable"
        action={<Button size="sm" variant="secondary" icon={RefreshCw} onClick={refresh}>Try again</Button>}
      >
        {error}
      </Alert>
    );
  } else if (saved.length === 0) {
    body = (
      <EmptyState icon={ClipboardList} title="No requests available">
        Your company has no saved requests yet. Each Collection Requirements form saved under Profile › Request ›
        Collection Requirements appears here with its Request ID, total amount and status.
      </EmptyState>
    );
  } else {
    body = (
      <section aria-labelledby="my-requests-dashboard-heading" className="card overflow-hidden">
        <div className="border-b border-slate-100 px-5 pt-5">
          <h2 id="my-requests-dashboard-heading" className="text-base font-semibold text-slate-900">
            My Requests Dashboard
          </h2>
          <p className="mt-0.5 text-sm text-slate-500">Click a Request ID to view its saved collection requirements.</p>
        </div>
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-slate-100 p-5">
          <Input
            label="Search"
            icon={Search}
            type="search"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder="Search by keyword, e.g. Request ID, description or status"
            className="w-full max-w-md"
          />
          <div className="flex items-center gap-3 text-sm text-slate-500">
            <span role="status">
              {filtered.length} of {saved.length} {saved.length === 1 ? 'request' : 'requests'}
            </span>
            <Button size="sm" variant="ghost" icon={RefreshCw} onClick={refresh} loading={loading} loadingText="Refreshing…">
              Refresh
            </Button>
          </div>
          {error && <p className="w-full text-sm text-red-700">{error} The list below may be out of date.</p>}
        </div>

        {filtered.length === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-slate-500">No requests match your search.</p>
        ) : (
          <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="My requests">
            <table className="w-full min-w-[70rem] text-left text-sm">
              <thead className="border-b border-slate-100 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  {COLUMNS.map((column) => (
                    <th key={column.key} scope="col" className={`px-5 py-3 ${column.className}`}>
                      {column.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {shown.map((request) => {
                  const lines = request.collectionLineItems.lineItems;
                  const deadline = formatDayMonthYear(deadlineOf(request));
                  return (
                    <tr key={request.id} className="align-top hover:bg-slate-50">
                      <th scope="row" className="px-5 py-3.5 text-left font-semibold tabular-nums">
                        <button
                          type="button"
                          onClick={() => setOpenId(request.id)}
                          className="rounded text-navy-800 underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500"
                          aria-label={`View Request ID ${request.requestNumber}`}
                        >
                          {request.requestNumber}
                        </button>
                      </th>
                      <td className="px-5 py-3.5 text-slate-700">
                        {lines.length === 1 ? (
                          <p className="line-clamp-3 whitespace-pre-line break-words">
                            {lines[0].description || <span className="text-slate-400">No description</span>}
                          </p>
                        ) : (
                          <ol className="space-y-1">
                            {lines.map((line) => (
                              <li key={line.lineItem} className="flex gap-2">
                                <span className="shrink-0 tabular-nums text-slate-400">{line.lineItem}.</span>
                                <span className="line-clamp-2 min-w-0 break-words">
                                  {line.description || <span className="text-slate-400">No description</span>}
                                </span>
                              </li>
                            ))}
                          </ol>
                        )}
                      </td>
                      <td
                        className={`whitespace-nowrap px-5 py-3.5 text-right font-medium tabular-nums ${
                          submittedProposals(request).length ? 'text-slate-900' : 'text-slate-500'
                        }`}
                      >
                        {totalAmountLabel(request)}
                      </td>
                      <td className="px-5 py-3.5">
                        <OverallStatusBadge status={request.status} />
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5 tabular-nums text-slate-700">
                        {formatDayMonthYear(request.createdAt)}
                      </td>
                      <td className={`whitespace-nowrap px-5 py-3.5 tabular-nums ${deadline ? 'text-slate-700' : 'text-slate-400'}`}>
                        {deadline || 'Not Set'}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3">
                        {(() => {
                          const closed = CLOSED_REQUEST_STATUSES.includes(request.status);
                          const reason = !mayPropose
                            ? 'Your role doesn’t allow creating proposals'
                            : closed
                              ? 'This request no longer takes proposals'
                              : null;
                          return reason ? (
                            <Button size="sm" variant="secondary" icon={FilePen} disabled title={reason} aria-label={`Create Proposal for Request ID ${request.requestNumber} (${reason})`}>
                              Create Proposal
                            </Button>
                          ) : (
                            <Button
                              as={Link}
                              to={`/requests/${request.id}/proposal`}
                              size="sm"
                              icon={FilePen}
                              aria-label={`Create Proposal for Request ID ${request.requestNumber}`}
                            >
                              Create Proposal
                            </Button>
                          );
                        })()}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {filtered.length > 0 && (
          <nav
            aria-label="Pagination"
            className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-5 py-3 text-sm text-slate-600"
          >
            <div className="flex items-center gap-2">
              <label htmlFor="my-requests-page-size">Requests per page</label>
              <select
                id="my-requests-page-size"
                value={pageSize}
                onChange={(e) => setPageSize(Number(e.target.value))}
                className="input h-9 w-20 py-1"
              >
                {PAGE_SIZES.map((n) => (
                  <option key={n} value={n}>{n}</option>
                ))}
              </select>
            </div>
            <div className="flex items-center gap-2">
              <span>
                {(currentPage - 1) * pageSize + 1}–{Math.min(currentPage * pageSize, filtered.length)} of {filtered.length}
              </span>
              <Button size="sm" variant="secondary" icon={ChevronLeft} disabled={currentPage <= 1} onClick={() => setPage(currentPage - 1)} aria-label="Previous page" />
              <span>Page {currentPage} of {pageCount}</span>
              <Button size="sm" variant="secondary" icon={ChevronRight} disabled={currentPage >= pageCount} onClick={() => setPage(currentPage + 1)} aria-label="Next page" />
            </div>
          </nav>
        )}
      </section>
    );
  }

  return (
    <AppLayout>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="text-sm font-medium text-cyan-700">Request</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">My Requests</h1>
          <p className="mt-1 text-sm text-slate-500">
            Read-only view of every Collection Requirements form your company has saved, one row per Request ID.
          </p>
        </div>
        {!IS_DEMO_MODE && (
          // Navigation only: the proposal page is otherwise not linked from the navbar any more
          <Button as={Link} to="/proposal" variant="secondary" icon={FilePlus2}>
            Create Proposal
          </Button>
        )}
      </div>
      <div className="mt-8 space-y-6">
        {submittedNotice && (
          <Alert type="success" title="Proposal submitted successfully.">
            Your proposal for Request ID {submittedNotice.requestNumber} has been saved and linked to the request.
          </Alert>
        )}
        {body}
        {!IS_DEMO_MODE && earlierCount > 0 && (
          <p className="flex items-start gap-2 text-sm text-slate-500">
            <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            {earlierCount} {earlierCount === 1 ? 'request was' : 'requests were'} saved with the earlier Collection
            Requirements form (patient, specimen and data criteria). They are kept unchanged and can be viewed from
            All Company Requests.
          </p>
        )}
      </div>

      {openRequest && (
        <Dialog
          title={`Request ID ${openRequest.requestNumber}`}
          description="Saved collection requirements (read-only)."
          onClose={() => setOpenId(null)}
          widthClassName="max-w-5xl"
        >
          <RequestReadOnlyView request={openRequest} />
        </Dialog>
      )}
    </AppLayout>
  );
}
