import type { Card } from './types';

const day = 86400000;

/** "5 days left", "Expired 2 Dec", or null when the card never runs out. */
export function timeLeft(card: Pick<Card, 'expires_at'>): { text: string; expired: boolean; soon: boolean } | null {
  if (!card.expires_at) return null;
  const ms = new Date(card.expires_at).getTime() - Date.now();
  const date = new Date(card.expires_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  if (ms <= 0) return { text: `Expired ${date}`, expired: true, soon: false };
  const days = Math.ceil(ms / day);
  return { text: days > 1 ? `${days} days left` : 'Less than a day left', expired: false, soon: days <= 14 };
}

/** "Live until 14 Dec 2027". */
export function liveUntil(card: Pick<Card, 'expires_at'>): string {
  return card.expires_at ? new Date(card.expires_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
}
