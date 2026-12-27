import { DATA_COLUMNS, PATIENT_COLUMNS, SPECIMEN_COLUMNS, formatAmount, formatQuantity } from './collectionLineItems';
import { REQUEST_STATUSES, labelFor } from './constants';
import { formatMoney } from './proposals';

// Request page (main navbar "Request"): read-only list of the Collection Requirements saved through Profile › Request ›
// Collection Requirements, one row per Request ID. Every value comes from GET /requests (PostgreSQL); nothing is invented.

/** Requests saved with line items, newest first (the API already sorts them). */
export const lineItemRequests = (requests) => requests.filter((r) => r.collectionLineItems?.lineItems?.length);

/** Requests saved with the earlier six-section form and no line items. Kept in the database unchanged. */
export const earlierFormRequests = (requests) =>
  requests.filter((r) => r.collectionRequirements && !r.collectionLineItems?.lineItems?.length);

/** Shown when a request has no status yet. Every request the backend creates starts as PENDING. */
export const NOT_STARTED_LABEL = 'Not Started';

/** Label of the request's Overall Request Status. */
export const statusLabel = (request) => (request.status ? labelFor(REQUEST_STATUSES, request.status) : NOT_STARTED_LABEL);

/**
 * "17/12/2026" from the LocalDateTime the backend sends ("2026-12-17T10:15:30"). Read from the string itself so the
 * stored date is shown exactly, whatever the browser's time zone. '' when there is no date.
 */
export function formatDayMonthYear(value) {
  if (!value) return '';
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(value));
  if (match) return `${match[3]}/${match[2]}/${match[1]}`;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}`;
}

/** Saved deadline of the request, or null. The backend does not store a deadline yet, so this is null for now. */
export const deadlineOf = (request) => request.deadlineDate ?? request.collectionLineItems?.deadlineDate ?? null;

/** Submitted proposals against the request (each with its own Proposal ID and quoted amount), oldest first. */
export const submittedProposals = (request) => request.proposals ?? [];

/** Shown in Total Amount until a supplier has submitted a proposal against the request. */
export const AWAITING_PROPOSAL_LABEL = 'Awaiting Proposal';

/** "1 proposal received" / "3 proposals received". */
export const proposalCountLabel = (count) => `${count} ${count === 1 ? 'proposal' : 'proposals'} received`;

/**
 * Total Amount of a request on the Request page: "Awaiting Proposal" until a proposal is submitted. After that the
 * request's own saved amount when it has one (requests saved earlier with prices), otherwise how many proposals were
 * received. A supplier's quote never replaces the request's amount; each quote is shown with its own proposal.
 */
export function totalAmountLabel(request) {
  const count = submittedProposals(request).length;
  if (count === 0) return AWAITING_PROPOSAL_LABEL;
  return formatAmount(request.collectionLineItems?.grandTotal) || proposalCountLabel(count);
}

/** Amount of a submitted proposal in its own currency, formatted like the proposal pages. */
export const formatProposalAmount = (proposal) => formatMoney(proposal.totalAmount, proposal.currency || 'USD');

/** Keyword search over every value shown on the page and in a request's read-only view (case-insensitive). */
export function matchesKeyword(request, keyword) {
  const q = keyword.trim().toLowerCase();
  if (!q) return true;
  const saved = request.collectionLineItems;
  const values = [
    request.requestNumber,
    totalAmountLabel(request),
    formatAmount(saved.grandTotal),
    statusLabel(request),
    formatDayMonthYear(request.createdAt),
    formatDayMonthYear(deadlineOf(request)) || 'Not Set',
  ];
  const sections = [
    [saved.patient, PATIENT_COLUMNS],
    [saved.specimen, SPECIMEN_COLUMNS],
    [saved.data, DATA_COLUMNS],
  ];
  sections.forEach(([section, columns]) => {
    if (section) columns.forEach((column) => values.push(column.value(section)));
  });
  saved.lineItems.forEach((line) => {
    values.push(
      line.productType,
      line.description,
      formatQuantity(line.quantity),
      formatAmount(line.unitPrice),
      formatAmount(line.lineTotal),
    );
  });
  submittedProposals(request).forEach((proposal) => values.push(String(proposal.proposalId), formatProposalAmount(proposal)));
  return values.some((v) => String(v ?? '').toLowerCase().includes(q));
}
