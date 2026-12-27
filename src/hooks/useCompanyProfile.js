import { useCallback, useEffect, useState } from 'react';
import { organizationService } from '../services/organizationService';
import { getErrorMessage } from '../services/errors';
import { IS_DEMO_MODE } from '../config';

/** Loads GET /organizations/me/profile. `profile` is null when the account has no company details yet. */
export function useCompanyProfile() {
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(!IS_DEMO_MODE);
  const [error, setError] = useState('');

  const refresh = useCallback(async () => {
    // Demo mode has no backend to read the profile from.
    if (IS_DEMO_MODE) return;
    setLoading(true);
    setError('');
    try {
      setProfile(await organizationService.getMyProfile());
    } catch (err) {
      setError(getErrorMessage(err, {}, 'Could not load your company details.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return { profile, loading, error, refresh };
}
