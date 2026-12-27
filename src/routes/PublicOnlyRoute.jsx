import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import FullPageLoader from '../components/FullPageLoader';
import { getPostAuthDestination } from '../utils/access';

/** Login/signup screens: signed-in users are sent on to their workspace. */
export default function PublicOnlyRoute() {
  const { status, user } = useAuth();
  const location = useLocation();

  if (status === 'loading') return <FullPageLoader label="Checking your session…" />;
  if (status === 'authenticated') {
    return <Navigate to={getPostAuthDestination(user, location.state?.from)} replace />;
  }
  return <Outlet />;
}
