import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { api } from './api.js';
import Status from './components/Status.jsx';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    api('/auth/me').then((d) => setUser(d.user)).catch(() => setUser(null)).finally(() => setReady(true));
    const expired = () => setUser(null);
    window.addEventListener('rampwise:unauthorized', expired);
    return () => window.removeEventListener('rampwise:unauthorized', expired);
  }, []);

  const value = useMemo(() => ({
    user,
    ready,
    async login(email, password) {
      const d = await api('/auth/login', { method: 'POST', body: { email, password } });
      setUser(d.user);
      return d.user;
    },
    async register(form) {
      const d = await api('/auth/register', { method: 'POST', body: form });
      setUser(d.user);
      return d.user;
    },
    async logout() {
      await api('/auth/logout', { method: 'POST' }).catch(() => {});
      setUser(null);
    },
  }), [user, ready]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);

// Hides pages in the UI; the server still enforces every rule.
export function RequireAuth({ role, children }) {
  const { user, ready } = useAuth();
  const location = useLocation();
  if (!ready) return <Status kind="loading" message="Checking your sign-in…" />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (role && user.role !== role) return <Status kind="error" message="This page is only for administrators." />;
  return children;
}
