import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../../lib/api';
import { Button, Notice } from '../../components/ui';
import { Heading, adminInput, panel } from './shared';

interface Row {
  id: number; email: string; display_name: string; phone: string; is_staff: boolean; is_active: boolean;
  date_joined: string; last_login: string | null; last_seen: string | null; online: boolean; tokens: number;
}
interface Detail extends Row {
  expiring: { tokens: number; expires_at: string }[];
  transactions: { id: number; kind: string; amount: number; balance_after: number; description: string; created_at: string }[];
}
interface ListResponse { count: number; results: Row[]; next_offset: number | null; stats: { total: number; online: number; with_tokens: number; suspended: number } }

const FILTERS = [['all', 'Everyone'], ['online', 'Online now'], ['tokens', 'Has tokens'], ['notokens', 'No tokens'], ['suspended', 'Suspended'], ['staff', 'Staff']] as const;
type Filter = (typeof FILTERS)[number][0];

const day = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
function ago(iso: string | null) {
  if (!iso) return 'never';
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 90) return 'just now';
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  if (s < 86400 * 30) return `${Math.round(s / 86400)} d ago`;
  return day(iso);
}

function Stat({ label, value }: { label: string; value: number | string }) {
  return (
    <div className={`${panel} px-4 py-3`}>
      <div className="text-2xl font-semibold tabular-nums">{value}</div>
      <div className="text-xs text-white/55 mt-0.5">{label}</div>
    </div>
  );
}

