import { Link } from 'react-router-dom';
import { ArrowRight, Loader2, RefreshCw } from 'lucide-react';
import AppLayout from '../layouts/AppLayout';
import DashboardSidebar from './DashboardSidebar';
import Alert from './Alert';
import Button from './Button';
import { IS_DEMO_MODE } from '../config';

/**
 * Shell shared by the sidebar pages: dashboard layout + sidebar + page heading. `section` is the sidebar group.
 * `actions` (optional) renders beside the heading, e.g. a primary button.
 */
export function BookmarkPage({ section = 'Bookmarks', title, description, actions, children }) {
  return (
    <AppLayout sidebar={<DashboardSidebar />}>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="text-sm font-medium text-cyan-700">{section}</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">{title}</h1>
          {description && <p className="mt-1 text-sm text-slate-500">{description}</p>}
        </div>
        {actions && <div className="shrink-0">{actions}</div>}
      </div>
      <div className="mt-8 space-y-6">{children}</div>
    </AppLayout>
  );
}

/** Clean placeholder for content that has no data or no API yet. */
export function EmptyState({ icon: Icon, title, children, action }) {
  return (
    <div className="card flex flex-col items-center px-6 py-12 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-navy-50 text-navy-700">
        <Icon className="h-6 w-6" aria-hidden="true" />
      </span>
      <h2 className="mt-4 text-sm font-semibold text-slate-900">{title}</h2>
      {children && <p className="mt-1 max-w-md text-sm leading-relaxed text-slate-500">{children}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

/** Loading / error / missing-profile states for pages that read GET /organizations/me/profile. */
export function ProfileStatus({ company, icon }) {
  if (IS_DEMO_MODE) {
    return (
      <EmptyState icon={icon} title="Not available in demo mode">
        Company details are stored on the server, which demo mode does not use.
      </EmptyState>
    );
  }

  if (company.loading) {
    return (
      <div className="card flex items-center gap-3 p-6 text-sm text-slate-500">
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        Loading company details…
      </div>
    );
  }

  if (company.error) {
    return (
      <Alert
        type="error"
        title="Company details unavailable"
        action={
          <Button size="sm" variant="secondary" icon={RefreshCw} onClick={company.refresh}>
            Try again
          </Button>
        }
      >
        {company.error}
      </Alert>
    );
  }

  if (!company.profile) {
    return (
      <EmptyState
        icon={icon}
        title="No company details on file"
        action={
          <Button as={Link} to="/dashboard" size="sm" variant="secondary" iconRight={ArrowRight}>
            Add company details
          </Button>
        }
      >
        Add your company details from the dashboard and they will appear here.
      </EmptyState>
    );
  }

  return null;
}

/** Card heading with an icon badge, matching the dashboard cards. */
export function SectionHeader({ id, icon: Icon, title }) {
  return (
    <div className="flex items-center gap-3">
      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-navy-50 text-navy-700">
        <Icon className="h-5 w-5" aria-hidden="true" />
      </span>
      <h2 id={id} className="text-sm font-semibold text-slate-900">
        {title}
      </h2>
    </div>
  );
}
