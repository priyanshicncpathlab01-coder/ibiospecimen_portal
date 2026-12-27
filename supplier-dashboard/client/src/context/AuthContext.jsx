import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, TOKEN_KEY, USER_KEY } from '../api/client';
import { useToast } from './ToastContext';

const AuthContext = createContext(null);

function readStoredUser() {
  try {
    return JSON.parse(localStorage.getItem(USER_KEY) || 'null');
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const toast = useToast();
  const [user, setUser] = useState(() => (localStorage.getItem(TOKEN_KEY) ? readStoredUser() : null));
  const [checking, setChecking] = useState(() => !!localStorage.getItem(TOKEN_KEY));

  const clear = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    setUser(null);
  }, []);

  // On first load, confirm the saved token still works.
  useEffect(() => {
    if (!localStorage.getItem(TOKEN_KEY)) return;
    api
      .me()
      .then(({ user: u }) => {
        localStorage.setItem(USER_KEY, JSON.stringify(u));
        setUser(u);
      })
      .catch((err) => {
        if (err.status === 401) clear();
      })
      .finally(() => setChecking(false));
  }, [clear]);

  // Any API call that returns 401 logs the user out.
  useEffect(() => {
    const onExpired = () => {
      clear();
      toast.error('Your session has expired. Please log in again.');
    };
    window.addEventListener('auth:expired', onExpired);
    return () => window.removeEventListener('auth:expired', onExpired);
  }, [clear, toast]);

  const login = useCallback(async (email, password) => {
    const { token, user: u } = await api.login(email, password);
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(u));
    setUser(u);
    return u;
  }, []);

  const logout = useCallback(() => {
    clear();
    toast.success('You have been logged out.');
  }, [clear, toast]);

  const value = useMemo(() => ({ user, checking, login, logout }), [user, checking, login, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);

export const homePathFor = (user) => (user?.role === 'admin' ? '/admin/upload' : '/supplier');
