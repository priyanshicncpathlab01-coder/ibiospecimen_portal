import { useCallback, useEffect, useState } from 'react';
import { authService } from '../services/authService';
import { getErrorMessage } from '../services/errors';

/** Loads GET /organizations/verification-status for the signed-in user. */
export function useVerificationStatus() {
  const [status, setStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const refresh = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await authService.getVerificationStatus();
      setStatus(data);
      return data;
    } catch (err) {
      setError(getErrorMessage(err, {}, 'Could not load verification status.'));
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return { status, loading, error, refresh };
}
