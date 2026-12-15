import { useState } from 'react';
import { api } from '../../lib/api';
import { Button, Notice } from '../../components/ui';
import { Heading, Toggle, adminInput, panel, useAdminList } from './shared';

interface Row { id: number; days: number; label: string; price_kes: number; is_default: boolean; is_active: boolean; card_count: number; [k: string]: unknown }

const whole = (v: string, max: number) => Math.max(0, Math.min(max, Math.floor(Number(v) || 0)));

export function DurationsTab() {
  const { items, error, setError, reload } = useAdminList<Row>('/admin/durations/');
  const [days, setDays] = useState('7');
  const [price, setPrice] = useState('0');
  const [busy, setBusy] = useState(false);

  const patch = async (r: Row, body: Partial<Row>) => {
    setError(null);
    try { await api(`/admin/durations/${r.id}/`, { method: 'PATCH', body }); reload(); } catch (e) { setError((e as Error).message); reload(); }
  };
  const add = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setError(null);
    try { await api('/admin/durations/', { method: 'POST', body: { days: whole(days, 3650), price_kes: whole(price, 1000000) } }); reload(); }
    catch (err) { setError((err as Error).message); } finally { setBusy(false); }
  };
  const remove = async (r: Row) => {
    if (!window.confirm(`Remove "${r.label}"? Cards already sent with it keep their date.`)) return;
    try { await api(`/admin/durations/${r.id}/`, { method: 'DELETE' }); reload(); } catch (e) { setError((e as Error).message); }
  };

  return (
    <div>
      <Heading note="How long a card stays open once it is sent. After that its link stops working and the owner can pay to bring it back. The price is added to the design's price (0 means it is included). The pre-selected length is what people get if they don't choose.">Durations</Heading>
      {error && <div className="mb-4"><Notice tone="error">{error}</Notice></div>}
      <form onSubmit={add} className={`${panel} p-4 mb-5 flex flex-wrap items-end gap-4`}>
        <label className="text-sm"><span className="block text-xs text-white/60 mb-1">Days</span>
          <input type="number" min={1} max={3650} className={`${adminInput} w-28`} value={days} onChange={(e) => setDays(e.target.value)} /></label>
        <label className="text-sm"><span className="block text-xs text-white/60 mb-1">Adds (KES)</span>
          <input type="number" min={0} className={`${adminInput} w-28`} value={price} onChange={(e) => setPrice(e.target.value)} /></label>
        <Button type="submit" size="sm" busy={busy}>Add length</Button>
        <span className="text-xs text-white/45">For example 3, 14, 30 or 365 days. It is shown as 3 days, 2 weeks, 1 month, 1 year.</span>
      </form>
      {!items ? <p className="text-white/60">Loading…</p> : (
        <ul className="space-y-2 list-none p-0">
          {items.map((r) => (
            <li key={r.id} className={`${panel} px-4 py-3 flex flex-wrap items-center gap-x-6 gap-y-2 ${r.is_active ? '' : 'opacity-55'}`}>
              <div className="basis-28"><p className="font-semibold">{r.label}</p><p className="text-xs text-white/50">{r.days} days · {r.card_count} card{r.card_count === 1 ? '' : 's'}</p></div>
              <label className="flex items-center gap-2 text-sm text-white/70">Adds KES
                <input type="number" min={0} className={`${adminInput} w-28`} defaultValue={r.price_kes} aria-label={`Extra KES for ${r.label}`}
                  onBlur={(e) => { const v = whole(e.target.value, 1000000); e.target.value = String(v); if (v !== r.price_kes) void patch(r, { price_kes: v }); }} />
              </label>
              <label className="flex items-center gap-2 text-sm"><input type="radio" name="default-length" checked={r.is_default} onChange={() => patch(r, { is_default: true })} /> Pre-selected</label>
              <label className="flex items-center gap-2 text-sm"><Toggle on={r.is_active} label={`Offer ${r.label}`} onChange={(v) => patch(r, { is_active: v })} /> {r.is_active ? 'Offered' : 'Off'}</label>
              <button type="button" onClick={() => remove(r)} className="ml-auto text-sm text-[#ff8a80] hover:underline">Remove</button>
            </li>
          ))}
          {items.length === 0 && <li className="text-white/60 py-6 text-center">No lengths yet. Cards then stay open for the number of days in Settings.</li>}
        </ul>
      )}
    </div>
  );
}
