import { useCallback, useEffect, useState } from 'react';
import { bankingService } from '../services/bankingService';
import { bankingErrorMessage } from '../utils/banking';
import { IS_DEMO_MODE } from '../config';

/**
 * Loads GET /billing/bank-accounts into memory only (never browser storage).
 * `configured` is false when the server can't store banking details securely yet.
 * `refresh({ silent: true })` reloads after a save without swapping the page for a spinner.
 */
export function useBankAccounts() {
  const [accounts, setAccounts] = useState([]);
  const [configured, setConfigured] = useState(false);
  const [loading, setLoading] = useState(!IS_DEMO_MODE);
  const [error, setError] = useState('');

  const refresh = useCallback(async ({ silent = false } = {}) => {
    // Demo mode has no backend to read banking details from.
    if (IS_DEMO_MODE) return;
    if (!silent) setLoading(true);
    setError('');
    try {
      const data = await bankingService.getOverview();
      setAccounts(Array.isArray(data?.accounts) ? data.accounts : []);
      setConfigured(data?.configured === true);
    } catch (err) {
      setError(bankingErrorMessage(err, { 404: 'Banking is not available on the server yet.' }, 'Could not load your bank accounts.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return { accounts, configured, loading, error, refresh };
}
