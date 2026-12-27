import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../../api/client';
import { PriorityBadge, NewBadge } from '../../components/Badges';
import Button, { Spinner } from '../../components/Button';
import RequestFilters from '../../components/RequestFilters';
import { useConfirm } from '../../context/ConfirmContext';
import { useToast } from '../../context/ToastContext';
import { STATUSES } from '../../utils/constants';
import { formatYMD, timeAgo, plural } from '../../utils/format';

const PAGE_SIZE = 25;
const FILTER_KEYS = ['q', 'specimenType', 'priority', 'status'];

export function StatusSelect({ request, onChanged, size }) {
  const confirm = useConfirm();
  const toast = useToast();
  const [saving, setSaving] = useState(false);

  const change = async (e) => {
    const status = e.target.value;
    if (status === request.status) return;
    const closing = status === 'Closed';
    const ok = await confirm({
      title: `Change ${request.requestId} to "${status}"?`,
      message: closing
        ? 'Closed requests are hidden from suppliers and they can no longer respond. You can reopen it later by changing the status again.'
        : `The status will change from "${request.status}" to "${status}".`,
      confirmText: closing ? 'Close request' : 'Change status',
      danger: closing,
    });
    if (!ok) return;
    setSaving(true);
    try {
      const res = await api.updateStatus(request.requestId, status);
      toast.success(res.message);
      onChanged(res.request);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <span className="status-select">
      <select
        className={`input ${size === 'sm' ? 'input-sm' : ''}`}
        value={request.status}
        onChange={change}
        disabled={saving}
        aria-label={`Status of ${request.requestId}`}
        onClick={(e) => e.stopPropagation()}
      >
        {STATUSES.map((s) => (
          <option key={s}>{s}</option>
        ))}
      </select>
      {saving && <Spinner size={14} />}
    </span>
  );
}

export default function ManageRequestsPage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const filters = Object.fromEntries(FILTER_KEYS.filter((k) => params.get(k)).map((k) => [k, params.get(k)]));
  const page = Math.max(1, Number(params.get('page')) || 1);
  const filtersKey = JSON.stringify(filters);

  const [data, setData] = useState({ items: [], total: 0, pages: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(
    async (signal) => {
      setLoading(true);
      setError('');
      try {
        const res = await api.listRequests({ ...JSON.parse(filtersKey), page, limit: PAGE_SIZE }, signal);
        setData(res);
      } catch (err) {
        if (err.name !== 'AbortError') setError(err.message);
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [filtersKey, page]
  );

  useEffect(() => {
    const ctrl = new AbortController();
    load(ctrl.signal);
    return () => ctrl.abort();
  }, [load]);

  const setFilters = (f) => {
    const next = new URLSearchParams();
    FILTER_KEYS.forEach((k) => f[k] && next.set(k, f[k]));
    setParams(next, { replace: true });
  };
  const goPage = (p) => {
    const next = new URLSearchParams(params);
    next.set('page', String(p));
    setParams(next);
  };

  const replaceItem = ({ createdBy: _c, ...updated }) =>
    setData((d) => ({ ...d, items: d.items.map((r) => (r._id === updated._id ? { ...r, ...updated } : r)) }));

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>Manage Requests</h1>
          <p className="muted">Search, edit and change the status of every request. Requests are never deleted — close them instead.</p>
        </div>
        <div className="page-header-actions">
          <Button variant="secondary" onClick={() => load()} loading={loading} loadingText="Refreshing…">
            ↻ Refresh
          </Button>
          <Link className="btn btn-primary" to="/admin/upload">
            + Add requests
          </Link>
        </div>
      </div>

      <RequestFilters
        value={filters}
        onChange={setFilters}
        statuses={STATUSES}
        searchField="q"
        searchPlaceholder="Search ID, disease or notes…"
      />

      {error && (
        <div className="alert alert-error" role="alert">
          <strong>{error}</strong>
          <Button variant="secondary" size="sm" onClick={() => load()}>
            Try again
          </Button>
        </div>
      )}

      <div className="card table-card">
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Specimen</th>
                <th>Disease</th>
                <th className="num">Qty</th>
                <th>Priority</th>
                <th>Deadline</th>
                <th className="num">Responses</th>
                <th>Created</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((r) => (
                <tr key={r._id} className="clickable" onClick={() => navigate(`/admin/requests/${r.requestId}`)}>
                  <td>
                    <Link to={`/admin/requests/${r.requestId}`} className="mono" onClick={(e) => e.stopPropagation()}>
                      {r.requestId}
                    </Link>{' '}
                    <NewBadge createdAt={r.createdAt} />
                  </td>
                  <td>{r.specimenType}</td>
                  <td className="truncate" title={r.disease}>
                    {r.disease}
                  </td>
                  <td className="num">{r.quantity}</td>
                  <td>
                    <PriorityBadge priority={r.priority} />
                  </td>
                  <td>{formatYMD(r.deadline)}</td>
                  <td className="num">{r.responseCount ? <strong>{r.responseCount}</strong> : <span className="muted">0</span>}</td>
                  <td className="muted nowrap" title={r.createdBy?.name ? `by ${r.createdBy.name}` : ''}>
                    {timeAgo(r.createdAt)}
                  </td>
                  <td onClick={(e) => e.stopPropagation()}>
                    <StatusSelect request={r} onChanged={replaceItem} size="sm" />
                  </td>
                </tr>
              ))}
              {!loading && data.items.length === 0 && (
                <tr>
                  <td colSpan={9} className="empty-row">
                    {Object.keys(filters).length ? 'No requests match these filters.' : 'No requests yet. Click “+ Add requests” to create some.'}
                  </td>
                </tr>
              )}
              {loading && data.items.length === 0 && (
                <tr>
                  <td colSpan={9} className="empty-row">
                    <Spinner label="Loading requests…" />
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        {data.total > 0 && (
          <div className="pager">
            <span className="muted small">
              {plural(data.total, 'request')} · page {page} of {Math.max(1, data.pages)}
            </span>
            <div>
              <Button variant="secondary" size="sm" disabled={page <= 1 || loading} onClick={() => goPage(page - 1)}>
                ← Previous
              </Button>{' '}
              <Button variant="secondary" size="sm" disabled={page >= data.pages || loading} onClick={() => goPage(page + 1)}>
                Next →
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
