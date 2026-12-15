import { useState } from 'react';
import { api } from '../../lib/api';
import { Button, Notice } from '../../components/ui';
import { Heading, Toggle, adminInput, panel, useAdminList } from './shared';

interface Row { id: number | null; days: number; token_cost: number; is_active: boolean; label?: string; card_count?: number; [k: string]: unknown }

const blank = (): Row => ({ id: null, days: 7, token_cost: 2, is_active: true });
const whole = (v: string) => Math.max(0, Math.floor(Number(v) || 0));

function RowEditor({ row, onSaved, onCancel }: { row: Row; onSaved: () => void; onCancel?: () => void }) {
  const [r, setR] = useState(row);
  const [msg, setMsg] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof Row>(k: K, v: Row[K]) => setR((cur) => ({ ...cur, [k]: v }));
  const dirty = JSON.stringify(r) !== JSON.stringify(row);
  const lab = 'block text-xs text-white/60 mb-1';

  const save = async () => {
    setBusy(true); setMsg(null);
    try {
      const body = { days: r.days, token_cost: r.token_cost, is_active: r.is_active };
      if (r.id) await api(`/admin/durations/${r.id}/`, { method: 'PATCH', body }); else await api('/admin/durations/', { method: 'POST', body });
      onSaved();
    } catch (e) { setMsg({ tone: 'error', text: (e as Error).message }); } finally { setBusy(false); }
  };
  const remove = async () => {
    if (!r.id || !window.confirm(`Remove "${r.label}"? Cards already using it keep their end date.`)) return;
    try { await api(`/admin/durations/${r.id}/`, { method: 'DELETE' }); onSaved(); }
    catch (e) { setMsg({ tone: 'error', text: (e as Error).message }); }
  };

  return (
    <li className={`${panel} p-4 ${r.is_active ? '' : 'opacity-70'}`}>
      <div className="flex flex-wrap items-end gap-4">
        <label><span className={lab}>Stays live for (days)</span><input type="number" min={1} className={`${adminInput} w-32`} value={r.days} onChange={(e) => set('days', whole(e.target.value))} /></label>
        <label><span className={lab}>Costs (tokens)</span><input type="number" min={0} className={`${adminInput} w-32`} value={r.token_cost} onChange={(e) => set('token_cost', whole(e.target.value))} /></label>
        <label className="flex items-center gap-2 text-sm pb-1.5"><Toggle on={r.is_active} label="Offer this length" onChange={(v) => set('is_active', v)} /> {r.is_active ? 'Offered' : 'Off'}</label>
        <div className="flex items-center gap-3 pb-0.5">
          <Button size="sm" onClick={save} busy={busy} disabled={r.days < 1 || (!!r.id && !dirty)}>{r.id ? 'Save' : 'Add length'}</Button>
          {onCancel && <Button size="sm" variant="ghost" className="!text-white hover:!bg-white/10" onClick={onCancel}>Cancel</Button>}
          {r.id && <Button size="sm" variant="ghost" className="!text-white/70 hover:!bg-white/10" onClick={remove}>Remove</Button>}
        </div>
        {r.id && <span className="text-xs text-white/50 ml-auto">Shown as "{r.label}" · used by {r.card_count ?? 0} card{r.card_count === 1 ? '' : 's'}</span>}
      </div>
      {msg && <div className="mt-3"><Notice tone={msg.tone}>{msg.text}</Notice></div>}
    </li>
  );
}

export function DurationsTab() {
  const { items, error, reload } = useAdminList<Row>('/admin/durations/');
  const [adding, setAdding] = useState(false);
  return (
    <div>
      <Heading note="How long a card stays open for the person who receives it, and what that costs in tokens. People pick one when they publish and can add more time later. It is charged on top of the design's own price (set that to 0 in Cards if you want time to be the only price). When time runs out the link stops opening until the owner renews it. Cards made before this existed never expire.">Card durations</Heading>
      {error && <div className="mb-4"><Notice tone="error">{error}</Notice></div>}
      {!adding && <div className="mb-4"><Button size="sm" onClick={() => setAdding(true)}>New length</Button></div>}
      <ul className="space-y-3 list-none p-0">
        {adding && <RowEditor row={blank()} onSaved={() => { setAdding(false); reload(); }} onCancel={() => setAdding(false)} />}
        {items?.map((d) => <RowEditor key={`${d.id}-${JSON.stringify(d)}`} row={d} onSaved={reload} />)}
        {items && items.length === 0 && !adding && <li className="text-white/60 py-6 text-center">No lengths yet, so new cards never run out. Add one to start charging for time.</li>}
      </ul>
    </div>
  );
}
