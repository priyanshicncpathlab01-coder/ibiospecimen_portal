import { useCallback, useEffect, useState } from 'react';
import { companyUserService } from '../services/companyUserService';
import { companyUsersErrorMessage } from '../utils/companyUsers';
import { IS_DEMO_MODE } from '../config';

/**
 * Loads the company's users and invitation history (in memory only).
 * `forbidden` is true when the signed-in user's role can't view the team list.
 * `refresh({ silent: true })` reloads after a change without swapping the page for a spinner.
 */
export function useCompanyUsers() {
  const [data, setData] = useState({ users: [], invitations: [], canManage: false, emailConfigured: false, currentUserEmail: '' });
  const [loading, setLoading] = useState(!IS_DEMO_MODE);
  const [error, setError] = useState('');
  const [forbidden, setForbidden] = useState(false);

  const refresh = useCallback(async ({ silent = false } = {}) => {
    // Demo mode has no backend to read company users from.
    if (IS_DEMO_MODE) return;
    if (!silent) setLoading(true);
    setError('');
    try {
      const [overview, invitations] = await Promise.all([companyUserService.getUsers(), companyUserService.getInvitations()]);
      setForbidden(false);
      setData({
        users: Array.isArray(overview?.users) ? overview.users : [],
        invitations,
        canManage: overview?.canManage === true,
        emailConfigured: overview?.emailConfigured === true,
        currentUserEmail: overview?.currentUserEmail ?? '',
      });
    } catch (err) {
      if (err?.response?.status === 403) {
        setForbidden(true);
      } else {
        setError(companyUsersErrorMessage(err, { 404: 'Manage Users is not available on the server yet.' }, 'Could not load your company users.'));
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return { ...data, loading, error, forbidden, refresh };
}
