import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from './api';
import { useAuth } from './auth';

interface FavState { keys: Set<string>; has: (key: string) => boolean; toggle: (key: string) => Promise<void> }
const Ctx = createContext<FavState | null>(null);

/** The designs this person has hearted. Empty for anyone signed out. */
export function FavoritesProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [keys, setKeys] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!user) { setKeys(new Set()); return; }
    api<string[]>('/favorites/').then((k) => setKeys(new Set(k))).catch(() => {});
  }, [user]);

  const toggle = useCallback(async (key: string) => {
    const on = !keys.has(key);
    setKeys((prev) => { const n = new Set(prev); if (on) n.add(key); else n.delete(key); return n; }); // optimistic
    try {
      await api(`/favorites/${key}/`, { method: on ? 'PUT' : 'DELETE' });
    } catch {
      setKeys((prev) => { const n = new Set(prev); if (on) n.delete(key); else n.add(key); return n; });
    }
  }, [keys]);

  const value = useMemo(() => ({ keys, has: (k: string) => keys.has(k), toggle }), [keys, toggle]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useFavorites() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useFavorites needs FavoritesProvider');
  return c;
}
