import { useMemo, useState } from 'react';
import { api } from '../../lib/api';
import { MUSIC_ICONS, MusicGlyph, type MusicIcon } from '../../templates/shared/MusicGlyph';
import { Notice } from '../../components/ui';
import { PACK_CATALOGUE } from '../../templates/packs';
import { Heading, Toggle, adminInput, panel, useAdminList } from './shared';

interface Row {
  key: string; name: string; category: string; extra_categories: string[]; price_kes: number; price_usd: string | null; is_active: boolean; is_new: boolean; sort_order: number;
  audio_enabled: boolean; default_track: number | null; default_track_title: string | null; default_music_youtube: string; default_music_icon: MusicIcon; card_count: number;
  [k: string]: unknown;
}
interface Track { id: number; title: string; mood: string; is_active: boolean; [k: string]: unknown }

export function CardsTab() {
  const { items, setItems, error, setError } = useAdminList<Row>('/admin/templates/');
  const { items: tracks } = useAdminList<Track>('/admin/tracks/');
  const { items: cats } = useAdminList<{ id: number; name: string; slug: string; [k: string]: unknown }>('/admin/categories/');
  const [q, setQ] = useState('');
  const [view, setView] = useState<'all' | 'hidden' | 'silent'>('all');
  const [saved, setSaved] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);

  const patch = async (row: Row, change: Partial<Row>) => {
    const before = row;
    setItems((cur) => cur!.map((r) => (r.key === row.key ? { ...r, ...change } : r)));
    setError(null);
    try {
      const next = await api<Row>(`/admin/templates/${row.key}/`, { method: 'PATCH', body: change });
      setItems((cur) => cur!.map((r) => (r.key === row.key ? { ...r, ...next } : r)));
      setSaved(row.name);
      window.setTimeout(() => setSaved((s) => (s === row.name ? null : s)), 1800);
    } catch (e) {
      setItems((cur) => cur!.map((r) => (r.key === row.key ? before : r)));
      setError((e as Error).message);
    }
  };

  // Cards that exist in this website's code but not in the catalogue yet (new card packs).
  const fresh = useMemo(() => PACK_CATALOGUE.filter((p) => items && !items.some((r) => r.key === p.key)), [items]);
  const syncNew = async () => {
    setSyncing(true); setError(null);
    try {
      const res = await api<{ created: string[]; problems: Record<string, unknown> }>('/admin/templates/sync/', { method: 'POST', body: { templates: fresh } });
      setItems(await api<Row[]>('/admin/templates/'));
      setSaved(`${res.created.length} new card${res.created.length === 1 ? '' : 's'}`);
      const bad = Object.keys(res.problems);
      if (bad.length) setError(`These could not be added, check their card.json: ${bad.join(', ')}`);
    } catch (e) { setError((e as Error).message); } finally { setSyncing(false); }
  };

  const shown = useMemo(() => (items || []).filter((r) =>
    (view === 'all' || (view === 'hidden' ? !r.is_active : !r.audio_enabled)) &&
    (!q.trim() || `${r.name} ${r.key} ${cats?.find((c) => c.slug === r.category)?.name ?? ''}`.toLowerCase().includes(q.trim().toLowerCase()))), [items, q, view]);

  if (!items) return <p className="text-white/60">{error || 'Loading the cards…'}</p>;
  const hidden = items.filter((r) => !r.is_active).length;
  const silent = items.filter((r) => !r.audio_enabled).length;

  return (
    <div>
      <Heading note="Hidden cards disappear from the Designs page and can't be picked for a new card. Cards people already made keep working.">Cards</Heading>
      <div className="flex flex-wrap items-center gap-3 mb-4">
        <input className={`${adminInput} w-64`} placeholder="Search cards" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search cards" />
        {([['all', `All ${items.length}`], ['hidden', `Hidden ${hidden}`], ['silent', `No sound ${silent}`]] as const).map(([k, label]) => (
          <button key={k} type="button" onClick={() => setView(k)} aria-pressed={view === k}
            className={`h-10 px-4 rounded-full text-sm font-semibold border ${view === k ? 'bg-[#F4C77E] text-[#0A0F1E] border-[#F4C77E]' : 'border-white/20 text-white/80 hover:border-white/50'}`}>{label}</button>
        ))}
        <span className="text-sm text-[#F4C77E] ml-auto min-h-5" aria-live="polite">{saved ? `Saved ${saved}` : ''}</span>
      </div>
      {error && <div className="mb-4"><Notice tone="error">{error}</Notice></div>}
      {fresh.length > 0 && (
        <div className={`${panel} p-4 mb-4 flex flex-wrap items-center gap-4 border-[#F4C77E]/60`}>
          <div className="min-w-0 flex-1">
            <p className="font-semibold">{fresh.length} new card{fresh.length === 1 ? '' : 's'} found in the website</p>
            <p className="text-sm text-white/60">{fresh.map((p) => p.name).join(', ')}. Adding puts {fresh.length === 1 ? 'it' : 'them'} in the catalogue at the price set in card.json. You can change the price or hide {fresh.length === 1 ? 'it' : 'them'} after.</p>
          </div>
          <button type="button" onClick={syncNew} disabled={syncing} className="h-10 px-5 rounded-full bg-[#F4C77E] text-[#0A0F1E] font-semibold text-sm disabled:opacity-60">{syncing ? 'Adding…' : `Add ${fresh.length === 1 ? 'it' : 'them'} to the catalogue`}</button>
        </div>
      )}

      <ul className="space-y-3 list-none p-0">
        {shown.map((r) => (
          <li key={r.key} className={`${panel} p-4 grid gap-4 lg:grid-cols-[minmax(0,1.3fr)_auto_minmax(0,1.6fr)] items-center ${r.is_active ? '' : 'opacity-60'}`}>
            <div className="min-w-0">
              <p className="font-serif-elegant italic font-semibold text-2xl leading-tight truncate">{r.name}</p>
              <p className="text-xs text-white/50 mt-0.5">{r.card_count} card{r.card_count === 1 ? '' : 's'} made</p>
              <label className="mt-2 flex items-center gap-2 text-xs text-white/60">Category
                <select className={`${adminInput} !h-8 !text-sm min-w-0 max-w-[11rem]`} aria-label={`Category for ${r.name}`} value={r.category} onChange={(e) => patch(r, { category: e.target.value })}>
                  <option value="">No category</option>
                  {(cats || []).map((c) => <option key={c.id} value={c.slug}>{c.name}</option>)}
                  {r.category && !(cats || []).some((c) => c.slug === r.category) && <option value={r.category}>{r.category}</option>}
                </select>
              </label>
              {(cats || []).filter((c) => c.slug !== r.category).length > 0 && (
                <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-white/60" role="group" aria-label={`Also show ${r.name} under`}>
                  <span>Also in</span>
                  {(cats || []).filter((c) => c.slug !== r.category).map((c) => {
                    const on = (r.extra_categories || []).includes(c.slug);
                    return (
                      <button key={c.id} type="button" aria-pressed={on}
                        onClick={() => patch(r, { extra_categories: on ? r.extra_categories.filter((s) => s !== c.slug) : [...(r.extra_categories || []), c.slug] })}
                        className={`h-7 px-2.5 rounded-full border text-xs font-semibold ${on ? 'bg-[#F4C77E] border-[#F4C77E] text-[#0A0F1E]' : 'border-white/25 text-white/70 hover:border-white/60'}`}>
                        {on ? '✓ ' : '+ '}{c.name}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="flex items-center gap-6">
              <label className="flex items-center gap-2 text-sm"><Toggle on={r.is_active} label={`Show ${r.name}`} onChange={(v) => patch(r, { is_active: v })} /> {r.is_active ? 'Shown' : 'Hidden'}</label>
              <label className="flex items-center gap-2 text-sm"><Toggle on={r.audio_enabled} label={`Sound for ${r.name}`} onChange={(v) => patch(r, { audio_enabled: v })} /> Sound {r.audio_enabled ? 'on' : 'off'}</label>
            </div>

            <div className={`flex flex-wrap items-center gap-3 ${r.audio_enabled ? '' : 'pointer-events-none opacity-35'}`} aria-hidden={!r.audio_enabled}>
              <select className={`${adminInput} min-w-0 flex-1 basis-40`} aria-label={`Default song for ${r.name}`} value={r.default_track ?? ''} disabled={!r.audio_enabled}
                onChange={(e) => patch(r, { default_track: e.target.value ? Number(e.target.value) : null })}>
                <option value="">No default song</option>
                {(tracks || []).map((t) => <option key={t.id} value={t.id}>{t.title}{t.is_active ? '' : ' (off)'}</option>)}
              </select>
              <input className={`${adminInput} min-w-0 flex-1 basis-full`} type="url" inputMode="url" placeholder="Or paste a YouTube link to play instead of a song" aria-label={`Default YouTube link for ${r.name}`}
                key={r.default_music_youtube} defaultValue={r.default_music_youtube} disabled={!r.audio_enabled}
                onBlur={(e) => { const v = e.target.value.trim(); if (v !== (r.default_music_youtube || '')) patch(r, { default_music_youtube: v }); }}
                onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }} />
              <div className="flex gap-1" role="radiogroup" aria-label={`Sound icon for ${r.name}`}>
                {MUSIC_ICONS.map((i) => (
                  <button key={i.id} type="button" role="radio" aria-checked={r.default_music_icon === i.id} aria-label={i.label} title={i.label} disabled={!r.audio_enabled}
                    onClick={() => patch(r, { default_music_icon: i.id })}
                    className={`h-10 w-10 grid place-items-center rounded-md border ${r.default_music_icon === i.id ? 'border-[#F4C77E] bg-[#F4C77E]/15 text-[#F4C77E]' : 'border-white/15 text-white/70 hover:border-white/40'}`}>
                    <MusicGlyph icon={i.id} playing={false} className="w-5 h-5" />
                  </button>
                ))}
              </div>
            </div>

            <div className="lg:col-span-3 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-white/70 -mt-1">
              <label className="flex items-center gap-2">Price KES
                <input type="number" min={0} max={1000000} className={`${adminInput} w-28`} defaultValue={r.price_kes} aria-label={`Price in KES for ${r.name}`}
                  onBlur={(e) => { const v = Math.max(0, Math.min(1000000, Math.floor(Number(e.target.value) || 0))); e.target.value = String(v); if (v !== r.price_kes) patch(r, { price_kes: v }); }} />
              </label>
              <label className="flex items-center gap-2">Price USD
                <input type="number" min={0} step="0.01" className={`${adminInput} w-24`} defaultValue={r.price_usd ?? ''} placeholder="auto" aria-label={`Price in US dollars for ${r.name}`}
                  onBlur={(e) => { const raw = e.target.value.trim(); if (raw !== (r.price_usd ?? '')) patch(r, { price_usd: raw === '' ? null : raw }); }} />
              </label>
              <span className="text-xs text-white/45">People in Kenya see KES. Everyone else sees USD (worked out from the rate in Settings unless you type one) and is charged the KES price.</span>
            </div>
          </li>
        ))}
        {shown.length === 0 && <li className="text-white/60 py-8 text-center">Nothing matches.</li>}
      </ul>
    </div>
  );
}

