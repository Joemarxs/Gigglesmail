import { useRef, useState } from 'react';
import { Loader2, Pause, Play, Upload, X } from 'lucide-react';
import { MUSIC_ICONS, MusicGlyph } from '../templates/shared/MusicGlyph';
import { parseYouTubeLink } from '../templates/shared/audio';
import { uploadMedia } from '../lib/api';
import type { MusicMode, MusicTrack } from '../lib/types';
import { VoiceRecorder } from './VoiceRecorder';

interface SoundPanelProps {
  tracks: MusicTrack[];
  musicTrack: number | null;
  customMusicUrl: string | null;
  customMusic: number | null;
  voiceUrl: string | null;
  voiceDelay: number;
  musicMode: MusicMode;
  musicYoutube: string;
  musicVolume: number;
  musicIcon: string;
  addonCosts: { voice_note: number; custom_music: number };
  paidItems: string[];
  onChange: (patch: Partial<{
    music_track: number | null; custom_music: number | null; custom_music_url: string | null;
    voice_note: number | null; voice_url: string | null; voice_delay_seconds: number;
    music_mode: MusicMode; music_youtube: string; music_volume: number; music_icon: string;
  }>) => void;
}

const MOOD: Record<string, string> = {
  romantic: 'Romantic', birthday: 'Birthday', upbeat: 'Upbeat', calm: 'Calm', playful: 'Playful', gospel: 'Gospel', wedding: 'Wedding', christmas: 'Christmas',
};

function CostTag({ tokens, paid }: { tokens: number; paid: boolean }) {
  if (tokens <= 0) return null;
  return <span className="text-xs font-semibold text-ink-faint">{paid ? 'paid' : `+${tokens} token${tokens > 1 ? 's' : ''}`}</span>;
}

