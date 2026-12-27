import { useCallback, useEffect, useState } from 'react';
import { Building2, CheckCircle2, ChevronRight, ExternalLink, Inbox, RefreshCw, XCircle } from 'lucide-react';
import AppLayout from '../layouts/AppLayout';
import Button from '../components/Button';
import Alert from '../components/Alert';
import FullPageLoader from '../components/FullPageLoader';
import { CompanyDetailsList, ContactList } from '../components/CompanyProfileDetails';
import { adminService } from '../services/adminService';
import { getErrorMessage } from '../services/errors';
import { useToast } from '../hooks/useToast';
import { IS_DEMO_MODE } from '../config';
import { ORGANIZATION_TYPES, labelFor } from '../utils/constants';
import { findCountry } from '../utils/countries';

function OrganizationRow({ org, onDecision }) {
  const [mode, setMode] = useState(null); // null | 'reject'
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  const decide = async (action) => {
    setBusy(true);
    try {
      await onDecision(org, action, reason.trim());
    } finally {
      setBusy(false);
    }
  };

  return (
    <li className="card p-5 sm:p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-navy-50 text-navy-700">
            <Building2 className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h3 className="font-semibold text-slate-900">{org.name}</h3>
            <p className="text-sm text-slate-500">
              {labelFor(ORGANIZATION_TYPES, org.type)} · {[org.city, findCountry(org.country)?.name ?? org.country].filter(Boolean).join(', ')}
            </p>
            <dl className="mt-3 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
              <div className="flex gap-1.5">
                <dt className="text-slate-500">Registration:</dt>
                <dd className="font-medium text-slate-800">{org.registrationNumber || '—'}</dd>
              </div>
              <div className="flex gap-1.5">
                <dt className="text-slate-500">Submitted by:</dt>
                <dd className="truncate font-medium text-slate-800">{org.submittedBy?.email ?? '—'}</dd>
              </div>
              <div className="flex gap-1.5">
                <dt className="text-slate-500">Email verified:</dt>
                <dd className="font-medium text-slate-800">{org.submittedBy?.emailVerified ? 'Yes' : 'No'}</dd>
              </div>
              {org.website && (
                <div className="flex gap-1.5">
                  <dt className="text-slate-500">Website:</dt>
                  <dd>
                    <a href={org.website} target="_blank" rel="noopener noreferrer" className="link inline-flex items-center gap-1">
                      Visit <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  </dd>
                </div>
              )}
            </dl>
          </div>
        </div>
        {mode !== 'reject' && (
          <div className="flex shrink-0 gap-2">
            <Button size="sm" variant="secondary" icon={XCircle} onClick={() => setMode('reject')} disabled={busy}>
              Reject
            </Button>
            <Button size="sm" icon={CheckCircle2} onClick={() => decide('approve')} loading={busy}>
              Approve
            </Button>
          </div>
        )}
      </div>

      <details className="group mt-5 border-t border-slate-100 pt-4">
        <summary className="flex cursor-pointer list-none items-center gap-1.5 text-sm font-semibold text-navy-700 hover:text-cyan-700">
          <ChevronRight className="h-4 w-4 transition-transform group-open:rotate-90" aria-hidden="true" />
          Company details &amp; contacts
        </summary>
        {org.companyProfile ? (
          <div className="mt-4 grid gap-6 lg:grid-cols-5">
            <CompanyDetailsList profile={org.companyProfile} className="lg:col-span-3" />
            <ContactList contacts={org.companyProfile.contacts} className="lg:col-span-2" />
          </div>
        ) : (
          <p className="mt-3 text-sm text-slate-500">No company details on file for this organization.</p>
        )}
      </details>

      {mode === 'reject' && (
        <div className="mt-5 border-t border-slate-100 pt-5">
          <label htmlFor={`reason-${org.id}`} className="label">
            Reason for rejection (shared with the applicant)
          </label>
          <textarea
            id={`reason-${org.id}`}
            rows={3}
            maxLength={500}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className="input h-auto py-2.5"
          />
          <div className="mt-3 flex justify-end gap-2">
            <Button size="sm" variant="ghost" onClick={() => setMode(null)} disabled={busy}>
              Cancel
            </Button>
            <Button size="sm" variant="danger" onClick={() => decide('reject')} loading={busy} disabled={!reason.trim()}>
              Confirm rejection
            </Button>
          </div>
        </div>
      )}
    </li>
  );
}

/** Verification queue for platform administrators. Every action is authorized server-side. */
export default function AdminVerificationsPage() {
  const toast = useToast();
  const [organizations, setOrganizations] = useState([]);
  const [loading, setLoading] = useState(!IS_DEMO_MODE);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (IS_DEMO_MODE) return;
    setLoading(true);
    setError('');
    try {
      setOrganizations(await adminService.listOrganizations());
    } catch (err) {
      setError(getErrorMessage(err, { 403: 'You are not authorized to review organizations.' }));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleDecision = async (org, action, reason) => {
    try {
      if (action === 'approve') await adminService.approveOrganization(org.id);
      else await adminService.rejectOrganization(org.id, { reason });
      setOrganizations((list) => list.filter((o) => o.id !== org.id));
      toast.success(action === 'approve' ? 'Organization approved' : 'Organization rejected', org.name);
    } catch (err) {
      toast.error('Action failed', getErrorMessage(err, { 403: 'You are not authorized to perform this action.' }));
    }
  };

  return (
    <AppLayout>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-cyan-700">Administration</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">Organization verification queue</h1>
          <p className="mt-1 text-sm text-slate-500">Review registration details before granting marketplace access.</p>
        </div>
        <Button variant="secondary" size="sm" icon={RefreshCw} onClick={load} disabled={IS_DEMO_MODE || loading}>
          Refresh
        </Button>
      </div>

      <div className="mt-8">
        {IS_DEMO_MODE ? (
          <Alert type="warning" title="Requires the backend">
            The admin queue reads from the real API. In demo mode, use the demo controls on the verification page instead.
          </Alert>
        ) : loading ? (
          <FullPageLoader label="Loading pending organizations…" />
        ) : error ? (
          <Alert type="error">{error}</Alert>
        ) : organizations.length === 0 ? (
          <div className="card flex flex-col items-center p-12 text-center">
            <Inbox className="h-10 w-10 text-slate-300" aria-hidden="true" />
            <p className="mt-3 font-semibold text-slate-900">No organizations awaiting review</p>
            <p className="mt-1 text-sm text-slate-500">New registrations will appear here.</p>
          </div>
        ) : (
          <ul className="space-y-4">
            {organizations.map((org) => (
              <OrganizationRow key={org.id} org={org} onDecision={handleDecision} />
            ))}
          </ul>
        )}
      </div>
    </AppLayout>
  );
}
