import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, ApiError } from '../lib/api';
import { useAuth } from '../lib/auth';
import type { Card, Duration } from '../lib/types';
import { Button, Notice } from './ui';

let cache: Duration[] | null = null;

/** The lengths of time a card can stay live, as set by the admin. */
export function useDurations(): Duration[] {
  const [list, setList] = useState<Duration[]>(cache ?? []);
  useEffect(() => {
    if (cache) return;
    api<Duration[]>('/durations/', { auth: false }).then((d) => { cache = d; setList(d); }).catch(() => {});
  }, []);
  return list;
}

const day = 86400000;

/** "Live until 14 Dec (5 days left)", "Expired 2 days ago", or null when the card never runs out. */
export function timeLeft(card: Pick<Card, 'expires_at'>): { text: string; expired: boolean; soon: boolean } | null {
  if (!card.expires_at) return null;
  const ms = new Date(card.expires_at).getTime() - Date.now();
  const date = new Date(card.expires_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  if (ms <= 0) return { text: `Expired ${date}`, expired: true, soon: false };
  const days = Math.ceil(ms / day);
  return { text: days > 1 ? `${days} days left` : 'Less than a day left', expired: false, soon: days <= 2 };
}

/** The choice shown before a card is first published: how long it should stay live. */
export function DurationPicker({ durations, value, onChange }: { durations: Duration[]; value: number | null; onChange: (id: number) => void }) {
  if (!durations.length) return null;
  const chosen = value ?? durations[0].id;
  return (
    <fieldset>
      <legend className="text-sm font-semibold mb-2">How long should it stay open?</legend>
      <div className="grid grid-cols-2 gap-2">
        {durations.map((d) => (
          <label key={d.id} className={`cursor-pointer rounded-md border px-3 py-2 text-sm ${chosen === d.id ? 'border-post bg-stamp-tint' : 'border-airmail-line hover:border-ink-faint'}`}>
            <input type="radio" name="card-duration" className="sr-only" checked={chosen === d.id} onChange={() => onChange(d.id)} />
            <span className="block font-semibold">{d.label}</span>
            <span className="block text-ink-soft">{d.tokens === 0 ? 'Free' : `${d.tokens} token${d.tokens === 1 ? '' : 's'}`}</span>
          </label>
        ))}
      </div>
      <p className="text-xs text-ink-faint mt-2">After this, the link stops opening. You can add more time later.</p>
    </fieldset>
  );
}

/** Add time to a card that is already live (or has run out). */
export function RenewCard({ card, onRenewed }: { card: Card; onRenewed: (c: Card) => void }) {
  const durations = useDurations();
  const { setBalance } = useAuth();
  const [pick, setPick] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [short, setShort] = useState(false);
  if (!card.expires_at || !durations.length) return null;
  const chosen = durations.find((d) => d.id === (pick ?? durations[0].id)) ?? durations[0];

  const go = async () => {
    setBusy(true); setError(null); setShort(false);
    try {
      const res = await api<Card & { balance: number }>(`/cards/${card.slug}/extend/`, { method: 'POST', body: { duration: chosen.id } });
      setBalance(res.balance); onRenewed(res);
    } catch (e) {
      if (e instanceof ApiError && e.status === 402) setShort(true); else setError((e as Error).message);
    } finally { setBusy(false); }
  };

  return (
    <div className="space-y-3">
      <DurationPicker durations={durations} value={chosen.id} onChange={setPick} />
      {short && <Notice tone="error">You need more tokens for that. <Link to="/wallet" className="font-semibold underline">Buy tokens</Link>.</Notice>}
      {error && <Notice tone="error">{error}</Notice>}
      <Button size="sm" busy={busy} onClick={go}>{chosen.tokens > 0 ? `Add ${chosen.label} for ${chosen.tokens} token${chosen.tokens === 1 ? '' : 's'}` : `Add ${chosen.label}`}</Button>
    </div>
  );
}
