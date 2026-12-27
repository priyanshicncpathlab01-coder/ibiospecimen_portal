import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Building2, LogOut, ShieldCheck } from 'lucide-react';
import Logo from '../components/Logo';
import Button from '../components/Button';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { hasRole } from '../utils/access';
import { ROLES } from '../utils/constants';
import { cn } from '../utils/cn';

/** Minimal shell for signed-in pages. */
export default function AppLayout({ children, sidebar }) {
  const { user, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    toast.info('Signed out', 'You have been signed out securely.');
    navigate('/login', { replace: true });
  };

  const initials = `${user?.firstName?.[0] ?? ''}${user?.lastName?.[0] ?? ''}`.toUpperCase() || '?';
  const navClass = ({ isActive }) =>
    cn(
      'rounded-lg px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500',
      isActive ? 'bg-navy-50 text-navy-800' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
    );

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/85 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-8">
          <div className="flex items-center gap-6">
            <Link to="/dashboard" className="rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500">
              <Logo />
            </Link>
            <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
              <NavLink to="/dashboard" className={navClass}>
                Dashboard
              </NavLink>
              <NavLink to="/requests" className={navClass}>
                Request
              </NavLink>
              <NavLink to="/verification-pending" className={navClass}>
                Verification
              </NavLink>
              <NavLink to="/site-profile" className={navClass}>
                <Building2 className="mr-1 inline h-4 w-4 align-[-3px]" aria-hidden="true" />
                Site Profile
              </NavLink>
              {hasRole(user, ROLES.PLATFORM_ADMIN) && (
                <NavLink to="/admin/verifications" className={navClass}>
                  <ShieldCheck className="mr-1 inline h-4 w-4 align-[-3px]" aria-hidden="true" />
                  Admin
                </NavLink>
              )}
            </nav>
          </div>
          <div className="flex items-center gap-3">
            <div className="hidden text-right sm:block">
              <p className="text-sm font-semibold text-slate-900">
                {user?.firstName} {user?.lastName}
              </p>
              <p className="max-w-[14rem] truncate text-xs text-slate-500">{user?.organization?.name ?? user?.email}</p>
            </div>
            <span
              className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-navy-700 to-cyan-600 text-xs font-bold text-white"
              aria-hidden="true"
            >
              {initials}
            </span>
            <Button variant="ghost" size="sm" icon={LogOut} onClick={handleLogout}>
              <span className="hidden sm:inline">Sign out</span>
              <span className="sr-only sm:hidden">Sign out</span>
            </Button>
          </div>
        </div>
      </header>
      {sidebar ? (
        <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-8 sm:px-8 sm:py-10 lg:flex-row lg:gap-8">
          {sidebar}
          <main className="min-w-0 flex-1">{children}</main>
        </div>
      ) : (
        <main className="mx-auto max-w-6xl px-4 py-8 sm:px-8 sm:py-10">{children}</main>
      )}
    </div>
  );
}
