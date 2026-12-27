import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../../api/client';
import { Chip, NewBadge, PriorityBadge, StatusBadge } from '../../components/Badges';
import Button, { PageLoader } from '../../components/Button';
import { Segmented } from '../../components/MultiSelect';
import { useToast } from '../../context/ToastContext';
import { CURRENCIES, RESPONDABLE_STATUSES } from '../../utils/constants';
import { formatDateTime, formatMoney, formatYMD, timeAgo } from '../../utils/format';

const TYPES = { 'I can supply': 'can_supply', 'Send a quote': 'quote' };
const TYPE_LABEL = { can_supply: 'I can supply', quote: 'Send a quote' };

function validate(f) {
  const e = {};
  const int = (v) => Number.isInteger(Number(v));
  if (f.quantityAvailable !== '' && (!int(f.quantityAvailable) || Number(f.quantityAvailable) < 1)) e.quantityAvailable = 'Use a whole number, 1 or more.';
  if (f.leadTimeDays !== '' && (!int(f.leadTimeDays) || Number(f.leadTimeDays) < 0)) e.leadTimeDays = 'Use a whole number of days (0 or more).';
  if (f.type === 'quote') {
    if (f.pricePerUnit === '') e.pricePerUnit = 'Enter a price per unit.';
    else if (!(Number(f.pricePerUnit) > 0)) e.pricePerUnit = 'Price must be more than 0.';
    if (!CURRENCIES.includes(f.currency)) e.currency = 'Choose a currency.';
  }
  if (f.message.length > 1000) e.message = 'Keep the message under 1000 characters.';
  return e;
}