function UserPanel({ id, onChanged, onDeleted }: { id: number; onChanged: (d: Detail) => void; onDeleted: (id: number) => void }) {
  const [d, setD] = useState<Detail | null>(null);
  const [amount, setAmount] = useState('');
  const [busy, setBusy] = useState<'add' | 'remove' | 'clear' | 'suspend' | 'delete' | null>(null);
  const [msg, setMsg] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => { api<Detail>(`/admin/users/${id}/`).then(setD).catch((e) => setMsg({ tone: 'error', text: e.message })); }, [id]);
  const tokenAction = async (action: 'add' | 'remove' | 'clear') => {
    if (!d) return;
    const n = Number(amount);
    if (action !== 'clear' && !(Number.isInteger(n) && n >= 1)) { setMsg({ tone: 'error', text: 'Enter a whole number of tokens, 1 or more.' }); return; }
    if (action === 'clear' && !window.confirm(`Clear all ${d.tokens} of ${d.display_name || d.email}'s tokens?`)) return;
    setBusy(action); setMsg(null);
    try {
      const res = await api<Detail>(`/admin/users/${id}/tokens/`, { method: 'POST', body: { action, amount: n } });
      setD(res); onChanged(res); setAmount('');
      setMsg({ tone: 'success', text: action === 'add' ? `Gave ${n} token${n === 1 ? '' : 's'}.` : action === 'remove' ? `Took back ${n} token${n === 1 ? '' : 's'}.` : 'Tokens cleared.' });
    } catch (e) { setMsg({ tone: 'error', text: (e as Error).message }); } finally { setBusy(null); }
  };
  const toggleSuspend = async () => {
    if (!d) return;
    const suspend = d.is_active;
    if (suspend && !window.confirm(`Suspend ${d.display_name || d.email}? They will be logged out and can't log in until you reactivate them.`)) return;
    setBusy('suspend'); setMsg(null);
    try {
      const res = await api<Detail>(`/admin/users/${id}/suspend/`, { method: 'POST', body: { suspended: suspend } });
      setD(res); onChanged(res);
      setMsg({ tone: 'success', text: suspend ? 'Account suspended.' : 'Account reactivated.' });
    } catch (e) { setMsg({ tone: 'error', text: (e as Error).message }); } finally { setBusy(null); }
  };
  const removeUser = async () => {
    if (!d) return;
    const typed = window.prompt(`This deletes ${d.email} for good: their cards, uploads and tokens. Payment records are kept.\n\nType their email to confirm.`);
    if (typed === null) return;
    if (typed.trim().toLowerCase() !== d.email.toLowerCase()) { setMsg({ tone: 'error', text: "That email didn't match, so nothing was deleted." }); return; }
    setBusy('delete'); setMsg(null);
    try { await api(`/admin/users/${id}/`, { method: 'DELETE' }); onDeleted(id); }
    catch (e) { setMsg({ tone: 'error', text: (e as Error).message }); setBusy(null); }
  };
  const lab = 'block text-xs text-white/60 mb-1';

  if (!d) return <div className="px-4 pb-4 text-sm text-white/50">{msg ? <Notice tone={msg.tone}>{msg.text}</Notice> : 'Loading…'}</div>;
  return (
    <div className="px-4 pb-5 pt-1 grid gap-6 lg:grid-cols-2 border-t border-white/10">
      <div className="pt-4">
        <h3 className="text-sm font-semibold mb-3">Tokens</h3>
        <p className="text-sm text-white/70 mb-4"><strong className="text-white text-base tabular-nums">{d.tokens}</strong> token{d.tokens === 1 ? '' : 's'} in their wallet. Tokens you give expire after 30 days like any others.</p>
        <div className="flex flex-wrap items-end gap-3">
          <label><span className={lab}>How many</span>
            <input type="number" min={1} className={`${adminInput} w-28`} value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="e.g. 5" /></label>
          <Button size="sm" onClick={() => tokenAction('add')} busy={busy === 'add'} disabled={!amount || busy !== null}>Give tokens</Button>
          <Button size="sm" variant="ghost" className="!text-white hover:!bg-white/10 !border !border-white/25" onClick={() => tokenAction('remove')} busy={busy === 'remove'} disabled={!amount || busy !== null}>Take back</Button>
          <Button size="sm" variant="ghost" className="!text-white hover:!bg-white/10 !border !border-white/25" onClick={() => tokenAction('clear')} busy={busy === 'clear'} disabled={d.tokens === 0 || busy !== null}>Clear all</Button>
        </div>
        <div className="mt-5 pt-4 border-t border-white/10">
          <h3 className="text-sm font-semibold mb-3">Account</h3>
          {!d.is_active && <p className="text-sm text-[#F4C77E] mb-3">This account is suspended. They can't log in.</p>}
          <div className="flex flex-wrap items-center gap-3">
            <Button size="sm" variant="ghost" className="!text-white hover:!bg-white/10 !border !border-white/25" onClick={toggleSuspend} busy={busy === 'suspend'} disabled={busy !== null}>{d.is_active ? 'Suspend account' : 'Reactivate account'}</Button>
            <Button size="sm" variant="ghost" className="!text-[#ff8a80] hover:!bg-white/10 !border !border-[#ff8a80]/50" onClick={removeUser} busy={busy === 'delete'} disabled={busy !== null}>Delete permanently</Button>
          </div>
          <p className="text-xs text-white/45 mt-2">Suspending keeps everything and can be undone. Deleting removes their cards, uploads and tokens for good.</p>
        </div>
        {msg && <div className="mt-3"><Notice tone={msg.tone}>{msg.text}</Notice></div>}
      </div>
      <div className="pt-4 space-y-5">
        <div>
          <h3 className="text-sm font-semibold mb-2">Tokens running out</h3>
          {d.expiring.length === 0 ? <p className="text-sm text-white/50">None waiting to expire.</p> : (
            <ul className="space-y-1.5 list-none p-0 text-sm">
              {d.expiring.map((x, i) => (
                <li key={i} className="flex justify-between gap-3"><span>{x.tokens} token{x.tokens === 1 ? '' : 's'}</span><span className="text-white/60">expire {day(x.expires_at)}</span></li>
              ))}
            </ul>
          )}
        </div>
        <div>
          <h3 className="text-sm font-semibold mb-2">Recent tokens</h3>
          {d.transactions.length === 0 ? <p className="text-sm text-white/50">No token activity.</p> : (
            <ul className="space-y-1.5 list-none p-0 text-sm">
              {d.transactions.map((t) => (
                <li key={t.id} className="flex justify-between gap-3"><span className="truncate text-white/80">{t.description}</span>
                  <span className={`tabular-nums shrink-0 ${t.amount < 0 ? 'text-white/50' : 'text-[#F4C77E]'}`}>{t.amount > 0 ? '+' : ''}{t.amount}</span></li>
              ))}
            </ul>
          )}
        </div>
        <p className="text-xs text-white/45">Joined {day(d.date_joined)}. Last login {ago(d.last_login)}. Last seen {ago(d.last_seen)}.{d.phone ? ` Phone ${d.phone}.` : ''}</p>
      </div>
    </div>
  );
}

