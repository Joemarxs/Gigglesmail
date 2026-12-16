const API_BASE = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') || '';

const ACCESS = 'dearly:access';
const REFRESH = 'dearly:refresh';

// Some browsers (private mode, in-app browsers) refuse to store anything. Then sign-in lasts until the page closes instead of crashing.
const memory: Record<string, string> = {};
const store = {
  get(key: string): string | null {
    try { return localStorage.getItem(key); } catch { return memory[key] ?? null; }
  },
  set(key: string, value: string) {
    try { localStorage.setItem(key, value); } catch { memory[key] = value; }
  },
  remove(key: string) {
    try { localStorage.removeItem(key); } catch { /* nothing stored */ }
    delete memory[key];
  },
};

export const tokens = {
  get access() { return store.get(ACCESS); },
  get refresh() { return store.get(REFRESH); },
  set(access: string, refresh?: string) {
    store.set(ACCESS, access);
    if (refresh) store.set(REFRESH, refresh);
  },
  clear() {
    store.remove(ACCESS);
    store.remove(REFRESH);
  },
};

export class ApiError extends Error {
  status: number;
  data: Record<string, unknown>;
  constructor(status: number, data: Record<string, unknown>, message: string) {
    super(message);
    this.status = status;
    this.data = data;
  }
}

/** Turns DRF error payloads into one readable sentence. */
function messageFrom(data: unknown, status: number): string {
  if (!data || typeof data !== 'object') return status >= 500 ? 'The server had a problem. Try again in a moment.' : 'Something went wrong.';
  const obj = data as Record<string, unknown>;
  if (typeof obj.detail === 'string') return obj.detail;
  for (const [key, value] of Object.entries(obj)) {
    const first = Array.isArray(value) ? value[0] : value;
    if (typeof first === 'string') return key === 'non_field_errors' ? first : first;
    if (first && typeof first === 'object') return messageFrom(first, status);
  }
  return 'Something went wrong.';
}

let refreshing: Promise<boolean> | null = null;

async function refreshAccess(): Promise<boolean> {
  const refresh = tokens.refresh;
  if (!refresh) return false;
  refreshing ??= (async () => {
    try {
      const res = await fetch(`${API_BASE}/api/auth/refresh/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh }),
      });
      if (!res.ok) { tokens.clear(); return false; }
      const data = await res.json();
      tokens.set(data.access, data.refresh);
      return true;
    } catch {
      return false;
    } finally {
      setTimeout(() => { refreshing = null; }, 0);
    }
  })();
  return refreshing;
}

interface RequestOptions {
  method?: string;
  body?: unknown;
  auth?: boolean;
  form?: FormData;
}

export async function api<T = unknown>(path: string, { method = 'GET', body, auth = true, form }: RequestOptions = {}): Promise<T> {
  const doFetch = () => {
    const headers: Record<string, string> = {};
    if (!form) headers['Content-Type'] = 'application/json';
    try { headers['X-Timezone'] = Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { /* old browser */ }
    if (auth && tokens.access) headers.Authorization = `Bearer ${tokens.access}`;
    return fetch(`${API_BASE}/api${path}`, {
      method,
      headers,
      body: form ?? (body !== undefined ? JSON.stringify(body) : undefined),
    });
  };

  let res: Response;
  try {
    res = await doFetch();
    if (res.status === 401 && auth && tokens.refresh && (await refreshAccess())) {
      res = await doFetch();
    }
  } catch {
    throw new ApiError(0, {}, "Can't reach Giggles Mail. Check your connection and try again.");
  }

  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, data, messageFrom(data, res.status));
  return data as T;
}

export function uploadMedia(kind: 'photo' | 'voice' | 'music', file: Blob, filename: string) {
  const form = new FormData();
  form.append('kind', kind);
  form.append('file', file, filename);
  return api<import('./types').MediaAsset>('/media/', { method: 'POST', form });
}

export function formatMoney(amount: number, currency = 'KES') {
  if (currency === 'USD') return `$${amount.toLocaleString('en-US', { minimumFractionDigits: Number.isInteger(amount) ? 0 : 2, maximumFractionDigits: 2 })}`;
  return `${currency} ${amount.toLocaleString('en-KE')}`;
}

/** What to show on a price tag: the visitor's currency (KES in Kenya, USD elsewhere). */
export function shownPrice(p: { price: number; currency: string; display_price?: number; display_currency?: string }) {
  return formatMoney(p.display_price ?? p.price, p.display_currency ?? p.currency);
}

/** "Charged as KES 600" for visitors who are shown dollars; empty when nothing was converted. */
export function chargeNote(p: { price: number; currency: string; display_currency?: string }) {
  return p.display_currency && p.display_currency !== p.currency ? `Charged as ${formatMoney(p.price, p.currency)}` : '';
}
