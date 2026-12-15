import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../../lib/api';
import { Button, Notice } from '../../components/ui';
import { Heading, adminInput, panel } from './shared';

interface Row {
  id: number; email: string; display_name: string; phone: string; is_staff: boolean; is_active: boolean;
  date_joined: string; last_login: string | null; last_seen: string | null; online: boolean; cards: number; paid: number;
}
interface Detail extends Row {
  payments: { id: number; label: string; amount: number; currency: string; status: string; created_at: string }[];
}
interface ListResponse { count: number; results: Row[]; next_offset: number | null; stats: { total: number; online: number; paying: number; suspended: number } }

const FILTERS = [['all', 'Everyone'], ['online', 'Online now'], ['paying', 'Has paid'], ['notpaying', 'Never paid'], ['suspended', 'Suspended'], ['staff', 'Staff']] as const;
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
  const [busy, setBusy] = useState<'suspend' | 'delete' | null>(null);
  const [msg, setMsg] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => { api<Detail>(`/admin/users/${id}/`).then(setD).catch((e) => setMsg({ tone: 'error', text: e.message })); }, [id]);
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
    const typed = window.prompt(`This deletes ${d.email} for good: their cards and uploads. Payment records are kept.\n\nType their email to confirm.`);
    if (typed === null) return;
    if (typed.trim().toLowerCase() !== d.email.toLowerCase()) { setMsg({ tone: 'error', text: "That email didn't match, so nothing was deleted." }); return; }
    setBusy('delete'); setMsg(null);
    try { await api(`/admin/users/${id}/`, { method: 'DELETE' }); onDeleted(id); }
    catch (e) { setMsg({ tone: 'error', text: (e as Error).message }); setBusy(null); }
  };

  if (!d) return <div className="px-4 pb-4 text-sm text-white/50">{msg ? <Notice tone={msg.tone}>{msg.text}</Notice> : 'Loading…'}</div>;
  return (
    <div className="px-4 pb-5 pt-1 grid gap-6 lg:grid-cols-2 border-t border-white/10">
      <div className="pt-4">
        <h3 className="text-sm font-semibold mb-3">Activity</h3>
        <p className="text-sm text-white/70 mb-4"><strong className="text-white text-base tabular-nums">{d.cards}</strong> card{d.cards === 1 ? '' : 's'} made, <strong className="text-white text-base tabular-nums">{d.paid}</strong> payment{d.paid === 1 ? '' : 's'} completed.</p>
        <div className="mt-5 pt-4 border-t border-white/10">
          <h3 className="text-sm font-semibold mb-3">Account</h3>
          {!d.is_active && <p className="text-sm text-[#F4C77E] mb-3">This account is suspended. They can't log in.</p>}
          <div className="flex flex-wrap items-center gap-3">
            <Button size="sm" variant="ghost" className="!text-white hover:!bg-white/10 !border !border-white/25" onClick={toggleSuspend} busy={busy === 'suspend'} disabled={busy !== null}>{d.is_active ? 'Suspend account' : 'Reactivate account'}</Button>
            <Button size="sm" variant="ghost" className="!text-[#ff8a80] hover:!bg-white/10 !border !border-[#ff8a80]/50" onClick={removeUser} busy={busy === 'delete'} disabled={busy !== null}>Delete permanently</Button>
          </div>
          <p className="text-xs text-white/45 mt-2">Suspending keeps everything and can be undone. Deleting removes their cards and uploads for good.</p>
        </div>
        {msg && <div className="mt-3"><Notice tone={msg.tone}>{msg.text}</Notice></div>}
      </div>
      <div className="pt-4 space-y-5">
        <div>
          <h3 className="text-sm font-semibold mb-2">Recent payments</h3>
          {d.payments.length === 0 ? <p className="text-sm text-white/50">No payments yet.</p> : (
            <ul className="space-y-1.5 list-none p-0 text-sm">
              {d.payments.map((p) => (
                <li key={p.id} className="flex justify-between gap-3"><span className="truncate text-white/80">{p.label} <span className="text-white/45">{day(p.created_at)}</span></span>
                  <span className={`tabular-nums shrink-0 ${p.status === 'success' ? 'text-[#F4C77E]' : 'text-white/40'}`}>{p.currency} {p.amount.toLocaleString()}{p.status === 'success' ? '' : ` (${p.status})`}</span></li>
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
  const changed = (d: Detail) => { setRows((cur) => cur?.map((r) => (r.id === d.id ? { ...r, cards: d.cards, paid: d.paid, is_active: d.is_active } : r)) ?? cur); void load(true); };

  const deleted = (id: number) => { setRows((cur) => cur?.filter((r) => r.id !== id) ?? cur); setCount((n) => Math.max(0, n - 1)); setOpen(null); void load(true); };

  return (
    <div>
      <Heading note="Everyone who has an account. Open a person to see their payments, suspend them or delete them.">Users</Heading>
      {stats && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
          <Stat label="People signed up" value={stats.total} /><Stat label="Online now" value={stats.online} /><Stat label="Have paid" value={stats.paying} /><Stat label="Suspended" value={stats.suspended} />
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
              <span className={`text-sm tabular-nums ${u.paid ? 'text-[#F4C77E]' : 'text-white/40'}`}>{u.cards} card{u.cards === 1 ? '' : 's'}{u.paid ? `, ${u.paid} paid` : ''}</span>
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
