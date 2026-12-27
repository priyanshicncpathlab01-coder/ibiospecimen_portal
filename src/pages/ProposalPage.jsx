import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { CheckCircle2, FilePlus2, FileText, Loader2, RefreshCw } from 'lucide-react';
import AppLayout from '../layouts/AppLayout';
import Alert from '../components/Alert';
import Button from '../components/Button';
import Select from '../components/Select';
import { EmptyState } from '../components/BookmarkPage';
import ProposalForm from '../components/proposals/ProposalForm';
import ProposalPreview from '../components/proposals/ProposalPreview';
import { useCompanyRequests } from '../hooks/useCompanyRequests';
import { proposalService } from '../services/proposalService';
import { getErrorMessage } from '../services/errors';
import { IS_DEMO_MODE } from '../config';
import { formatMoney } from '../utils/proposals';

const DISCARD_PROMPT = 'Discard your unsaved changes to this proposal?';
export const proposalNumber = (id) => `PRO-${String(id).padStart(4, '0')}`;
const str = (v) => (v == null ? '' : String(v));

/** Read-only view of a proposal as the server stored it. */
function responseToView(p) {
  return {
    proposalType: p.proposalType,
    taxCategoryName: p.taxCategoryName,
    requestLabel: p.requestNumber ?? '',
    currency: p.currency,
    lineItems: p.lineItems.map((l) => ({ ...l, quantity: str(l.quantity), basePrice: str(l.basePrice) })),
    netSubtotal: p.netSubtotal,
    shipping: p.shippingCost,
    freeShipping: p.freeShipping,
    tax: p.taxAmount,
    discountPercent: Number(p.discountPercent),
    total: p.totalAmount,
    feePercent: Number(p.transactionFeePercent),
    fee: p.transactionFeeAmount,
    payout: p.supplierPayout,
    message: p.message,
    shippingAddress: p.shippingAddress,
    billingAddress: p.billingAddress,
    shipsToClient: p.shipsToClient == null ? '' : p.shipsToClient ? 'YES' : 'NO',
    turnaroundMin: str(p.turnaroundMin),
    turnaroundMax: str(p.turnaroundMax),
    turnaroundUnit: p.turnaroundUnit,
    noExpiration: p.noExpiration,
    expirationDate: p.expirationDate,
    questionnaire: p.questionnaire,
    attachments: p.attachments,
  };
}

const summaryLabel = (s) =>
  [
    proposalNumber(s.id),
    s.firstLineItemTitle || 'Untitled',
    formatMoney(s.totalAmount, s.currency),
    new Date(s.updatedAt).toLocaleDateString(),
  ].join(' · ');

/**
 * Proposal tab. /proposal opens a new, empty, editable proposal straight away (nothing to click first);
 * /proposal/:id reopens a saved draft for editing, or shows a submitted proposal read-only. Saving a new draft
 * moves the address to /proposal/:id so a browser refresh keeps the work.
 */
