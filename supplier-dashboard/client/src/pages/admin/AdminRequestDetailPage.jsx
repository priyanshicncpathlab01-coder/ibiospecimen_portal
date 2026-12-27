import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../../api/client';
import { PriorityBadge, StatusBadge } from '../../components/Badges';
import Button, { PageLoader, Spinner } from '../../components/Button';
import RequestForm from '../../components/RequestForm';
import { useToast } from '../../context/ToastContext';
import { FIELD_LABELS } from '../../utils/constants';
import { formatDateTime, formatMoney, formatYMD } from '../../utils/format';
import { fromRequest, toPayload } from '../../utils/validation';
import { StatusSelect } from './ManageRequestsPage';

function showValue(field, v) {
  if (v === null || v === undefined || v === '') return '—';
  if (field === 'paired') return v ? 'Yes' : 'No';
  if (field === 'deadline') return formatYMD(v);
  if (Array.isArray(v)) return v.length ? v.join(', ') : '—';
  return String(v);
}

function AuditLogList({ entries }) {
  if (!entries.length) return <p className="muted">No changes recorded yet.</p>;
  return (
    <ol className="timeline">
      {entries.map((e) => (
        <li key={e._id}>
          <div className="timeline-head">
            <strong>{e.userName}</strong>{' '}
            {e.action === 'created' ? 'created this request' : e.action === 'status_changed' ? 'changed the status' : 'edited the request'}
            <span className="muted small"> · {formatDateTime(e.createdAt)}</span>
          </div>
          {e.changes?.length > 0 && (
            <ul className="changes">
              {e.changes.map((c) => (
                <li key={c.field}>
                  <span className="muted">{FIELD_LABELS[c.field] || c.field}:</span> <del>{showValue(c.field, c.from)}</del> →{' '}
                  <ins>{showValue(c.field, c.to)}</ins>
                </li>
              ))}
            </ul>
          )}
        </li>
      ))}
    </ol>
  );
}

