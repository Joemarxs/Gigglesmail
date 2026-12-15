import { useState } from 'react';
import { api, formatMoney } from '../../lib/api';
import { Button, Notice } from '../../components/ui';
import { Heading, Toggle, adminInput, panel, useAdminList } from './shared';

interface Bundle {
  id: number | null; name: string; tagline: string; tokens: number; price: number; price_usd: string | number | null; currency: string;
  is_featured: boolean; is_active: boolean; sort_order: number; sold?: number;
  [k: string]: unknown;
}

const blank = (): Bundle => ({ id: null, name: '', tagline: '', tokens: 10, price: 400, price_usd: null, currency: 'KES', is_featured: false, is_active: true, sort_order: 0 });
const whole = (v: string) => Math.max(0, Math.floor(Number(v) || 0));

function BundleEditor({ bundle, onSaved, onDeleted, onCancel }: { bundle: Bundle; onSaved: () => void; onDeleted: () => void; onCancel?: () => void }) {
  const [b, setB] = useState(bundle);
  const [msg, setMsg] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof Bundle>(k: K, v: Bundle[K]) => setB((cur) => ({ ...cur, [k]: v }));
  const dirty = JSON.stringify(b) !== JSON.stringify(bundle);

  const save = async () => {
    setBusy(true); setMsg(null);
    try {
      if (b.id) await api(`/admin/bundles/${b.id}/`, { method: 'PATCH', body: b });
      else await api('/admin/bundles/', { method: 'POST', body: b });
      setMsg({ tone: 'success', text: 'Saved.' }); onSaved();
    } catch (e) { setMsg({ tone: 'error', text: (e as Error).message }); } finally { setBusy(false); }
  };
  const remove = async () => {
    if (!b.id || !window.confirm(`Delete the ${b.name} bundle?`)) return;
    try { await api(`/admin/bundles/${b.id}/`, { method: 'DELETE' }); onDeleted(); }
    catch (e) { setMsg({ tone: 'error', text: (e as Error).message }); }
  };
  const lab = 'block text-xs text-white/60 mb-1';

  return (
    <li className={`${panel} p-4 ${b.is_active ? '' : 'opacity-70'}`}>
      <div className="grid gap-3 sm:grid-cols-6">
        <label className="sm:col-span-2"><span className={lab}>Name</span><input className={`${adminInput} w-full`} value={b.name} maxLength={60} onChange={(e) => set('name', e.target.value)} /></label>
        <label className="sm:col-span-4"><span className={lab}>One line about it</span><input className={`${adminInput} w-full`} value={b.tagline} maxLength={120} onChange={(e) => set('tagline', e.target.value)} /></label>
        <label><span className={lab}>Tokens</span><input type="number" min={1} className={`${adminInput} w-full`} value={b.tokens} onChange={(e) => set('tokens', whole(e.target.value))} /></label>
        <label><span className={lab}>Price in KES (charged)</span><input type="number" min={1} className={`${adminInput} w-full`} value={b.price} onChange={(e) => set('price', whole(e.target.value))} /></label>
        <label><span className={lab}>Price in USD (shown abroad)</span><input type="number" min={0} step="0.01" className={`${adminInput} w-full`} value={b.price_usd ?? ''} placeholder="auto" onChange={(e) => set('price_usd', e.target.value === '' ? null : e.target.value)} /></label>
        <label><span className={lab}>Order on page</span><input type="number" min={0} className={`${adminInput} w-full`} value={b.sort_order} onChange={(e) => set('sort_order', whole(e.target.value))} /></label>
        <div className="flex items-end gap-5 pb-1.5 sm:col-span-2">
          <label className="flex items-center gap-2 text-sm"><Toggle on={b.is_featured} label="Highlight this bundle" onChange={(v) => set('is_featured', v)} /> Highlight</label>
          <label className="flex items-center gap-2 text-sm"><Toggle on={b.is_active} label="Offer this bundle" onChange={(v) => set('is_active', v)} /> {b.is_active ? 'Offered' : 'Off'}</label>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <Button size="sm" onClick={save} busy={busy} disabled={!b.name.trim() || (!!b.id && !dirty)}>{b.id ? 'Save changes' : 'Create bundle'}</Button>
        {onCancel && <Button size="sm" variant="ghost" className="!text-white hover:!bg-white/10" onClick={onCancel}>Cancel</Button>}
        {b.id && <Button size="sm" variant="ghost" className="!text-white/70 hover:!bg-white/10" onClick={remove}>Delete</Button>}
        {b.id && <span className="text-xs text-white/50 ml-auto">{b.tokens} tokens for {formatMoney(b.price, b.currency)} · bought {b.sold ?? 0} time{b.sold === 1 ? '' : 's'}</span>}
      </div>
      {msg && <div className="mt-3"><Notice tone={msg.tone}>{msg.text}</Notice></div>}
    </li>
  );
}

export function BundlesTab() {
  const { items, error, reload } = useAdminList<Bundle>('/admin/bundles/');
  const [adding, setAdding] = useState(false);
  return (
    <div>
      <Heading note="What people can buy. They get the tokens straight away, the tokens expire 30 days later, and they buy another bundle when they run out. The KES price is what is charged; the USD price is what people outside Kenya see.">Token bundles</Heading>
      {error && <div className="mb-4"><Notice tone="error">{error}</Notice></div>}
      {!adding && <div className="mb-4"><Button size="sm" onClick={() => setAdding(true)}>New bundle</Button></div>}
      <ul className="space-y-3 list-none p-0">
        {adding && <BundleEditor bundle={blank()} onSaved={() => { setAdding(false); reload(); }} onDeleted={() => {}} onCancel={() => setAdding(false)} />}
        {items?.map((b) => <BundleEditor key={`${b.id}-${JSON.stringify(b)}`} bundle={b} onSaved={reload} onDeleted={reload} />)}
        {items && items.length === 0 && !adding && <li className="text-white/60 py-6 text-center">No bundles yet. Create the first one.</li>}
      </ul>
    </div>
  );
}
