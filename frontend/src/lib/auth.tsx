import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, tokens } from './api';
import type { User } from './types';

interface AuthState {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<User>;
  register: (email: string, password: string, displayName: string) => Promise<User>;
  loginWithGoogle: (credential: string) => Promise<User>;
  logout: () => void;
  refreshUser: () => Promise<void>;
  setBalance: (balance: number) => void;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    if (!tokens.access && !tokens.refresh) { setUser(null); return; }
    try {
      setUser(await api<User>('/auth/me/'));
    } catch {
      setUser(null);
    }
  }, []);

  useEffect(() => { refreshUser().finally(() => setLoading(false)); }, [refreshUser]);

  const login = useCallback(async (email: string, password: string) => {
    const data = await api<{ access: string; refresh: string; user: User }>('/auth/login/', {
      method: 'POST', body: { email, password }, auth: false,
    });
    tokens.set(data.access, data.refresh);
    setUser(data.user);
    return data.user;
  }, []);

  const register = useCallback(async (email: string, password: string, displayName: string) => {
    const data = await api<{ access: string; refresh: string; user: User }>('/auth/register/', {
      method: 'POST', body: { email, password, display_name: displayName }, auth: false,
    });
    tokens.set(data.access, data.refresh);
    setUser(data.user);
    return data.user;
  }, []);

  const loginWithGoogle = useCallback(async (credential: string) => {
    const data = await api<{ access: string; refresh: string; user: User }>('/auth/google/', {
      method: 'POST', body: { credential }, auth: false,
    });
    tokens.set(data.access, data.refresh);
    setUser(data.user);
    return data.user;
  }, []);

  const logout = useCallback(() => {
    const refresh = tokens.refresh;
    if (refresh) api('/auth/logout/', { method: 'POST', body: { refresh }, auth: false }).catch(() => {});   // cancels the token on the server
    tokens.clear(); setUser(null);
  }, []);
  const setBalance = useCallback((balance: number) => {
    setUser((u) => (u ? { ...u, token_balance: balance } : u));
  }, []);

  const value = useMemo(() => ({ user, loading, login, register, loginWithGoogle, logout, refreshUser, setBalance }),
    [user, loading, login, register, loginWithGoogle, logout, refreshUser, setBalance]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be inside AuthProvider');
  return ctx;
}
