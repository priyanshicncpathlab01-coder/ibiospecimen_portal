import { CircleDashed } from 'lucide-react';
import StatusBadge from './StatusBadge';
import { cn } from '../../utils/cn';
import { DATA_COLUMNS, PATIENT_COLUMNS, SPECIMEN_COLUMNS, formatAmount, formatQuantity } from '../../utils/collectionLineItems';
import {
  AWAITING_PROPOSAL_LABEL,
  NOT_STARTED_LABEL,
  deadlineOf,
  formatDayMonthYear,
  formatProposalAmount,
  submittedProposals,
} from '../../utils/myRequests';

const Dash = () => <span className="text-slate-400">-</span>;

/** Overall Request Status badge; "Not Started" when the request has no status. Display only. */
export function OverallStatusBadge({ status }) {
  if (status) return <StatusBadge status={status} />;
  return (
    <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600 ring-1 ring-inset ring-slate-200">
      <CircleDashed className="h-3.5 w-3.5" aria-hidden="true" />
      {NOT_STARTED_LABEL}
    </span>
  );
}

function CriteriaSection({ title, values, columns }) {
  return (
    <section aria-label={title} className="rounded-xl border border-slate-200">
      <h3 className="border-b border-slate-200 bg-navy-50 px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-navy-800">
        {title}
      </h3>
      {values ? (
        <dl className="grid gap-x-6 gap-y-4 p-4 sm:grid-cols-2 lg:grid-cols-3">
          {columns.map((column) => {
            const value = column.value(values);
            return (
              <div key={column.key} className={cn('min-w-0', column.key.toLowerCase().includes('additionalinfo') && 'sm:col-span-2 lg:col-span-3')}>
                <dt className="text-xs font-medium text-slate-500">{column.label}</dt>
                <dd className="mt-0.5 whitespace-pre-line break-words text-sm text-slate-900">{value || <Dash />}</dd>
              </div>
            );
          })}
        </dl>
      ) : (
        <p className="p-4 text-sm text-slate-500">Not recorded for this request.</p>
      )}
    </section>
  );
}

/**
 * Submitted proposals against the request, each in its own record with its Proposal ID and the supplier's quoted
 * amount. The request's own values are never replaced by a quote.
 */
function SubmittedProposals({ proposals }) {
  return (
    <section aria-label="Submitted Proposals" className="overflow-hidden rounded-xl border border-slate-200">
      <h3 className="border-b border-slate-200 bg-navy-50 px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-navy-800">
        Submitted Proposals
      </h3>
      {proposals.length === 0 ? (
        <p className="p-4 text-sm text-slate-500">{AWAITING_PROPOSAL_LABEL}. No supplier has submitted a proposal yet.</p>
      ) : (
        <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Submitted proposals">
          <table className="w-full min-w-[32rem] text-left text-sm">
            <thead className="border-b border-slate-100 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th scope="col" className="px-4 py-2.5">Proposal ID</th>
                <th scope="col" className="px-4 py-2.5">Submitted Date</th>
                <th scope="col" className="px-4 py-2.5 text-right">Total Proposal Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {proposals.map((proposal) => (
                <tr key={proposal.proposalId}>
                  <td className="px-4 py-3 font-medium tabular-nums text-slate-900">{proposal.proposalId}</td>
                  <td className="px-4 py-3 tabular-nums text-slate-700">{formatDayMonthYear(proposal.submittedAt) || <Dash />}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-right font-semibold tabular-nums text-navy-900">
                    {formatProposalAmount(proposal)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

/**
 * Strictly read-only view of one saved Collection Requirements record: request summary, Patient, Specimen and Data
 * Criteria, Product Requirements and the Grand Total, and the proposals submitted against it. Quantity and pricing
 * show "-" until a supplier quotes them; each quote appears with its own proposal. It has no inputs and calls no API.
 */
export default function RequestReadOnlyView({ request }) {
  const saved = request.collectionLineItems;
  const lines = saved.lineItems ?? [];
  const deadline = formatDayMonthYear(deadlineOf(request));

  return (
    <div className="space-y-5">
      <dl className="grid gap-4 rounded-xl bg-slate-50 p-4 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <dt className="text-xs font-medium text-slate-500">Overall Request Status</dt>
          <dd className="mt-1">
            <OverallStatusBadge status={request.status} />
          </dd>
        </div>
        <div>
          <dt className="text-xs font-medium text-slate-500">Created Date</dt>
          <dd className="mt-1 text-sm tabular-nums text-slate-900">{formatDayMonthYear(request.createdAt) || <Dash />}</dd>
        </div>
        <div>
          <dt className="text-xs font-medium text-slate-500">Deadline Date</dt>
          <dd className={cn('mt-1 text-sm tabular-nums', deadline ? 'text-slate-900' : 'text-slate-500')}>
            {deadline || 'Not Set'}
          </dd>
        </div>
        <div>
          <dt className="text-xs font-medium text-slate-500">Grand Total</dt>
          <dd className="mt-1 text-sm font-bold tabular-nums text-navy-900">{formatAmount(saved.grandTotal) || <Dash />}</dd>
        </div>
      </dl>

      <CriteriaSection title="Patient Criteria" values={saved.patient} columns={PATIENT_COLUMNS} />
      <CriteriaSection title="Specimen Criteria" values={saved.specimen} columns={SPECIMEN_COLUMNS} />
      <CriteriaSection title="Data Criteria" values={saved.data} columns={DATA_COLUMNS} />

      <section aria-label="Product Requirements" className="overflow-hidden rounded-xl border border-slate-200">
        <h3 className="border-b border-slate-200 bg-navy-50 px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-navy-800">
          Product Requirements
        </h3>
        <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Product requirements line items">
          <table className="w-full min-w-[44rem] text-left text-sm">
            <thead className="border-b border-slate-100 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th scope="col" className="w-20 px-4 py-2.5 text-center">Line Item</th>
                <th scope="col" className="px-4 py-2.5">Product Type</th>
                <th scope="col" className="px-4 py-2.5">Description</th>
                <th scope="col" className="w-24 px-4 py-2.5 text-right">Quantity</th>
                <th scope="col" className="w-32 px-4 py-2.5 text-right">Unit Price</th>
                <th scope="col" className="w-36 px-4 py-2.5 text-right">Line Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {lines.map((line) => (
                <tr key={line.lineItem} className="align-top">
                  <td className="px-4 py-3 text-center tabular-nums text-slate-700">{line.lineItem}</td>
                  <td className="break-words px-4 py-3 font-medium text-slate-900">{line.productType}</td>
                  <td className="max-w-[24rem] whitespace-pre-line break-words px-4 py-3 text-slate-700">
                    {line.description || <Dash />}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums text-slate-700">
                    {formatQuantity(line.quantity) || <Dash />}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums text-slate-700">{formatAmount(line.unitPrice) || <Dash />}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-right font-medium tabular-nums text-slate-900">
                    {formatAmount(line.lineTotal) || <Dash />}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-slate-200 bg-slate-50">
                <th
                  scope="row"
                  colSpan={5}
                  className="px-4 py-2.5 text-right text-xs font-semibold uppercase tracking-wide text-slate-500"
                >
                  Grand Total
                </th>
                <td className="whitespace-nowrap px-4 py-2.5 text-right font-bold tabular-nums text-navy-900">
                  {formatAmount(saved.grandTotal) || <Dash />}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </section>

      <SubmittedProposals proposals={submittedProposals(request)} />
    </div>
  );
}
