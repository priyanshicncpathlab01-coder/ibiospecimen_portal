import { useCallback, useEffect, useState } from 'react';
import { RESEND_COOLDOWN_SECONDS } from '../config';

const STORAGE_KEY = 'verification.resendAvailableAt';

function readAvailableAt() {
  try {
    return Number(sessionStorage.getItem(STORAGE_KEY)) || 0;
  } catch {
    return 0;
  }
}

/**
 * Client-side cooldown for "resend verification email". Purely a UX courtesy —
 * the backend must enforce the real rate limit (and may return 429 + Retry-After).
 */
export function useResendCooldown() {
  const [availableAt, setAvailableAt] = useState(readAvailableAt);
  const [now, setNow] = useState(() => Date.now());

  const secondsLeft = Math.max(0, Math.ceil((availableAt - now) / 1000));

  useEffect(() => {
    if (secondsLeft <= 0) return undefined;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [secondsLeft]);

  const start = useCallback((seconds = RESEND_COOLDOWN_SECONDS) => {
    const next = Date.now() + seconds * 1000;
    setAvailableAt(next);
    setNow(Date.now());
    try {
      sessionStorage.setItem(STORAGE_KEY, String(next));
    } catch {
      // ignore
    }
  }, []);

  return { secondsLeft, isCoolingDown: secondsLeft > 0, start };
}
