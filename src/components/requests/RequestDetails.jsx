import { useState } from 'react';
import { Ban } from 'lucide-react';
import Alert from '../Alert';
import Button from '../Button';
import StatusBadge from './StatusBadge';
import { requestService } from '../../services/requestService';
import { getErrorMessage } from '../../services/errors';
import { useToast } from '../../hooks/useToast';
import { REQUEST_STATUSES } from '../../utils/constants';
import { formatPrice, formatRequestDate, specimenLabel, totalPrice } from '../../utils/requests';

/** Contents of the details dialog. Pending requests can be cancelled after a confirmation step. */
export default function RequestDetails({ request, onUpdated, onClose }) {
  const toast = useToast();
  const [confirming, setConfirming] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [error, setError] = useState('');
  const hint = REQUEST_STATUSES.find((s) => s.value === request.status)?.hint;

  const cancelRequest = async () => {
    setCancelling(true);
    setError('');
    try {
      const updated = await requestService.cancelRequest(request.id);
      toast.success('Request cancelled', `${updated.requestNumber} has been cancelled.`);
      onUpdated(updated);
      onClose();
    } catch (err) {
      setError(getErrorMessage(err, { 404: 'This request no longer exists.' }, 'We couldn’t cancel this request.'));
      setConfirming(false);
    } finally {
      setCancelling(false);
    }
  };

  const rows = [
    ['Specimen / tissue', specimenLabel(request)],
    ['Quantity', request.quantity ?? <span className="font-normal text-slate-400">Not given</span>],
    ['Unit price', formatPrice(request.unitPrice) || <span className="font-normal text-slate-400">Not given</span>],
    [
      'Estimated total',
      formatPrice(totalPrice(request.quantity, request.unitPrice)) || <span className="font-normal text-slate-400">—</span>,
    ],
    ['Submitted', formatRequestDate(request.createdAt)],
    ['Last updated', formatRequestDate(request.updatedAt)],
  ];

  return (
    <div className="space-y-5">
      <div className="rounded-xl bg-slate-50 p-4">
        <StatusBadge status={request.status} />
        {hint && <p className="mt-2 text-sm text-slate-600">{hint}</p>}
      </div>

      <dl className="grid gap-4 text-sm sm:grid-cols-2">
        {rows.map(([label, value]) => (
          <div key={label}>
            <dt className="text-xs text-slate-500">{label}</dt>
            <dd className="mt-0.5 break-words font-medium text-slate-900">{value}</dd>
          </div>
        ))}
        <div className="sm:col-span-2">
          <dt className="text-xs text-slate-500">Notes</dt>
          <dd className="mt-0.5 whitespace-pre-line break-words text-slate-900">
            {request.notes || <span className="text-slate-400">No notes</span>}
          </dd>
        </div>
      </dl>

      {error && <Alert type="error">{error}</Alert>}

      {request.status === 'PENDING' && (
        <div className="border-t border-slate-100 pt-5">
          {confirming ? (
            <Alert
              type="warning"
              title="Cancel this request?"
              action={
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" variant="danger" loading={cancelling} loadingText="Cancelling…" onClick={cancelRequest}>
                    Yes, cancel it
                  </Button>
                  <Button size="sm" variant="secondary" disabled={cancelling} onClick={() => setConfirming(false)}>
                    Keep request
                  </Button>
                </div>
              }
            >
              This can’t be undone. You can always send a new request later.
            </Alert>
          ) : (
            <Button variant="secondary" icon={Ban} onClick={() => setConfirming(true)}>
              Cancel request
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
