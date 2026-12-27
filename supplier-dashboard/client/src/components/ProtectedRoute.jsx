import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { homePathFor, useAuth } from '../context/AuthContext';
import { PageLoader } from './Button';

/**
 * Wrap routes that need a logged-in user, optionally limited to some roles:
 *   <Route element={<ProtectedRoute roles={['admin']} />}> ... </Route>
 * The server enforces the same rules — this only keeps the UI tidy.
 */
export default function ProtectedRoute({ roles }) {
  const { user, checking } = useAuth();
  const location = useLocation();

  if (checking && !user) return <PageLoader label="Checking your login…" />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  if (roles && !roles.includes(user.role)) return <Navigate to={homePathFor(user)} replace />;
  return <Outlet />;
}

export function HomeRedirect() {
  const { user, checking } = useAuth();
  if (checking && !user) return <PageLoader />;
  return <Navigate to={user ? homePathFor(user) : '/login'} replace />;
}