export function UsersTab() {
  const [q, setQ] = useState('');
  const [debounced, setDebounced] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [rows, setRows] = useState<Row[] | null>(null);
  const [stats, setStats] = useState<ListResponse['stats'] | null>(null);
  const [count, setCount] = useState(0);
  const [next, setNext] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<number | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const extra = useRef(false);   // true once "Show more" has added extra pages

  useEffect(() => { const t = window.setTimeout(() => setDebounced(q.trim()), 300); return () => window.clearTimeout(t); }, [q]);

  const query = (offset: number) => `/admin/users/?filter=${filter}&q=${encodeURIComponent(debounced)}&offset=${offset}`;
  const load = useCallback(async (quiet = false) => {
    try {
      const r = await api<ListResponse>(`/admin/users/?filter=${filter}&q=${encodeURIComponent(debounced)}&offset=0`);
      setStats(r.stats); setCount(r.count); setError(null);
      if (quiet && extra.current) return;       // keep what was already scrolled in
      setRows(r.results); setNext(r.next_offset); extra.current = false;
    } catch (e) { setError((e as Error).message); }
  }, [filter, debounced]);

  useEffect(() => { setOpen(null); void load(); }, [load]);
  useEffect(() => {      // refresh "online" every 30 seconds while this tab is showing
    const t = window.setInterval(() => { if (!document.hidden) void load(true); }, 30000);
    return () => window.clearInterval(t);
  }, [load]);

  const more = async () => {
    if (next === null) return;
    setLoadingMore(true);
    try { const r = await api<ListResponse>(query(next)); extra.current = true; setRows((cur) => [...(cur || []), ...r.results]); setNext(r.next_offset); }
    catch (e) { setError((e as Error).message); } finally { setLoadingMore(false); }
  };
  const changed = (d: Detail) => { setRows((cur) => cur?.map((r) => (r.id === d.id ? { ...r, tokens: d.tokens, is_active: d.is_active } : r)) ?? cur); void load(true); };

  const deleted = (id: number) => { setRows((cur) => cur?.filter((r) => r.id !== id) ?? cur); setCount((n) => Math.max(0, n - 1)); setOpen(null); void load(true); };

  return (
    <div>
      <Heading note="Everyone who has an account. Open a person to give or take back tokens, suspend them or delete them.">Users</Heading>
      {stats && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
          <Stat label="People signed up" value={stats.total} /><Stat label="Online now" value={stats.online} /><Stat label="Have tokens" value={stats.with_tokens} /><Stat label="Suspended" value={stats.suspended} />
        </div>
      )}
      <div className="flex flex-wrap items-center gap-3 mb-4">
        <input className={`${adminInput} flex-1 min-w-[220px]`} placeholder="Search name, email or phone" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search people" />
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter people">
          {FILTERS.map(([k, label]) => (
            <button key={k} type="button" aria-pressed={filter === k} onClick={() => setFilter(k)}
              className={`h-10 px-3.5 rounded-full text-sm border ${filter === k ? 'bg-[#F4C77E] text-[#0A0F1E] border-[#F4C77E] font-semibold' : 'border-white/20 text-white/75 hover:bg-white/10'}`}>{label}</button>
          ))}
        </div>
      </div>
      {error && <div className="mb-4"><Notice tone="error">{error}</Notice></div>}
      {rows === null && !error && <p className="text-white/60 py-6">Loading…</p>}
      {rows && rows.length === 0 && <p className="text-white/60 py-8 text-center">No one matches that.</p>}
      <ul className="space-y-2 list-none p-0">
        {rows?.map((u) => (
          <li key={u.id} className={panel}>
            <button type="button" onClick={() => setOpen(open === u.id ? null : u.id)} aria-expanded={open === u.id}
              className="w-full text-left px-4 py-3 grid grid-cols-[auto_1fr_auto] items-center gap-x-4 gap-y-1">
              <span title={u.online ? 'Online now' : `Last seen ${ago(u.last_seen)}`} className={`h-2.5 w-2.5 rounded-full ${!u.is_active ? 'bg-[#ff8a80]/70' : u.online ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,.8)]' : 'bg-white/25'}`} />
              <span className="min-w-0">
                <span className="block font-medium truncate">{u.display_name || u.email}{!u.is_active && <span className="ml-2 text-[11px] align-middle rounded-full border border-[#ff8a80]/70 text-[#ff8a80] px-2 py-0.5">suspended</span>}{u.is_staff && <span className="ml-2 text-[11px] align-middle rounded-full border border-[#F4C77E]/60 text-[#F4C77E] px-2 py-0.5">staff</span>}</span>
                <span className="block text-xs text-white/50 truncate">{u.display_name ? `${u.email} · ` : ''}{u.online ? 'online now' : `seen ${ago(u.last_seen)}`}</span>
              </span>
              <span className={`text-sm tabular-nums ${u.tokens ? 'text-[#F4C77E]' : 'text-white/40'}`}>{u.tokens} token{u.tokens === 1 ? '' : 's'}</span>
            </button>
            {open === u.id && <UserPanel id={u.id} onChanged={changed} onDeleted={deleted} />}
          </li>
        ))}
      </ul>
      {rows && rows.length > 0 && (
        <div className="mt-5 flex items-center justify-between text-sm text-white/55">
          <span>Showing {rows.length} of {count}</span>
          {next !== null && <Button size="sm" variant="ghost" className="!text-white hover:!bg-white/10 !border !border-white/25" onClick={more} busy={loadingMore}>Show more</Button>}
        </div>
      )}
    </div>
  );
}
