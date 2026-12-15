import { useState } from 'react';
import { api, formatMoney } from '../../lib/api';
import { Button, Notice } from '../../components/ui';
import { Heading, Toggle, adminInput, panel, useAdminList } from './shared';

interface Plan {
  id: number | null; name: string; tagline: string; interval: 'monthly' | 'yearly'; price: number; price_usd: string | number | null; currency: string;
  tokens_per_period: number; perks: string[]; is_featured: boolean; is_active: boolean; sort_order: number; subscribers?: number;
  [k: string]: unknown;
}

const blank = (): Plan => ({ id: null, name: '', tagline: '', interval: 'monthly', price: 500, price_usd: null, currency: 'KES', tokens_per_period: 20, perks: [], is_featured: false, is_active: true, sort_order: 0 });

function PlanEditor({ plan, onSaved, onDeleted, onCancel }: { plan: Plan; onSaved: () => void; onDeleted: () => void; onCancel?: () => void }) {
  const [p, setP] = useState(plan);
  const [perks, setPerks] = useState(plan.perks.join('\n'));
  const [msg, setMsg] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof Plan>(k: K, v: Plan[K]) => setP((cur) => ({ ...cur, [k]: v }));
  const dirty = JSON.stringify({ ...p, perks: perks.split('\n') }) !== JSON.stringify({ ...plan, perks: plan.perks });

  const save = async () => {
    setBusy(true); setMsg(null);
    const body = { ...p, perks: perks.split('\n').map((x) => x.trim()).filter(Boolean) };
    try {
      if (p.id) await api(`/admin/plans/${p.id}/`, { method: 'PATCH', body });
      else await api('/admin/plans/', { method: 'POST', body });
      setMsg({ tone: 'success', text: 'Saved.' }); onSaved();
    } catch (e) { setMsg({ tone: 'error', text: (e as Error).message }); } finally { setBusy(false); }
  };
  const remove = async () => {
    if (!p.id || !window.confirm(`Delete the ${p.name} plan?`)) return;
    try { await api(`/admin/plans/${p.id}/`, { method: 'DELETE' }); onDeleted(); }
    catch (e) { setMsg({ tone: 'error', text: (e as Error).message }); }
  };
  const lab = 'block text-xs text-white/60 mb-1';

  return (
    <li className={`${panel} p-4 ${p.is_active ? '' : 'opacity-70'}`}>
      <div className="grid gap-3 sm:grid-cols-6">
        <label className="sm:col-span-2"><span className={lab}>Name</span><input className={`${adminInput} w-full`} value={p.name} maxLength={60} onChange={(e) => set('name', e.target.value)} /></label>
        <label className="sm:col-span-4"><span className={lab}>One line about it</span><input className={`${adminInput} w-full`} value={p.tagline} maxLength={120} onChange={(e) => set('tagline', e.target.value)} /></label>
        <label><span className={lab}>Billed</span>
          <select className={`${adminInput} w-full`} value={p.interval} onChange={(e) => set('interval', e.target.value as Plan['interval'])}><option value="monthly">Every month</option><option value="yearly">Every year</option></select></label>
        <label><span className={lab}>Price in KES (charged)</span><input type="number" min={1} className={`${adminInput} w-full`} value={p.price} onChange={(e) => set('price', Math.max(0, Math.floor(Number(e.target.value) || 0)))} /></label>
        <label><span className={lab}>Price in USD (shown abroad)</span><input type="number" min={0} step="0.01" className={`${adminInput} w-full`} value={p.price_usd ?? ''} placeholder="auto" onChange={(e) => set('price_usd', e.target.value === '' ? null : e.target.value)} /></label>
        <label><span className={lab}>Currency</span><input className={`${adminInput} w-full uppercase`} maxLength={3} value={p.currency} onChange={(e) => set('currency', e.target.value.toUpperCase())} /></label>
        <label><span className={lab}>Tokens each time</span><input type="number" min={1} className={`${adminInput} w-full`} value={p.tokens_per_period} onChange={(e) => set('tokens_per_period', Math.max(0, Math.floor(Number(e.target.value) || 0)))} /></label>
        <label><span className={lab}>Order on page</span><input type="number" min={0} className={`${adminInput} w-full`} value={p.sort_order} onChange={(e) => set('sort_order', Math.max(0, Math.floor(Number(e.target.value) || 0)))} /></label>
        <div className="flex items-end gap-5 pb-1.5">
          <label className="flex items-center gap-2 text-sm"><Toggle on={p.is_featured} label="Highlight this plan" onChange={(v) => set('is_featured', v)} /> Highlight</label>
          <label className="flex items-center gap-2 text-sm"><Toggle on={p.is_active} label="Offer this plan" onChange={(v) => set('is_active', v)} /> {p.is_active ? 'Offered' : 'Off'}</label>
        </div>
        <label className="sm:col-span-6"><span className={lab}>What they get (one per line)</span>
          <textarea className={`${adminInput} w-full h-24 py-2`} value={perks} onChange={(e) => setPerks(e.target.value)} placeholder={'Priority help\nFree voice notes'} /></label>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <Button size="sm" onClick={save} busy={busy} disabled={!p.name.trim() || (!!p.id && !dirty)}>{p.id ? 'Save changes' : 'Create plan'}</Button>
        {onCancel && <Button size="sm" variant="ghost" className="!text-white hover:!bg-white/10" onClick={onCancel}>Cancel</Button>}
        {p.id && <Button size="sm" variant="ghost" className="!text-white/70 hover:!bg-white/10" onClick={remove}>Delete</Button>}
        {p.id && <span className="text-xs text-white/50 ml-auto">{formatMoney(p.price, p.currency)} / {p.interval === 'yearly' ? 'year' : 'month'} · {p.subscribers ?? 0} subscriber{p.subscribers === 1 ? '' : 's'}</span>}
      </div>
      {msg && <div className="mt-3"><Notice tone={msg.tone}>{msg.text}</Notice></div>}
    </li>
  );
}

export function PlansTab() {
  const { items, error, reload } = useAdminList<Plan>('/admin/plans/');
  const [adding, setAdding] = useState(false);
  return (
    <div>
      <Heading note="Each time someone pays for a plan they get its tokens and the plan runs for a month or a year. Paying again while it's running adds another period.">Subscription plans</Heading>
      {error && <div className="mb-4"><Notice tone="error">{error}</Notice></div>}
      {!adding && <div className="mb-4"><Button size="sm" onClick={() => setAdding(true)}>New plan</Button></div>}
      <ul className="space-y-3 list-none p-0">
        {adding && <PlanEditor plan={blank()} onSaved={() => { setAdding(false); reload(); }} onDeleted={() => {}} onCancel={() => setAdding(false)} />}
        {items?.map((p) => <PlanEditor key={`${p.id}-${JSON.stringify(p)}`} plan={p} onSaved={reload} onDeleted={reload} />)}
        {items && items.length === 0 && !adding && <li className="text-white/60 py-6 text-center">No plans yet. Create the first one.</li>}
      </ul>
    </div>
  );
}