export default function ProposalPage() {
  const { id } = useParams();
  const routeId = id ? Number(id) : null;
  const navigate = useNavigate();
  const { requests, loading: requestsLoading } = useCompanyRequests();
  const [options, setOptions] = useState({ data: null, loading: !IS_DEMO_MODE, error: '' });
  const [summaries, setSummaries] = useState([]);
  const [current, setCurrent] = useState({ proposal: null, loading: Boolean(routeId), error: '' });
  // Bumped to give the form a fresh start (new proposal, or another draft opened)
  const [formKey, setFormKey] = useState(0);
  const dirty = useRef(false);
  const setDirty = useCallback((value) => {
    dirty.current = value;
  }, []);

  const loadOptions = useCallback(async () => {
    if (IS_DEMO_MODE) return;
    setOptions((o) => ({ ...o, loading: true, error: '' }));
    try {
      setOptions({ data: await proposalService.getOptions(), loading: false, error: '' });
    } catch (err) {
      setOptions({ data: null, loading: false, error: getErrorMessage(err, {}, 'Could not load the proposal options.') });
    }
  }, []);

  const loadSummaries = useCallback(async () => {
    if (IS_DEMO_MODE) return;
    try {
      setSummaries(await proposalService.list());
    } catch {
      // The list only offers saved proposals to reopen; the form works without it
    }
  }, []);

  useEffect(() => {
    loadOptions();
    loadSummaries();
  }, [loadOptions, loadSummaries]);

  // Load the proposal named in the address, unless it is the one already on screen (e.g. just saved)
  useEffect(() => {
    if (IS_DEMO_MODE || !routeId || current.proposal?.id === routeId) return undefined;
    let cancelled = false;
    setCurrent({ proposal: null, loading: true, error: '' });
    proposalService
      .get(routeId)
      .then((proposal) => !cancelled && setCurrent({ proposal, loading: false, error: '' }))
      .catch((err) => !cancelled && setCurrent({
        proposal: null,
        loading: false,
        error: getErrorMessage(err, { 404: 'This proposal doesn’t exist or belongs to another company.' }, 'Could not load the proposal.'),
      }));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routeId]);

  // Warn before closing or reloading the tab with unsaved changes
  useEffect(() => {
    const beforeUnload = (event) => {
      if (dirty.current) event.preventDefault();
    };
    window.addEventListener('beforeunload', beforeUnload);
    return () => window.removeEventListener('beforeunload', beforeUnload);
  }, []);

  const confirmLeave = () => !dirty.current || window.confirm(DISCARD_PROMPT);

  const startNew = () => {
    if (!confirmLeave()) return;
    dirty.current = false;
    setCurrent({ proposal: null, loading: false, error: '' });
    setFormKey((k) => k + 1);
    navigate('/proposal');
  };

  const openSaved = (value) => {
    if (!value || Number(value) === routeId || !confirmLeave()) return;
    dirty.current = false;
    setCurrent({ proposal: null, loading: true, error: '' });
    setFormKey((k) => k + 1);
    navigate(`/proposal/${value}`);
  };

  const handleSaved = (proposal) => {
    dirty.current = false;
    // The form stays mounted (same key): only the address and the saved copy change
    setCurrent({ proposal, loading: false, error: '' });
    if (routeId !== proposal.id) navigate(`/proposal/${proposal.id}`, { replace: true });
    loadSummaries();
  };

  const handleCancel = () => {
    dirty.current = false;
    if (window.history.state?.idx > 0) navigate(-1);
    else navigate('/dashboard');
  };

  const proposal = current.proposal;
  const submitted = proposal?.status === 'SUBMITTED';
  const waitingForSaved = routeId && (current.loading || (!proposal && !current.error));
  const drafts = summaries.filter((s) => s.status === 'DRAFT');
  const submittedList = summaries.filter((s) => s.status === 'SUBMITTED');

  let body;
  if (IS_DEMO_MODE) {
    body = (
      <EmptyState icon={FileText} title="Not available in demo mode">
        Proposals are stored on the server, which demo mode does not use.
      </EmptyState>
    );
  } else if (current.error) {
    body = (
      <Alert type="error" title="Proposal unavailable" action={<Button size="sm" variant="secondary" icon={FilePlus2} onClick={startNew}>Start a new proposal</Button>}>
        {current.error}
      </Alert>
    );
  } else if (waitingForSaved || (routeId && options.loading)) {
    body = (
      <div className="card flex items-center gap-3 p-6 text-sm text-slate-500">
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        Loading proposal…
      </div>
    );
  } else if (submitted) {
    body = (
      <>
        <Alert type="success" title={`${proposalNumber(proposal.id)} was submitted`}>
          Submitted on {new Date(proposal.submittedAt).toLocaleString()}. It now awaits review and can no longer be edited.
        </Alert>
        <ProposalPreview view={responseToView(proposal)} />
      </>
    );
  } else {
    body = (
      <ProposalForm
        key={formKey}
        saved={proposal}
        options={options.data}
        optionsLoading={options.loading}
        requests={requests}
        requestsLoading={requestsLoading}
        onSaved={handleSaved}
        onCancel={handleCancel}
        onDirtyChange={setDirty}
      />
    );
  }

  return (
    <AppLayout>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="text-sm font-medium text-cyan-700">
            Proposal{proposal ? ` · ${proposalNumber(proposal.id)} · ${submitted ? 'Submitted' : 'Draft'}` : ''}
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            {submitted ? 'Proposal' : 'Create Proposal'}
          </h1>
        </div>
        {!IS_DEMO_MODE && (
          <div className="flex flex-wrap items-end gap-3">
            {summaries.length > 0 && (
              <Select
                label="Open a saved proposal"
                value=""
                onChange={(e) => openSaved(e.target.value)}
                className="w-72 max-w-full"
              >
                <option value="">Choose…</option>
                {drafts.length > 0 && (
                  <optgroup label="Drafts">
                    {drafts.map((s) => (
                      <option key={s.id} value={s.id}>{summaryLabel(s)}</option>
                    ))}
                  </optgroup>
                )}
                {submittedList.length > 0 && (
                  <optgroup label="Submitted">
                    {submittedList.map((s) => (
                      <option key={s.id} value={s.id}>{summaryLabel(s)}</option>
                    ))}
                  </optgroup>
                )}
              </Select>
            )}
            {(routeId || proposal) && (
              <Button variant="secondary" icon={FilePlus2} onClick={startNew}>
                New proposal
              </Button>
            )}
          </div>
        )}
      </div>
      <div className="mt-8 space-y-6">
        {options.error && (
          <Alert
            type="warning"
            title="Some choices couldn’t be loaded"
            action={<Button size="sm" variant="secondary" icon={RefreshCw} onClick={loadOptions}>Try again</Button>}
          >
            {options.error} You can keep filling in the proposal.
          </Alert>
        )}
        {body}
        {submitted && (
          <div className="flex justify-end">
            <Button icon={CheckCircle2} variant="secondary" onClick={startNew}>
              Create another proposal
            </Button>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
