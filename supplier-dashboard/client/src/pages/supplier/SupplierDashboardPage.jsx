import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../../api/client';
import { Chip, NewBadge, PriorityBadge, StatusBadge } from '../../components/Badges';
import Button, { Spinner } from '../../components/Button';
import RequestFilters from '../../components/RequestFilters';
import { SUPPLIER_VISIBLE_STATUSES } from '../../utils/constants';
import { daysUntil, formatYMD, plural, timeAgo } from '../../utils/format';

const PAGE_SIZE = 24;
const REFRESH_MS = 60_000;
const FILTER_KEYS = ['disease', 'specimenType', 'priority', 'status'];
const VIEW_KEY = 'ibs.supplierView';

function Deadline({ ymd }) {
  if (!ymd) return <span className="muted">No deadline</span>;
  const d = daysUntil(ymd);
  const cls = d < 0 ? 'text-danger' : d <= 7 ? 'text-warning' : '';
  const hint = d < 0 ? 'passed' : d === 0 ? 'today' : `in ${plural(d, 'day')}`;
  return (
    <span className={cls}>
      {formatYMD(ymd)} <span className="small muted">({hint})</span>
    </span>
  );
}

const ResponseChip = ({ type }) =>
  type ? <Chip tone="success">✓ You {type === 'quote' ? 'sent a quote' : 'can supply'}</Chip> : null;

function RequestCard({ r }) {
  return (
    <Link to={`/supplier/requests/${r.requestId}`} className="card request-card">
      <div className="request-card-top">
        <span className="mono muted small">{r.requestId}</span>
        <span className="badges">
          <NewBadge createdAt={r.createdAt} />
          <StatusBadge status={r.status} />
        </span>
      </div>
      <h3 className="request-card-title">{r.specimenType}</h3>
      <p className="request-card-disease">{r.disease}</p>
      <dl className="mini-details">
        <div>
          <dt>Quantity</dt>
          <dd>{r.quantity}</dd>
        </div>
        <div>
          <dt>Paired</dt>
          <dd>{r.paired ? 'Yes' : 'No'}</dd>
        </div>
        <div className="span-all">
          <dt>Deadline</dt>
          <dd>
            <Deadline ymd={r.deadline} />
          </dd>
        </div>
      </dl>
      {r.clinicalData?.length > 0 && (
        <div className="chips">
          {r.clinicalData.map((c) => (
            <Chip key={c}>{c}</Chip>
          ))}
        </div>
      )}
      <div className="request-card-foot">
        <PriorityBadge priority={r.priority} />
        <ResponseChip type={r.myResponse} />
        <span className="muted small">{timeAgo(r.createdAt)}</span>
      </div>
    </Link>
  );
}

