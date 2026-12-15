import { useCallback, useEffect, useState } from 'react';
import { api } from '../../lib/api';

/** Dark-glass controls for the admin console. */
export const panel = 'rounded-xl border border-white/10 bg-white/[0.04]';
export const adminInput =
  'h-10 rounded-md border border-white/15 bg-[#0d1426] px-3 text-[15px] text-white placeholder:text-white/35 focus:outline-none focus:border-[#F4C77E] disabled:opacity-40';

export function Toggle({ on, onChange, label, disabled }: { on: boolean; onChange: (next: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} disabled={disabled} onClick={() => onChange(!on)}
      className={`relative h-6 w-11 shrink-0 rounded-full transition-colors disabled:opacity-40 ${on ? 'bg-[#F4C77E]' : 'bg-white/20'}`}>
      <span className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${on ? 'translate-x-5 !bg-[#0A0F1E]' : ''}`} />
    </button>
  );
}

/** Loads a list from the admin API and gives back helpers to change one item in place. */
export function useAdminList<T extends { [k: string]: unknown }>(path: string) {
  const [items, setItems] = useState<T[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const reload = useCallback(() => api<T[]>(path).then(setItems).catch((e) => setError(e.message)), [path]);
  useEffect(() => { reload(); }, [reload]);
  return { items, setItems, error, setError, reload };
}

export function Heading({ children, note }: { children: React.ReactNode; note?: string }) {
  return (
    <div className="mb-4">
      <h2 className="font-serif-elegant italic font-semibold text-3xl">{children}</h2>
      {note && <p className="text-white/60 text-sm mt-1 max-w-2xl">{note}</p>}
    </div>
  );
}
