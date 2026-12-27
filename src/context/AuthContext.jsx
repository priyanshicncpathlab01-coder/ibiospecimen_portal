import { createContext, useCallback, useEffect, useMemo, useState } from 'react';
import { authService } from '../services/authService';
import { setSessionExpiredHandler } from '../services/apiClient';

export const AuthContext = createContext(null);

/**
 * Holds the signed-in user as reported by the backend (GET /auth/me).
 * Roles, organization type and verification status are always read from the
 * server response — never from anything the browser submitted.
 */
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [status, setStatus] = useState('loading'); // loading | authenticated | unauthenticated

  const applyUser = useCallback((nextUser) => {
    setUser(nextUser ?? null);
    setStatus(nextUser ? 'authenticated' : 'unauthenticated');
  }, []);

  useEffect(() => {
    let cancelled = false;
    authService
      .restoreSession()
      .then((restored) => !cancelled && applyUser(restored))
      .catch(() => !cancelled && applyUser(null));

    setSessionExpiredHandler(() => applyUser(null));
    return () => {
      cancelled = true;
      setSessionExpiredHandler(null);
    };
  }, [applyUser]);

  const login = useCallback(
    async (credentials) => {
      const data = await authService.login(credentials);
      const nextUser = data?.user ?? (await authService.me());
      applyUser(nextUser);
      return nextUser;
    },
    [applyUser],
  );

  const signup = useCallback(
    async (payload) => {
      const data = await authService.signup(payload);
      // Some backends start a session on signup, others require a separate login.
      if (data?.user) applyUser(data.user);
      return data;
    },
    [applyUser],
  );

  const logout = useCallback(async () => {
    try {
      await authService.logout();
    } finally {
      applyUser(null);
    }
  }, [applyUser]);

  const refreshUser = useCallback(async () => {
    const fresh = await authService.me();
    applyUser(fresh);
    return fresh;
  }, [applyUser]);

  const value = useMemo(
    () => ({
      user,
      status,
      isAuthenticated: status === 'authenticated',
      login,
      signup,
      logout,
      refreshUser,
    }),
    [user, status, login, signup, logout, refreshUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
