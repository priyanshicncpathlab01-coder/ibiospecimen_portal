import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Building2,
  ClipboardList,
  Contact,
  Factory,
  FlaskConical,
  Loader2,
  MessagesSquare,
  Pencil,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import AppLayout from '../layouts/AppLayout';
import DashboardSidebar from '../components/DashboardSidebar';
import RestrictedAction from '../components/RestrictedAction';
import Button from '../components/Button';
import Alert from '../components/Alert';
import CompanyProfileForm from '../components/CompanyProfileForm';
import { CompanyDetailsList, ContactList } from '../components/CompanyProfileDetails';
import { useAuth } from '../hooks/useAuth';
import { useVerificationStatus } from '../hooks/useVerificationStatus';
import { useCompanyProfile } from '../hooks/useCompanyProfile';
import { buildVerificationSteps } from '../components/VerificationTimeline';
import { IS_DEMO_MODE } from '../config';
import { ACCOUNT_PURPOSES, ORGANIZATION_STATUS_LABELS, ORGANIZATION_TYPES, labelFor } from '../utils/constants';
import { cn } from '../utils/cn';

const MARKETPLACE_ACTIONS = [
  { icon: Search, title: 'Search specimen catalog', description: 'Discover biospecimens from verified providers worldwide.' },
  { icon: ClipboardList, title: 'Submit specimen requests', description: 'Send structured feasibility and sample requests.' },
  { icon: FlaskConical, title: 'List specimens or services', description: 'Publish collections or laboratory capabilities.' },
  { icon: MessagesSquare, title: 'Message research partners', description: 'Collaborate securely with partner organizations.' },
];

function VerificationSummary({ status, loading }) {
  const steps = buildVerificationSteps(status);
  const completed = steps.filter((s) => s.state === 'complete').length;
  const approved = Boolean(status?.accessApproved);
  const rejected = status?.organizationStatus === 'REJECTED';

  return (
    <section className="card p-6" aria-labelledby="verification-heading">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <span
            className={cn(
              'flex h-10 w-10 items-center justify-center rounded-xl',
              approved ? 'bg-emerald-50 text-emerald-600' : rejected ? 'bg-red-50 text-red-600' : 'bg-cyan-50 text-cyan-700',
            )}
          >
            {approved ? <ShieldCheck className="h-5 w-5" aria-hidden="true" /> : <ShieldAlert className="h-5 w-5" aria-hidden="true" />}
          </span>
          <div>
            <h2 id="verification-heading" className="text-sm font-semibold text-slate-900">
              Verification status
            </h2>
            <p className="text-xs text-slate-500">
              {loading ? 'Loading…' : `${completed} of ${steps.length} checks complete`}
            </p>
          </div>
        </div>
        <Link to="/verification-pending" className="link text-sm">
          Details
        </Link>
      </div>

      <div className="mt-5 h-2 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-valuemin={0} aria-valuemax={steps.length} aria-valuenow={completed} aria-label="Verification progress">
        <div
          className="h-full rounded-full bg-gradient-to-r from-navy-700 to-cyan-500 transition-all duration-500"
          style={{ width: `${(completed / steps.length) * 100}%` }}
        />
      </div>

      <dl className="mt-5 grid grid-cols-2 gap-4 text-sm">
        <div>
          <dt className="text-xs text-slate-500">Email</dt>
          <dd className="mt-0.5 font-medium text-slate-900">{status?.emailVerified ? 'Verified' : 'Pending'}</dd>
        </div>
        <div>
          <dt className="text-xs text-slate-500">Organization</dt>
          <dd className="mt-0.5 font-medium text-slate-900">
            {ORGANIZATION_STATUS_LABELS[status?.organizationStatus] ?? '—'}
          </dd>
        </div>
      </dl>
    </section>
  );
}

function CardHeader({ id, icon: Icon, title, action }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-navy-50 text-navy-700">
          <Icon className="h-5 w-5" aria-hidden="true" />
        </span>
        <h2 id={id} className="text-sm font-semibold text-slate-900">
          {title}
        </h2>
      </div>
      {action}
    </div>
  );
}

function CompanyProfileSection({ profile, loading, error, editing, onEdit, onCancel, onSaved, onRetry, editorRef }) {
  if (loading) {
    return (
      <div className="card flex items-center gap-3 p-6 text-sm text-slate-500">
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        Loading company details…
      </div>
    );
  }

  if (error) {
    return (
      <Alert
        type="error"
        title="Company details unavailable"
        action={
          <Button size="sm" variant="secondary" icon={RefreshCw} onClick={onRetry}>
            Try again
          </Button>
        }
      >
        {error}
      </Alert>
    );
  }

  if (editing) {
    return (
      <section ref={editorRef} className="card scroll-mt-6 p-5 sm:p-8" aria-labelledby="company-edit-heading">
        <div className="mb-6">
          <h2 id="company-edit-heading" tabIndex={-1} className="text-lg font-semibold text-slate-900 focus:outline-none">
            {profile ? 'Edit company details & contacts' : 'Complete your company details'}
          </h2>
          <p className="mt-1 text-sm text-slate-500">Changes are saved to your organization profile.</p>
        </div>
        <CompanyProfileForm profile={profile} onSaved={onSaved} onCancel={onCancel} />
      </section>
    );
  }

  // No profile: the banner at the top of the page offers to fill it in.
  if (!profile) return null;

  return (
    <div className="grid gap-6 lg:grid-cols-5">
      <section className="card p-6 lg:col-span-3" aria-labelledby="company-heading">
        <CardHeader
          id="company-heading"
          icon={Factory}
          title="Company details"
          action={
            <Button size="sm" variant="secondary" icon={Pencil} onClick={onEdit}>
              Edit
            </Button>
          }
        />
        <CompanyDetailsList profile={profile} className="mt-5" />
      </section>

      <section className="card p-6 lg:col-span-2" aria-labelledby="contacts-heading">
        <CardHeader id="contacts-heading" icon={Contact} title="Contact information" />
        <ContactList contacts={profile.contacts} className="mt-5" />
      </section>
    </div>
  );
}