export default function SupplierDashboardPage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const filters = Object.fromEntries(FILTER_KEYS.filter((k) => params.get(k)).map((k) => [k, params.get(k)]));
  const filtersKey = JSON.stringify(filters);

  const [view, setView] = useState(() => {
    try {
      return localStorage.getItem(VIEW_KEY) || 'cards';
    } catch {
      return 'cards';
    }
  });
  const [pagesLoaded, setPagesLoaded] = useState(1);
  const [data, setData] = useState({ items: [], total: 0 });
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const [lastUpdated, setLastUpdated] = useState(null);
  const pagesRef = useRef(1);
  pagesRef.current = pagesLoaded;

  // Fetches everything loaded so far in one call (used for first load, filters and auto-refresh).
  const refresh = useCallback(
    async ({ silent = false, signal } = {}) => {
      if (!silent) setLoading(true);
      try {
        const res = await api.listRequests(
          { ...JSON.parse(filtersKey), page: 1, limit: Math.min(200, PAGE_SIZE * pagesRef.current) },
          signal
        );
        setData(res);
        setError('');
        setLastUpdated(new Date());
      } catch (err) {
        if (err.name !== 'AbortError' && !silent) setError(err.message);
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [filtersKey]
  );

  // Reload when filters change
  useEffect(() => {
    setPagesLoaded(1);
    pagesRef.current = 1;
    const ctrl = new AbortController();
    refresh({ signal: ctrl.signal });
    return () => ctrl.abort();
  }, [refresh]);

  // Auto-refresh so newly published requests appear without reloading the page
  useEffect(() => {
    const t = setInterval(() => {
      if (document.visibilityState === 'visible') refresh({ silent: true });
    }, REFRESH_MS);
    return () => clearInterval(t);
  }, [refresh]);

  const loadMore = async () => {
    setLoadingMore(true);
    try {
      const next = pagesLoaded + 1;
      const res = await api.listRequests({ ...filters, page: next, limit: PAGE_SIZE });
      setData((d) => {
        const seen = new Set(d.items.map((i) => i._id));
        return { ...res, items: [...d.items, ...res.items.filter((i) => !seen.has(i._id))] };
      });
      setPagesLoaded(next);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoadingMore(false);
    }
  };

  const setFilters = (f) => {
    const next = new URLSearchParams();
    FILTER_KEYS.forEach((k) => f[k] && next.set(k, f[k]));
    setParams(next, { replace: true });
  };

  const switchView = (v) => {
    setView(v);
    try {
      localStorage.setItem(VIEW_KEY, v);
    } catch {
      /* ignore */
    }
  };

  const newCount = data.items.filter((r) => Date.now() - new Date(r.createdAt).getTime() < 48 * 3600 * 1000).length;

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>Sourcing Requests</h1>
          <p className="muted">
            {loading && !data.items.length
              ? 'Loading…'
              : `${plural(data.total, 'request')}${newCount ? ` · ${newCount} new in the last 48 hours` : ''}. Newest first.`}
          </p>
        </div>
        <div className="page-header-actions">
          <div className="segmented segmented-sm" role="radiogroup" aria-label="View">
            {['cards', 'table'].map((v) => (
              <button key={v} type="button" role="radio" aria-checked={view === v} className={`segmented-btn ${view === v ? 'is-on' : ''}`} onClick={() => switchView(v)}>
                {v === 'cards' ? '▦ Cards' : '☰ Table'}
              </button>
            ))}
          </div>
          <Button variant="secondary" onClick={() => refresh()} loading={loading} loadingText="Refreshing…" title={lastUpdated ? `Last updated ${lastUpdated.toLocaleTimeString()}` : ''}>
            ↻ Refresh
          </Button>
        </div>
      </div>

      <RequestFilters value={filters} onChange={setFilters} statuses={SUPPLIER_VISIBLE_STATUSES} />

      {error && (
        <div className="alert alert-error" role="alert">
          <strong>{error}</strong>
          <Button variant="secondary" size="sm" onClick={() => refresh()}>
            Try again
          </Button>
        </div>
      )}

      {loading && !data.items.length ? (
        <div className="page-loader">
          <Spinner size={28} label="Loading requests…" />
        </div>
      ) : data.items.length === 0 ? (
        <div className="card empty">
          <div className="empty-icon" aria-hidden>
            ⌕
          </div>
          <p>
            <strong>{Object.keys(filters).length ? 'No requests match these filters.' : 'There are no open requests right now.'}</strong>
          </p>
          <p className="muted">
            {Object.keys(filters).length ? 'Try removing a filter.' : 'New requests will appear here automatically.'}
          </p>
          {Object.keys(filters).length > 0 && (
            <Button variant="secondary" onClick={() => setFilters({})}>
              Clear filters
            </Button>
          )}
        </div>
      ) : view === 'cards' ? (
        <div className="card-grid">
          {data.items.map((r) => (
            <RequestCard key={r._id} r={r} />
          ))}
        </div>
      ) : (
        <div className="card table-card">
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Specimen</th>
                  <th>Disease</th>
                  <th className="num">Qty</th>
                  <th>Paired</th>
                  <th>Priority</th>
                  <th>Deadline</th>
                  <th>Status</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {data.items.map((r) => (
                  <tr key={r._id} className="clickable" onClick={() => navigate(`/supplier/requests/${r.requestId}`)}>
                    <td className="nowrap">
                      <Link to={`/supplier/requests/${r.requestId}`} className="mono" onClick={(e) => e.stopPropagation()}>
                        {r.requestId}
                      </Link>{' '}
                      <NewBadge createdAt={r.createdAt} />
                    </td>
                    <td>{r.specimenType}</td>
                    <td className="truncate" title={r.disease}>
                      {r.disease}
                    </td>
                    <td className="num">{r.quantity}</td>
                    <td>{r.paired ? 'Yes' : 'No'}</td>
                    <td>
                      <PriorityBadge priority={r.priority} />
                    </td>
                    <td className="nowrap">
                      <Deadline ymd={r.deadline} />
                    </td>
                    <td>
                      <StatusBadge status={r.status} />
                    </td>
                    <td>
                      <ResponseChip type={r.myResponse} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {data.items.length > 0 && data.items.length < data.total && (
        <div className="load-more">
          <Button variant="secondary" onClick={loadMore} loading={loadingMore} loadingText="Loading…">
            Show more ({data.total - data.items.length} left)
          </Button>
        </div>
      )}
    </div>
  );
}
