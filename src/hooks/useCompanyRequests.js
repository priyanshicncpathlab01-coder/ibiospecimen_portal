import { useCallback, useEffect, useState } from 'react';
import { requestService } from '../services/requestService';
import { getErrorMessage } from '../services/errors';
import { IS_DEMO_MODE } from '../config';

/** Loads GET /requests. `upsert` puts a created or updated request into the list without reloading. */
export function useCompanyRequests() {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(!IS_DEMO_MODE);
  const [error, setError] = useState('');

  const refresh = useCallback(async () => {
    // Demo mode has no backend to read requests from.
    if (IS_DEMO_MODE) return;
    setLoading(true);
    setError('');
    try {
      setRequests(await requestService.listRequests());
    } catch (err) {
      setError(getErrorMessage(err, {}, 'Could not load your requests.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const upsert = useCallback((request) => {
    setRequests((prev) =>
      prev.some((r) => r.id === request.id)
        ? prev.map((r) =>
            r.id === request.id
              ? {
                  ...request,
                  // Create/cancel responses don't carry the saved form data; keep what the list loaded
                  collectionRequirements: request.collectionRequirements ?? r.collectionRequirements,
                  collectionLineItems: request.collectionLineItems ?? r.collectionLineItems,
                }
              : r,
          )
        : [request, ...prev],
    );
  }, []);

  return { requests, loading, error, refresh, upsert };
}
