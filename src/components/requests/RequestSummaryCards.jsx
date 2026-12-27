import { CheckCircle2, Clock, ListChecks, XCircle } from 'lucide-react';
import { cn } from '../../utils/cn';

// "Pending" counts everything still waiting on our team, so users don't have to add two numbers themselves
const CARDS = [
  { filter: 'ALL', label: 'Total requests', icon: ListChecks, tone: 'bg-navy-50 text-navy-700', match: () => true },
  {
    filter: 'OPEN',
    label: 'Waiting for review',
    icon: Clock,
    tone: 'bg-amber-50 text-amber-700',
    match: (r) => r.status === 'PENDING' || r.status === 'UNDER_REVIEW',
  },
  { filter: 'APPROVED', label: 'Approved', icon: CheckCircle2, tone: 'bg-emerald-50 text-emerald-700', match: (r) => r.status === 'APPROVED' },
  { filter: 'REJECTED', label: 'Rejected', icon: XCircle, tone: 'bg-red-50 text-red-700', match: (r) => r.status === 'REJECTED' },
];

/** Count tiles at the top of the page. Clicking one filters the list below to that group. */
export default function RequestSummaryCards({ requests, active, onSelect }) {
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {CARDS.map(({ filter, label, icon: Icon, tone, match }) => {
        const selected = active === filter;
        return (
          <button
            key={filter}
            type="button"
            aria-pressed={selected}
            onClick={() => onSelect(filter)}
            className={cn(
              'card flex items-center gap-3 p-4 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500',
              selected ? 'ring-2 ring-navy-600' : 'hover:-translate-y-0.5 hover:shadow-md',
            )}
          >
            <span className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-xl', tone)}>
              <Icon className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="min-w-0">
              <span className="block text-2xl font-bold leading-none text-slate-900">{requests.filter(match).length}</span>
              <span className="mt-1 block text-xs font-medium text-slate-500">{label}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** Whether a request belongs to a filter chosen from the cards or the status tabs. */
export function matchesFilter(request, filter) {
  if (filter === 'ALL') return true;
  const card = CARDS.find((c) => c.filter === filter);
  return card ? card.match(request) : request.status === filter;
}
