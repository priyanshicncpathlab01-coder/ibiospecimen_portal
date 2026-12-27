import { useId, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  Bell,
  Bookmark,
  Building2,
  ChevronDown,
  ClipboardCheck,
  ClipboardList,
  CreditCard,
  Landmark,
  LifeBuoy,
  ListChecks,
  MapPin,
  MessageCircleQuestion,
  PackageCheck,
  Scale,
  Star,
  Users,
} from 'lucide-react';
import { cn } from '../utils/cn';

const PORTAL_NAME = 'iBioSpecimen Supplier Portal';

/** Collapsible sidebar sections. `base` is the route prefix that marks the group as current. */
const GROUPS = [
  {
    label: 'Profile',
    icon: Bookmark,
    base: '/dashboard/bookmarks',
    items: [
      { label: 'Location', icon: MapPin, to: '/dashboard/bookmarks/location' },
      { label: 'Company Information', icon: Building2, to: '/dashboard/bookmarks/company-information' },
      { label: 'Notification', icon: Bell, to: '/dashboard/bookmarks/notification' },
      { label: 'Support', icon: MessageCircleQuestion, to: '/dashboard/bookmarks/support' },
      { label: 'All Company Requests', icon: ListChecks, to: '/dashboard/bookmarks/requests' },
    ],
  },
  {
    label: 'Request',
    icon: ClipboardList,
    base: '/dashboard/request',
    items: [
      { label: 'All Company Requests', icon: ListChecks, to: '/dashboard/request/all' },
      { label: 'Collection Requirements', icon: ClipboardCheck, to: '/dashboard/request/collection-requirements' },
      { label: 'Followed Requests', icon: Star, to: '/dashboard/request/followed' },
      { label: 'Order Confirmation', icon: PackageCheck, to: '/dashboard/request/order-confirmation' },
    ],
  },
  {
    label: 'Billing',
    icon: CreditCard,
    base: '/dashboard/billing',
    items: [
      { label: 'Banking', icon: Landmark, to: '/dashboard/billing/banking' },
      { label: 'Manage Users', icon: Users, to: '/dashboard/billing/manage-users' },
      { label: 'Legal Entities', icon: Scale, to: '/dashboard/billing/legal-entities' },
    ],
  },
];

// These sections have no route yet. Add a `to` and render a NavLink once a page exists;
// until then they are shown as disabled "Soon" entries rather than links that go nowhere.
const SIDEBAR_ITEMS = [{ label: 'Help', icon: LifeBuoy }];

const subItemClass = ({ isActive }) =>
  cn(
    'flex items-center gap-2.5 rounded-lg px-3 py-1.5 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500',
    isActive ? 'bg-navy-50 font-semibold text-navy-800' : 'font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900',
  );

function Submenu({ id, items, className }) {
  return (
    <ul id={id} className={cn('space-y-0.5', className)}>
      {items.map(({ label, icon: Icon, to }) => (
        <li key={to}>
          <NavLink to={to} className={subItemClass}>
            {({ isActive }) => (
              <>
                <Icon className={cn('h-3.5 w-3.5 shrink-0', isActive ? 'text-navy-700' : 'text-slate-400')} aria-hidden="true" />
                <span>{label}</span>
              </>
            )}
          </NavLink>
        </li>
      ))}
    </ul>
  );
}

function GroupToggle({ group, open, current, controls, onToggle }) {
  const Icon = group.icon;
  return (
    <button
      type="button"
      aria-expanded={open}
      aria-controls={controls}
      onClick={onToggle}
      className={cn(
        'flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500',
        current ? 'text-navy-800' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
      )}
    >
      <Icon className={cn('h-4 w-4 shrink-0', current ? 'text-navy-700' : 'text-slate-400')} aria-hidden="true" />
      <span className="whitespace-nowrap">{group.label}</span>
      <ChevronDown
        className={cn('ml-auto h-4 w-4 shrink-0 text-slate-400 transition-transform', open && 'rotate-180')}
        aria-hidden="true"
      />
    </button>
  );
}

/** Left sidebar for the dashboard: portal name followed by its navigation sections. */
export default function DashboardSidebar() {
  const { pathname } = useLocation();
  const isCurrent = (group) => pathname.startsWith(`${group.base}/`);
  // A group starts open when one of its pages is showing, so the current item is visible; it can still be collapsed.
  const [open, setOpen] = useState(() => Object.fromEntries(GROUPS.map((g) => [g.label, isCurrent(g)])));
  const toggle = (label) => setOpen((prev) => ({ ...prev, [label]: !prev[label] }));
  const idPrefix = useId();
  const openGroups = GROUPS.filter((g) => open[g.label]);

  return (
    <aside aria-label="Portal navigation" className="lg:sticky lg:top-24 lg:w-60 lg:shrink-0 lg:self-start">
      <div className="card p-4 lg:p-5">
        <p className="px-1 text-sm font-bold leading-snug tracking-tight text-navy-900 lg:text-base">{PORTAL_NAME}</p>

        <nav aria-label="Portal sections" className="mt-3 border-t border-slate-100 pt-3 lg:mt-4 lg:pt-4">
          <ul className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-1 lg:flex-col lg:overflow-visible lg:pb-0">
            {GROUPS.map((group) => {
              const submenuId = `${idPrefix}-${group.label}`;
              return (
                <li key={group.label} className="shrink-0">
                  <GroupToggle
                    group={group}
                    open={open[group.label]}
                    current={isCurrent(group)}
                    controls={submenuId}
                    onToggle={() => toggle(group.label)}
                  />
                  {/* Desktop: submenu nested directly under its section. */}
                  {open[group.label] && (
                    <Submenu
                      id={submenuId}
                      items={group.items}
                      className="ml-5 mt-1 hidden border-l border-slate-200 pl-2 lg:block"
                    />
                  )}
                </li>
              );
            })}
            {SIDEBAR_ITEMS.map(({ label, icon: Icon }) => (
              <li key={label} className="shrink-0">
                <span
                  aria-disabled="true"
                  title={`${label} — coming soon`}
                  className="flex cursor-not-allowed items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-slate-600"
                >
                  <Icon className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                  <span className="whitespace-nowrap">{label}</span>
                  <span className="ml-auto rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                    Soon
                  </span>
                </span>
              </li>
            ))}
          </ul>
          {/* Mobile/tablet: the section row scrolls sideways, so open submenus drop below it. */}
          {openGroups.map((group) => (
            <div key={group.label} className="mt-2 border-t border-slate-100 pt-2 lg:hidden">
              <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-400">{group.label}</p>
              <Submenu items={group.items} className="grid gap-0.5 sm:grid-cols-2" />
            </div>
          ))}
        </nav>
      </div>
    </aside>
  );
}
