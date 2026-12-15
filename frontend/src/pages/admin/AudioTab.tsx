import { useRef, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import { api } from '../../lib/api';
import { Button, Notice } from '../../components/ui';
import { Heading, Toggle, adminInput, panel, useAdminList } from './shared';

interface Track { id: number; title: string; artist: string; mood: string; is_active: boolean; sort_order: number; license_note: string; url: string; [k: string]: unknown }

const MOODS = ['romantic', 'birthday', 'upbeat', 'calm', 'playful', 'gospel', 'wedding', 'christmas'];

export function AudioTab() {
  const { items, setItems, error, setError, reload } = useAdminList<Track>('/admin/tracks/');
  const [playing, setPlaying] = useState<number | null>(null);
  const audio = useRef<HTMLAudioElement | null>(null);
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(false);

  const play = (t: Track) => {
    audio.current?.pause();
    if (playing === t.id) { setPlaying(null); return; }
    audio.current = new Audio(t.url);
    audio.current.onended = () => setPlaying(null);
    audio.current.play().then(() => setPlaying(t.id)).catch(() => setPlaying(null));
  };
  const patch = async (t: Track, change: Partial<Track>) => {
    setItems((cur) => cur!.map((x) => (x.id === t.id ? { ...x, ...change } : x)));
    setError(null);
    try { await api(`/admin/tracks/${t.id}/`, { method: 'PATCH', body: change }); }
    catch (e) { setItems((cur) => cur!.map((x) => (x.id === t.id ? t : x))); setError((e as Error).message); }
  };
  const add = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setBusy(true); setError(null);
    try {
      await api('/admin/tracks/', { method: 'POST', form: new FormData(e.currentTarget) });
      setAdding(false); reload();
    } catch (err) { setError((err as Error).message); } finally { setBusy(false); }
  };

  return (
    <div>
      <Heading note="Songs people can pick for their cards. They are included in the card's price.">Audio</Heading>
      {error && <div className="mb-4"><Notice tone="error">{error}</Notice></div>}

      <div className="flex items-center justify-between mb-3">
        <p className="font-semibold">Songs</p>
        <Button size="sm" variant="outline" className="!text-white !border-white/40 hover:!bg-white/10" onClick={() => setAdding((a) => !a)}>{adding ? 'Cancel' : 'Add a song'}</Button>
      </div>

      {adding && (
        <form onSubmit={add} className={`${panel} p-4 mb-4 grid gap-3 sm:grid-cols-2`}>
          <input name="title" required maxLength={80} placeholder="Title" className={adminInput} aria-label="Title" />
          <input name="artist" maxLength={80} placeholder="Artist" className={adminInput} aria-label="Artist" />
          <select name="mood" className={adminInput} defaultValue="romantic" aria-label="Mood">{MOODS.map((m) => <option key={m} value={m}>{m}</option>)}</select>
          <input name="license_note" maxLength={200} placeholder="Where it's licensed from (you must be allowed to share it)" className={`${adminInput} sm:col-span-2`} aria-label="License note" />
          <input name="file" type="file" required accept="audio/*,.mp3,.m4a,.ogg,.aac,.wav" className="text-sm sm:col-span-2" aria-label="Audio file" />
          <div className="sm:col-span-2"><Button type="submit" busy={busy}>Upload song</Button></div>
        </form>
      )}

      {!items ? <p className="text-white/60">Loading the songs…</p> : (
        <ul className="space-y-2 list-none p-0">
          {items.map((t) => (
            <li key={t.id} className={`${panel} px-4 py-3 flex flex-wrap items-center gap-x-5 gap-y-2 ${t.is_active ? '' : 'opacity-55'}`}>
              <button type="button" onClick={() => play(t)} aria-label={playing === t.id ? `Pause ${t.title}` : `Play ${t.title}`}
                className="h-10 w-10 grid place-items-center rounded-full border border-white/20 hover:border-[#F4C77E] hover:text-[#F4C77E]">
                {playing === t.id ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              </button>
              <div className="min-w-0 flex-1 basis-48">
                <p className="font-semibold truncate">{t.title}</p>
                <p className="text-xs text-white/50 capitalize">{t.artist ? `${t.artist} · ` : ''}{t.mood}</p>
              </div>
              <label className="flex items-center gap-2 text-sm"><Toggle on={t.is_active} label={`Offer ${t.title}`} onChange={(v) => patch(t, { is_active: v })} /> {t.is_active ? 'Offered' : 'Off'}</label>
            </li>
          ))}
          {items.length === 0 && <li className="text-white/60 py-6 text-center">No songs yet. Add one to get started.</li>}
        </ul>
      )}
    </div>
  );
}