export default function DashboardPage() {
  const { user } = useAuth();
  const { status, loading, error } = useVerificationStatus();
  const company = useCompanyProfile();
  const [editingProfile, setEditingProfile] = useState(false);
  const editorRef = useRef(null);
  // Server-reported status wins; fall back to the /auth/me snapshot while loading.
  const effectiveStatus = status ?? user;
  const locked = !effectiveStatus?.accessApproved;
  const profileMissing = !IS_DEMO_MODE && !company.loading && !company.error && !company.profile;

  // Bring the editor into view when it opens (the banner button sits at the top of the page).
  useEffect(() => {
    if (!editingProfile) return;
    editorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    editorRef.current?.querySelector('h2')?.focus({ preventScroll: true });
  }, [editingProfile]);

  const handleProfileSaved = async () => {
    setEditingProfile(false);
    await company.refresh();
  };

  return (
    <AppLayout sidebar={<DashboardSidebar />}>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-cyan-700">Workspace</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">Welcome, {user?.firstName}</h1>
          <p className="mt-1 text-sm text-slate-500">
            {user?.organization?.name}
            {user?.organization?.type && ` · ${labelFor(ORGANIZATION_TYPES, user.organization.type)}`}
          </p>
        </div>
      </div>

      {error && (
        <Alert type="error" className="mt-6">
          {error}
        </Alert>
      )}

      {profileMissing && !editingProfile && (
        <Alert
          type="warning"
          className="mt-6"
          title="Please complete your company details"
          action={
            <Button size="sm" variant="secondary" iconRight={ArrowRight} onClick={() => setEditingProfile(true)}>
              Add company details
            </Button>
          }
        >
          We don’t have your company details and contacts on file yet. They help partners and our compliance team know
          who they are working with.
        </Alert>
      )}

      {locked && !loading && (
        <Alert
          type="warning"
          className="mt-6"
          title="Marketplace access is restricted"
          action={
            <Button as={Link} to="/verification-pending" size="sm" variant="secondary" iconRight={ArrowRight}>
              Complete verification
            </Button>
          }
        >
          Sensitive actions such as requesting or listing specimens stay locked until your email and organization have been
          verified and access is approved.
        </Alert>
      )}

      <div className="mt-8 grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-1">
          <VerificationSummary status={effectiveStatus} loading={loading && !effectiveStatus} />

          <section className="card p-6" aria-labelledby="org-heading">
            <CardHeader id="org-heading" icon={Building2} title="Your account" />
            <dl className="mt-5 space-y-3 text-sm">
              <div>
                <dt className="text-xs text-slate-500">Email</dt>
                <dd className="mt-0.5 break-all font-medium text-slate-900">{user?.email}</dd>
              </div>
              {user?.purposes?.length > 0 && (
                <div>
                  <dt className="text-xs text-slate-500">Intended use</dt>
                  <dd className="mt-1.5 flex flex-wrap gap-1.5">
                    {user.purposes.map((p) => (
                      <span key={p} className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
                        {labelFor(ACCOUNT_PURPOSES, p)}
                      </span>
                    ))}
                  </dd>
                </div>
              )}
            </dl>
          </section>
        </div>

        <section className="lg:col-span-2" aria-labelledby="marketplace-heading">
          <div className="flex items-baseline justify-between">
            <h2 id="marketplace-heading" className="text-base font-semibold text-slate-900">
              Marketplace
            </h2>
            <span className="text-xs text-slate-400">Preview — features coming soon</span>
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {MARKETPLACE_ACTIONS.map((action) => (
              <RestrictedAction
                key={action.title}
                {...action}
                locked={locked}
                lockedReason="Available once your organization is verified and access is approved."
              />
            ))}
          </div>
          <p className="mt-4 text-xs leading-relaxed text-slate-400">
            These indicators reflect your current status only. Access to every marketplace action is enforced by the server.
          </p>
        </section>
      </div>

      {!IS_DEMO_MODE && (
        <div className="mt-8">
          <CompanyProfileSection
            profile={company.profile}
            loading={company.loading}
            error={company.error}
            editing={editingProfile}
            onEdit={() => setEditingProfile(true)}
            onCancel={() => setEditingProfile(false)}
            onSaved={handleProfileSaved}
            onRetry={company.refresh}
            editorRef={editorRef}
          />
        </div>
      )}
    </AppLayout>
  );
}