export function SoundPanel(props: SoundPanelProps) {
  const { tracks, musicTrack, customMusic, customMusicUrl, voiceUrl, voiceDelay, musicMode, musicYoutube, musicVolume, musicIcon, addonCosts, paidItems, onChange } = props;
  const [playing, setPlaying] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const audio = useRef<HTMLAudioElement | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  // Cards saved before the music options existed keep working: a chosen track or song decides the tab.
  const mode: MusicMode = musicMode === 'auto' ? (customMusic ? 'upload' : musicTrack ? 'library' : 'auto') : musicMode;
  const yt = parseYouTubeLink(musicYoutube);

  const preview = (url: string) => {
    if (playing === url) { audio.current?.pause(); setPlaying(null); return; }
    audio.current?.pause();
    audio.current = new Audio(url);
    audio.current.volume = Math.min(1, musicVolume / 100);
    audio.current.onended = () => setPlaying(null);
    audio.current.play().then(() => setPlaying(url)).catch(() => setPlaying(null));
  };

  const pick = (next: MusicMode) => {
    audio.current?.pause(); setPlaying(null); setError(null);
    onChange({
      music_mode: next,
      ...(next !== 'library' ? { music_track: null } : {}),
      ...(next !== 'upload' ? { custom_music: null, custom_music_url: null } : {}),
    });
  };

  const uploadSong = async (file: File) => {
    setUploading(true);
    setError(null);
    try {
      const asset = await uploadMedia('music', file, file.name);
      onChange({ music_mode: 'upload', music_track: null, custom_music: asset.id, custom_music_url: asset.url });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setUploading(false);
    }
  };

  const TABS: { id: MusicMode; label: string }[] = [
    { id: 'auto', label: 'Default' }, { id: 'library', label: 'Library' }, { id: 'youtube', label: 'YouTube' },
    { id: 'upload', label: 'Upload' }, { id: 'none', label: 'No music' },
  ];
  const row = (active: boolean) =>
    `flex items-center gap-3 rounded-md border px-3 py-2.5 cursor-pointer transition-colors ${active ? 'border-post bg-post-tint' : 'border-airmail-line hover:border-ink/30'}`;

  return (
    <div className="space-y-4">
      <details open className="group rounded-lg border border-airmail-line bg-white">
        <summary className="flex items-center justify-between cursor-pointer list-none px-5 py-4 font-display text-lg font-bold">
          Music
          <span className="text-ink-faint text-sm font-normal group-open:hidden">Show</span>
          <span className="text-ink-faint text-sm font-normal hidden group-open:inline">Hide</span>
        </summary>
        <div className="px-5 pb-5 space-y-4">
          <p className="text-xs text-ink-faint">Starts when they open the card. They can pause it and change the volume.</p>
          <div role="tablist" aria-label="Music source" className="flex flex-wrap gap-1.5">
            {TABS.map((t) => (
              <button key={t.id} type="button" role="tab" aria-selected={mode === t.id} onClick={() => pick(t.id)}
                className={`rounded-full px-3.5 py-1.5 text-sm font-semibold border transition-colors ${mode === t.id ? 'bg-post text-white border-post' : 'border-airmail-line hover:border-ink/30'}`}>
                {t.label}
              </button>
            ))}
          </div>

          {mode === 'auto' && <p className="text-sm text-ink-soft">Christmas designs play a festive tune by default. Every other design stays quiet apart from its sound effects. Pick another tab to add music.</p>}
          {mode === 'none' && <p className="text-sm text-ink-soft">The card will be silent, apart from a voice note if you add one.</p>}

          {mode === 'library' && (
            <div className="space-y-2" role="radiogroup" aria-label="Library tracks">
              {tracks.map((t) => (
                <label key={t.id} className={row(musicTrack === t.id)}>
                  <input type="radio" name="music" className="accent-[#1F3FA0]" checked={musicTrack === t.id}
                    onChange={() => onChange({ music_mode: 'library', music_track: t.id, custom_music: null, custom_music_url: null })} />
                  <span className="flex-1 min-w-0">
                    <span className="block text-sm font-medium truncate">{t.title}</span>
                    <span className="block text-xs text-ink-faint">{MOOD[t.mood] || t.mood}</span>
                  </span>
                  <CostTag tokens={t.token_cost} paid={paidItems.includes(`track:${t.id}`)} />
                  <button type="button" onClick={(e) => { e.preventDefault(); preview(t.url); }}
                    className="p-2 rounded-full hover:bg-white" aria-label={playing === t.url ? `Pause ${t.title}` : `Listen to ${t.title}`}>
                    {playing === t.url ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                  </button>
                </label>
              ))}
            </div>
          )}

          {mode === 'youtube' && (
            <div className="space-y-1.5">
              <label htmlFor="yt-link" className="block text-sm font-semibold">YouTube link</label>
              <input id="yt-link" type="url" inputMode="url" value={musicYoutube} placeholder="https://www.youtube.com/watch?v=…"
                onChange={(e) => onChange({ music_mode: 'youtube', music_youtube: e.target.value })}
                className="w-full rounded-md border border-airmail-line px-3 py-2.5 text-sm focus:border-post outline-none" />
              {musicYoutube.trim() && !yt && <p className="text-xs text-stamp font-medium">That doesn't look like a YouTube link.</p>}
              {yt && <p className="text-xs text-ink-faint">Found the video. Add <code>?t=45</code> to start at 45 seconds. A small player shows when they open the music controls, and some videos don't allow playing on other sites.</p>}
            </div>
          )}

          {mode === 'upload' && (
            <div className="space-y-2">
              <div className={row(!!customMusic)} onClick={() => !customMusic && fileInput.current?.click()}>
                <span className="flex-1 min-w-0">
                  <span className="block text-sm font-medium">Your own song</span>
                  <span className="block text-xs text-ink-faint">MP3 or M4A, up to 15 MB. Only upload music you have the right to share.</span>
                </span>
                <CostTag tokens={addonCosts.custom_music} paid={paidItems.includes('custom_music')} />
              </div>
              {customMusic && customMusicUrl && (
                <div className="flex items-center gap-2 pl-2">
                  <audio src={customMusicUrl} controls className="h-9 flex-1 min-w-0" />
                  <button type="button" onClick={() => onChange({ custom_music: null, custom_music_url: null })} className="p-2 rounded-md text-stamp hover:bg-stamp-tint" aria-label="Remove your song">
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}
              <input ref={fileInput} type="file" accept="audio/mpeg,audio/mp4,audio/x-m4a,audio/aac,audio/ogg,.mp3,.m4a" hidden
                onChange={(e) => { const f = e.target.files?.[0]; if (f) uploadSong(f); e.target.value = ''; }} />
              <button type="button" onClick={() => fileInput.current?.click()} disabled={uploading}
                className="inline-flex items-center gap-2 text-sm font-semibold text-post hover:underline disabled:opacity-50 pt-1">
                {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                {uploading ? 'Uploading…' : customMusic ? 'Replace your song' : 'Upload a song'}
              </button>
              {error && <p className="text-xs text-stamp font-medium">{error}</p>}
            </div>
          )}

          {mode !== 'none' && (
            <>
              <div className="space-y-1.5 pt-1">
                <label htmlFor="music-volume" className="block text-sm font-semibold">Starting volume: {musicVolume}%</label>
                <input id="music-volume" type="range" min={0} max={100} step={5} value={musicVolume} className="w-full accent-[#1F3FA0]"
                  onChange={(e) => onChange({ music_volume: Number(e.target.value) })} />
              </div>
              <fieldset className="space-y-1.5">
                <legend className="text-sm font-semibold">Music button</legend>
                <div className="flex gap-2">
                  {MUSIC_ICONS.map((ic) => (
                    <button key={ic.id} type="button" onClick={() => onChange({ music_icon: ic.id })} aria-pressed={musicIcon === ic.id}
                      className={`flex-1 rounded-md border px-2 py-3 flex flex-col items-center gap-1.5 text-xs font-semibold transition-colors ${musicIcon === ic.id ? 'border-post bg-post-tint' : 'border-airmail-line hover:border-ink/30'}`}>
                      <span className="grid place-items-center w-14 h-14 text-[#722F37]"><MusicGlyph icon={ic.id} playing={false} className="w-14 h-14" /></span>
                      {ic.label}
                    </button>
                  ))}
                </div>
              </fieldset>
            </>
          )}
        </div>
      </details>

      <details open className="group rounded-lg border border-airmail-line bg-white">
        <summary className="flex items-center justify-between cursor-pointer list-none px-5 py-4 font-display text-lg font-bold">
          <span className="flex items-center gap-3">Voice note <CostTag tokens={addonCosts.voice_note} paid={paidItems.includes('voice_note')} /></span>
          <span className="text-ink-faint text-sm font-normal group-open:hidden">Show</span>
          <span className="text-ink-faint text-sm font-normal hidden group-open:inline">Hide</span>
        </summary>
        <div className="px-5 pb-5 space-y-4">
          <p className="text-xs text-ink-faint">Plays over the music, softly ducking it, a few seconds after they open the card.</p>
          <VoiceRecorder currentUrl={voiceUrl}
            onUploaded={(id, url) => onChange({ voice_note: id, voice_url: url })}
            onRemove={() => onChange({ voice_note: null, voice_url: null })} />
          {voiceUrl && (
            <div className="space-y-1.5">
              <label htmlFor="voice-delay" className="block text-sm font-semibold">Starts {voiceDelay} second{voiceDelay === 1 ? '' : 's'} after opening</label>
              <input id="voice-delay" type="range" min={0} max={15} value={voiceDelay} className="w-full accent-[#1F3FA0]"
                onChange={(e) => onChange({ voice_delay_seconds: Number(e.target.value) })} />
            </div>
          )}
        </div>
      </details>
    </div>
  );
}
