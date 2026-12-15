import { useState } from 'react';
import { ArrowDown, ArrowUp } from 'lucide-react';
import { api } from '../../lib/api';
import { Button, Notice } from '../../components/ui';
import { Heading, Toggle, adminInput, panel, useAdminList } from './shared';

interface Row { id: number; name: string; slug: string; sort_order: number; is_active: boolean; card_count: number; [k: string]: unknown }

export function CategoriesTab() {
  const { items, setItems, error, setError, reload } = useAdminList<Row>('/admin/categories/');
  const [name, setName] = useState('');
  const [adding, setAdding] = useState(false);
  const [saved, setSaved] = useState('');
  const flash = (text: string) => { setSaved(text); window.setTimeout(() => setSaved((s) => (s === text ? '' : s)), 1800); };

  const add = async () => {
    if (!name.trim()) return;
    setAdding(true); setError(null);
    try { await api('/admin/categories/', { method: 'POST', body: { name } }); setName(''); await reload(); flash('Category added'); }
    catch (e) { setError((e as Error).message); } finally { setAdding(false); }
  };
  const patch = async (row: Row, change: Partial<Row>) => {
    setError(null);
    const before = items;
    setItems((cur) => cur!.map((r) => (r.id === row.id ? { ...r, ...change } : r)));
    try { const next = await api<Row>(`/admin/categories/${row.id}/`, { method: 'PATCH', body: change }); setItems((cur) => cur!.map((r) => (r.id === row.id ? next : r))); flash('Saved'); }
    catch (e) { setItems(before); setError((e as Error).message); }
  };
  const remove = async (row: Row) => {
    const note = row.card_count ? ` Its ${row.card_count} card${row.card_count === 1 ? '' : 's'} will have no category until you pick another one (they still show under All).` : '';
    if (!window.confirm(`Delete "${row.name}"?${note}`)) return;
    setError(null);
    try { await api(`/admin/categories/${row.id}/`, { method: 'DELETE' }); await reload(); flash('Deleted'); }
    catch (e) { setError((e as Error).message); }
  };
  const move = async (i: number, by: -1 | 1) => {
    const list = [...(items || [])]; const j = i + by;
    if (j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j], list[i]];
    setItems(list); setError(null);
    try { setItems(await api<Row[]>('/admin/categories/order/', { method: 'POST', body: { ids: list.map((r) => r.id) } })); }
    catch (e) { setError((e as Error).message); reload(); }
  };

  if (!items) return <p className="text-white/60">{error || 'Loading the categories…'}</p>;
  return (
    <div>
      <Heading note="These are the buttons on the Designs page, in this order. A button only appears once it has a card in it. Pick each card's category in the Cards tab.">Categories</Heading>
      <div className="flex flex-wrap items-center gap-3 mb-4">
        <input className={`${adminInput} w-64`} placeholder="New category, e.g. Baby shower" value={name} maxLength={40} aria-label="New category name"
          onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') add(); }} />
        <Button size="sm" onClick={add} busy={adding} disabled={!name.trim()}>Add category</Button>
        <span className="text-sm text-[#F4C77E] ml-auto min-h-5" aria-live="polite">{saved}</span>
      </div>
      {error && <div className="mb-4"><Notice tone="error">{error}</Notice></div>}
      <ul className="space-y-2 list-none p-0">
        {items.map((r, i) => (
          <li key={r.id} className={`${panel} p-3 flex flex-wrap items-center gap-3 ${r.is_active ? '' : 'opacity-60'}`}>
            <div className="flex flex-col">
              <button type="button" aria-label={`Move ${r.name} up`} disabled={i === 0} onClick={() => move(i, -1)} className="h-5 w-8 grid place-items-center text-white/60 hover:text-white disabled:opacity-25"><ArrowUp className="w-4 h-4" /></button>
              <button type="button" aria-label={`Move ${r.name} down`} disabled={i === items.length - 1} onClick={() => move(i, 1)} className="h-5 w-8 grid place-items-center text-white/60 hover:text-white disabled:opacity-25"><ArrowDown className="w-4 h-4" /></button>
            </div>
            <input className={`${adminInput} flex-1 min-w-[10rem] max-w-xs`} defaultValue={r.name} maxLength={40} aria-label={`Name of ${r.name}`}
              onBlur={(e) => { const v = e.target.value.trim(); if (!v) { e.target.value = r.name; return; } if (v !== r.name) patch(r, { name: v }); }}
              onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }} />
            <span className="text-xs text-white/50">{r.card_count} card{r.card_count === 1 ? '' : 's'}</span>
            <label className="flex items-center gap-2 text-sm ml-auto"><Toggle on={r.is_active} label={`Show ${r.name} on the Designs page`} onChange={(v) => patch(r, { is_active: v })} /> {r.is_active ? 'Shown' : 'Hidden'}</label>
            <Button size="sm" variant="ghost" className="!text-white/70 hover:!bg-white/10" onClick={() => remove(r)}>Delete</Button>
          </li>
        ))}
        {items.length === 0 && <li className="text-white/60 py-8 text-center">No categories yet. Add the first one above.</li>}
      </ul>
    </div>
  );
}
