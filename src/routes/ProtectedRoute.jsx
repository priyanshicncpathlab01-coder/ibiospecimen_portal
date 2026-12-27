import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import FullPageLoader from '../components/FullPageLoader';

/**
 * Keeps unauthenticated users out of private screens (and optionally users
 * lacking a role). This is a UX guard only — the backend authorizes every request.
 */
export default function ProtectedRoute({ roles }) {
  const { status, user } = useAuth();
  const location = useLocation();

  if (status === 'loading') return <FullPageLoader />;

  if (status !== 'authenticated') {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  if (roles?.length && !roles.some((role) => user?.roles?.includes(role))) {
    return <Navigate to="/dashboard" replace />;
  }

  return <Outlet />;
}
