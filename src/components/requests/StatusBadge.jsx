import { Ban, CheckCircle2, Clock, FileCheck2, Search, XCircle } from 'lucide-react';
import { cn } from '../../utils/cn';
import { REQUEST_STATUSES, labelFor } from '../../utils/constants';

// Colour and icon per status, so the state reads at a glance even without the text
export const STATUS_STYLES = {
  PENDING: { icon: Clock, badge: 'bg-amber-50 text-amber-800 ring-amber-200' },
  PROPOSAL_SUBMITTED: { icon: FileCheck2, badge: 'bg-violet-50 text-violet-800 ring-violet-200' },
  UNDER_REVIEW: { icon: Search, badge: 'bg-sky-50 text-sky-800 ring-sky-200' },
  APPROVED: { icon: CheckCircle2, badge: 'bg-emerald-50 text-emerald-800 ring-emerald-200' },
  REJECTED: { icon: XCircle, badge: 'bg-red-50 text-red-800 ring-red-200' },
  CANCELLED: { icon: Ban, badge: 'bg-slate-100 text-slate-600 ring-slate-200' },
};

export default function StatusBadge({ status, className }) {
  const style = STATUS_STYLES[status] ?? STATUS_STYLES.CANCELLED;
  const Icon = style.icon;
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset',
        style.badge,
        className,
      )}
    >
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      {labelFor(REQUEST_STATUSES, status)}
    </span>
  );
}