function ResponsesTable({ responses }) {
  if (!responses.length) return <p className="muted">No supplier has responded yet.</p>;
  return (
    <div className="table-wrap">
      <table className="table">
        <thead>
          <tr>
            <th>Supplier</th>
            <th>Response</th>
            <th className="num">Qty available</th>
            <th className="num">Price / unit</th>
            <th className="num">Lead time</th>
            <th>Message</th>
            <th>Sent</th>
          </tr>
        </thead>
        <tbody>
          {responses.map((r) => (
            <tr key={r._id}>
              <td>
                <strong>{r.supplier?.company || r.supplier?.name}</strong>
                <div className="small muted">
                  {r.supplier?.name} · <a href={`mailto:${r.supplier?.email}`}>{r.supplier?.email}</a>
                </div>
              </td>
              <td>
                <span className={`badge ${r.type === 'quote' ? 'badge-quote' : 'badge-supply'}`}>{r.type === 'quote' ? 'Quote' : 'Can supply'}</span>
              </td>
              <td className="num">{r.quantityAvailable ?? '—'}</td>
              <td className="num">{r.type === 'quote' ? formatMoney(r.pricePerUnit, r.currency) : '—'}</td>
              <td className="num">{r.leadTimeDays != null ? `${r.leadTimeDays} days` : '—'}</td>
              <td className="pre-wrap">{r.message || <span className="muted">—</span>}</td>
              <td className="nowrap small">{formatDateTime(r.updatedAt)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function AdminRequestDetailPage() {
  const { id } = useParams();
  const toast = useToast();
  const [request, setRequest] = useState(null);
  const [responses, setResponses] = useState(null);
  const [audit, setAudit] = useState(null);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(false);
  const [serverErrors, setServerErrors] = useState({});

  const loadSide = useCallback(() => {
    api.getResponses(id).then((r) => setResponses(r.responses)).catch(() => setResponses([]));
    api.getAudit(id).then((r) => setAudit(r.entries)).catch(() => setAudit([]));
  }, [id]);

  useEffect(() => {
    setRequest(null);
    setError('');
    api
      .getRequest(id)
      .then((r) => setRequest(r.request))
      .catch((err) => setError(err.message));
    loadSide();
  }, [id, loadSide]);

  const save = async (row) => {
    try {
      setServerErrors({});
      const res = await api.updateRequest(id, toPayload(row));
      toast.success(res.message);
      setRequest((r) => ({ ...r, ...res.request }));
      setEditing(false);
      loadSide();
      return true;
    } catch (err) {
      setServerErrors(err.fieldErrors);
      toast.error(err.message);
      return false;
    }
  };

  if (error) {
    return (
      <div className="page page-narrow">
        <div className="alert alert-error" role="alert">
          <strong>{error}</strong>
        </div>
        <Link to="/admin/requests">← Back to Manage Requests</Link>
      </div>
    );
  }
  if (!request) return <PageLoader label="Loading request…" />;

  return (
    <div className="page">
      <Link to="/admin/requests" className="back-link">
        ← Back to Manage Requests
      </Link>

      <div className="page-header">
        <div>
          <h1>
            <span className="mono">{request.requestId}</span> · {request.specimenType}
          </h1>
          <p className="muted">
            {request.disease} · created {formatDateTime(request.createdAt)}
            {request.createdBy?.name && ` by ${request.createdBy.name}`}
          </p>
        </div>
        <div className="page-header-actions">
          <label className="inline-label">Status</label>
          <StatusSelect
            request={request}
            onChanged={(r) => {
              setRequest((x) => ({ ...x, ...r }));
              loadSide();
            }}
          />
        </div>
      </div>

      <section className="section">
        <div className="section-head">
          <h2>Details</h2>
          {!editing && (
            <Button variant="secondary" size="sm" onClick={() => setEditing(true)}>
              ✎ Edit request
            </Button>
          )}
        </div>
        {editing ? (
          <RequestForm
            initial={fromRequest(request)}
            isCreate={false}
            submitLabel="Save changes"
            onSubmit={save}
            serverErrors={serverErrors}
            onCancel={() => {
              setEditing(false);
              setServerErrors({});
            }}
          />
        ) : (
          <div className="card">
            <dl className="details">
              <div>
                <dt>Status</dt>
                <dd>
                  <StatusBadge status={request.status} />
                </dd>
              </div>
              <div>
                <dt>Priority</dt>
                <dd>
                  <PriorityBadge priority={request.priority} />
                </dd>
              </div>
              <div>
                <dt>Quantity</dt>
                <dd>{request.quantity}</dd>
              </div>
              <div>
                <dt>Paired</dt>
                <dd>{request.paired ? 'Yes' : 'No'}</dd>
              </div>
              <div>
                <dt>Deadline</dt>
                <dd>{formatYMD(request.deadline)}</dd>
              </div>
              <div>
                <dt>Last updated</dt>
                <dd>{formatDateTime(request.updatedAt)}</dd>
              </div>
              <div className="span-all">
                <dt>Clinical data</dt>
                <dd>{request.clinicalData?.length ? request.clinicalData.join(', ') : '—'}</dd>
              </div>
              <div className="span-all">
                <dt>Notes</dt>
                <dd className="pre-wrap">{request.notes || '—'}</dd>
              </div>
            </dl>
          </div>
        )}
      </section>

      <section className="section">
        <div className="section-head">
          <h2>Supplier responses {responses && <span className="count">{responses.length}</span>}</h2>
        </div>
        <div className="card">{responses ? <ResponsesTable responses={responses} /> : <Spinner label="Loading responses…" />}</div>
      </section>

      <section className="section">
        <div className="section-head">
          <h2>Change history</h2>
        </div>
        <div className="card">{audit ? <AuditLogList entries={audit} /> : <Spinner label="Loading history…" />}</div>
      </section>
    </div>
  );
}