function ResponseForm({ request, existing, onSaved }) {
  const toast = useToast();
  const [f, setF] = useState(() => ({
    type: existing?.type || 'can_supply',
    quantityAvailable: existing?.quantityAvailable ?? '',
    pricePerUnit: existing?.pricePerUnit ?? '',
    currency: existing?.currency || 'USD',
    leadTimeDays: existing?.leadTimeDays ?? '',
    message: existing?.message || '',
  }));
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [serverErrors, setServerErrors] = useState({});

  const errors = validate(f);
  const err = (k) => (submitted && errors[k]) || serverErrors[k];
  const set = (k) => (e) => {
    setF((x) => ({ ...x, [k]: e.target.value }));
    setServerErrors((s) => ({ ...s, [k]: undefined }));
  };

  const submit = async (e) => {
    e.preventDefault();
    setSubmitted(true);
    if (Object.keys(errors).length) return;
    setSaving(true);
    try {
      const payload = {
        type: f.type,
        quantityAvailable: f.quantityAvailable === '' ? null : Number(f.quantityAvailable),
        leadTimeDays: f.leadTimeDays === '' ? null : Number(f.leadTimeDays),
        message: f.message,
        ...(f.type === 'quote' && { pricePerUnit: Number(f.pricePerUnit), currency: f.currency }),
      };
      const res = await api.respond(request.requestId, payload);
      toast.success(res.message);
      onSaved(res.response);
    } catch (ex) {
      setServerErrors(ex.fieldErrors);
      toast.error(ex.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="card form-card" onSubmit={submit} noValidate>
      <div className="field">
        <span className="field-label">How would you like to respond?</span>
        <Segmented name="Response type" options={Object.keys(TYPES)} value={TYPE_LABEL[f.type]} onChange={(v) => setF((x) => ({ ...x, type: TYPES[v] }))} />
      </div>
      <div className="form-grid">
        <div className={`field ${err('quantityAvailable') ? 'has-error' : ''}`}>
          <label className="field-label" htmlFor="qa">
            Quantity you can supply <span className="optional">(optional)</span>
          </label>
          <input id="qa" type="number" min={1} step={1} className={`input ${err('quantityAvailable') ? 'is-invalid' : ''}`} value={f.quantityAvailable} onChange={set('quantityAvailable')} placeholder={`Requested: ${request.quantity}`} />
          {err('quantityAvailable') && <p className="field-error">{err('quantityAvailable')}</p>}
        </div>
        <div className={`field ${err('leadTimeDays') ? 'has-error' : ''}`}>
          <label className="field-label" htmlFor="lt">
            Lead time in days <span className="optional">(optional)</span>
          </label>
          <input id="lt" type="number" min={0} step={1} className={`input ${err('leadTimeDays') ? 'is-invalid' : ''}`} value={f.leadTimeDays} onChange={set('leadTimeDays')} placeholder="e.g. 14" />
          {err('leadTimeDays') && <p className="field-error">{err('leadTimeDays')}</p>}
        </div>
        {f.type === 'quote' && (
          <>
            <div className={`field ${err('pricePerUnit') ? 'has-error' : ''}`}>
              <label className="field-label" htmlFor="ppu">
                Price per unit <span className="req">*</span>
              </label>
              <input id="ppu" type="number" min={0} step="0.01" className={`input ${err('pricePerUnit') ? 'is-invalid' : ''}`} value={f.pricePerUnit} onChange={set('pricePerUnit')} placeholder="e.g. 250" />
              {err('pricePerUnit') && <p className="field-error">{err('pricePerUnit')}</p>}
            </div>
            <div className={`field ${err('currency') ? 'has-error' : ''}`}>
              <label className="field-label" htmlFor="cur">
                Currency <span className="req">*</span>
              </label>
              <select id="cur" className="input" value={f.currency} onChange={set('currency')}>
                {CURRENCIES.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
              {err('currency') && <p className="field-error">{err('currency')}</p>}
            </div>
          </>
        )}
        <div className={`field span-2 ${err('message') ? 'has-error' : ''}`}>
          <label className="field-label" htmlFor="msg">
            Message to iBioSpecimen <span className="optional">(optional)</span>
          </label>
          <textarea id="msg" rows={3} maxLength={1000} className={`input ${err('message') ? 'is-invalid' : ''}`} value={f.message} onChange={set('message')} placeholder="Anything we should know — sample age, storage, consent type…" />
          {err('message') && <p className="field-error">{err('message')}</p>}
        </div>
      </div>
      <div className="form-actions">
        <Button type="submit" loading={saving} loadingText="Sending…">
          {existing ? 'Update my response' : f.type === 'quote' ? 'Send Quote' : 'Send “I can supply”'}
        </Button>
      </div>
    </form>
  );
}

export default function SupplierRequestDetailPage() {
  const { id } = useParams();
  const [request, setRequest] = useState(null);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    setRequest(null);
    setError('');
    api
      .getRequest(id)
      .then((r) => setRequest(r.request))
      .catch((err) => setError(err.message));
  }, [id]);

  if (error) {
    return (
      <div className="page page-narrow">
        <div className="alert alert-error" role="alert">
          <strong>{error}</strong>
        </div>
        <Link to="/supplier">← Back to all requests</Link>
      </div>
    );
  }
  if (!request) return <PageLoader label="Loading request…" />;

  const mine = request.myResponse;
  const canRespond = RESPONDABLE_STATUSES.includes(request.status);

  return (
    <div className="page page-narrow">
      <Link to="/supplier" className="back-link">
        ← Back to all requests
      </Link>

      <div className="page-header">
        <div>
          <p className="mono muted">{request.requestId}</p>
          <h1>
            {request.specimenType} · {request.disease}
          </h1>
          <div className="badges">
            <NewBadge createdAt={request.createdAt} />
            <StatusBadge status={request.status} />
            <PriorityBadge priority={request.priority} />
            <span className="muted small">Posted {timeAgo(request.createdAt)}</span>
          </div>
        </div>
      </div>

      <div className="card">
        <dl className="details">
          <div>
            <dt>Specimen type</dt>
            <dd>{request.specimenType}</dd>
          </div>
          <div>
            <dt>Disease</dt>
            <dd>{request.disease}</dd>
          </div>
          <div>
            <dt>Quantity needed</dt>
            <dd>{request.quantity}</dd>
          </div>
          <div>
            <dt>Paired samples</dt>
            <dd>{request.paired ? 'Yes' : 'No'}</dd>
          </div>
          <div>
            <dt>Deadline</dt>
            <dd>{formatYMD(request.deadline)}</dd>
          </div>
          <div>
            <dt>Priority</dt>
            <dd>{request.priority}</dd>
          </div>
          <div className="span-all">
            <dt>Clinical data required</dt>
            <dd>
              {request.clinicalData?.length ? (
                <span className="chips">
                  {request.clinicalData.map((c) => (
                    <Chip key={c}>{c}</Chip>
                  ))}
                </span>
              ) : (
                'None specified'
              )}
            </dd>
          </div>
          {request.notes && (
            <div className="span-all">
              <dt>Notes</dt>
              <dd className="pre-wrap">{request.notes}</dd>
            </div>
          )}
        </dl>
      </div>

      <section className="section">
        <div className="section-head">
          <h2>Your response</h2>
        </div>

        {mine && !editing && (
          <div className="card response-summary">
            <div>
              <span className={`badge ${mine.type === 'quote' ? 'badge-quote' : 'badge-supply'}`}>{mine.type === 'quote' ? 'Quote sent' : 'You can supply'}</span>
              <span className="muted small"> · {formatDateTime(mine.updatedAt)}</span>
            </div>
            <dl className="details">
              <div>
                <dt>Quantity available</dt>
                <dd>{mine.quantityAvailable ?? '—'}</dd>
              </div>
              <div>
                <dt>Lead time</dt>
                <dd>{mine.leadTimeDays != null ? `${mine.leadTimeDays} days` : '—'}</dd>
              </div>
              {mine.type === 'quote' && (
                <div>
                  <dt>Price per unit</dt>
                  <dd>{formatMoney(mine.pricePerUnit, mine.currency)}</dd>
                </div>
              )}
              {mine.message && (
                <div className="span-all">
                  <dt>Message</dt>
                  <dd className="pre-wrap">{mine.message}</dd>
                </div>
              )}
            </dl>
            {canRespond && (
              <Button variant="secondary" size="sm" onClick={() => setEditing(true)}>
                ✎ Change my response
              </Button>
            )}
          </div>
        )}

        {!canRespond && !mine && (
          <div className="alert alert-info">
            <strong>This request is “{request.status}” and is no longer taking responses.</strong>
          </div>
        )}

        {canRespond && (!mine || editing) && (
          <ResponseForm
            request={request}
            existing={mine}
            onSaved={(resp) => {
              setRequest((r) => ({ ...r, myResponse: resp }));
              setEditing(false);
            }}
          />
        )}
      </section>
    </div>
  );
}
