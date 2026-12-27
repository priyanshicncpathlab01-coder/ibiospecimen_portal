import { ChevronRight } from 'lucide-react';
import StatusBadge from './StatusBadge';
import { formatPrice, formatRequestDate, specimenLabel } from '../../utils/requests';

/** Request list: a table on wide screens, stacked cards on phones. Each row opens the request's details. */
export default function RequestTable({ requests, onOpen }) {
  return (
    <div className="card overflow-hidden">
      <table className="hidden w-full text-left text-sm md:table">
        <thead className="border-b border-slate-100 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
          <tr>
            <th scope="col" className="px-5 py-3">Request ID</th>
            <th scope="col" className="px-5 py-3">Specimen / tissue</th>
            <th scope="col" className="px-5 py-3 text-right">Quantity</th>
            <th scope="col" className="px-5 py-3 text-right">Unit price</th>
            <th scope="col" className="px-5 py-3">Submitted</th>
            <th scope="col" className="px-5 py-3">Status</th>
            <th scope="col" className="w-10 px-5 py-3">
              <span className="sr-only">Details</span>
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {requests.map((request) => (
            <tr key={request.id} onClick={() => onOpen(request)} className="cursor-pointer hover:bg-slate-50">
              <td className="px-5 py-3.5 font-semibold text-navy-800">
                {/* The real control is this button, so the row also works with the keyboard */}
                <button
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation();
                    onOpen(request);
                  }}
                  className="rounded hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500"
                >
                  {request.requestNumber}
                </button>
              </td>
              <td className="max-w-[16rem] truncate px-5 py-3.5 text-slate-700">{specimenLabel(request)}</td>
              <td className="px-5 py-3.5 text-right tabular-nums text-slate-700">{request.quantity ?? <span className="text-slate-400">—</span>}</td>
              <td className="whitespace-nowrap px-5 py-3.5 text-right tabular-nums text-slate-700">
                {formatPrice(request.unitPrice) || <span className="text-slate-400">—</span>}
              </td>
              <td className="whitespace-nowrap px-5 py-3.5 text-slate-500">{formatRequestDate(request.createdAt)}</td>
              <td className="px-5 py-3.5">
                <StatusBadge status={request.status} />
              </td>
              <td className="px-5 py-3.5 text-slate-300">
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <ul className="divide-y divide-slate-100 md:hidden">
        {requests.map((request) => (
          <li key={request.id}>
            <button
              type="button"
              onClick={() => onOpen(request)}
              className="flex w-full items-center gap-3 px-4 py-4 text-left hover:bg-slate-50 focus-visible:bg-slate-50 focus-visible:outline-none"
            >
              <span className="min-w-0 flex-1">
                <span className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-navy-800">{request.requestNumber}</span>
                  <StatusBadge status={request.status} />
                </span>
                <span className="mt-1 block truncate text-sm text-slate-700">
                  {specimenLabel(request)} · Qty {request.quantity ?? '—'}
                  {request.unitPrice !== null && request.unitPrice !== undefined && ` · ${formatPrice(request.unitPrice)} each`}
                </span>
                <span className="mt-0.5 block text-xs text-slate-500">Submitted {formatRequestDate(request.createdAt)}</span>
              </span>
              <ChevronRight className="h-4 w-4 shrink-0 text-slate-300" aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
