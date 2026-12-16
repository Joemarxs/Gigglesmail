import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Minus, Mic, Pause, Play, Plus, Volume2, VolumeX } from 'lucide-react';
import { MusicGlyph, type MusicIcon } from './MusicGlyph';

/**
 * One audio engine for every template.
 * - Background music (a file or a YouTube link) starts on the recipient's first tap.
 * - The recipient can pause it and change the volume from the small music button.
 * - A voice note plays a few seconds after opening, with the music ducked underneath it.
 */
export interface YouTubeSource { id: string; start: number }

interface CardAudioApi {
  start: () => void;
  started: boolean;
  hasMusic: boolean;
  hasVoice: boolean;
  musicUrl: string | null;
  voiceUrl: string | null;
  musicOn: boolean;
  voicePlaying: boolean;
  volume: number;
  icon: MusicIcon;
  panelOpen: boolean;
  setPanelOpen: (open: boolean) => void;
  setVolume: (v: number) => void;
  toggleMusic: () => void;
  playVoice: () => void;
  /** True when the music is a YouTube link (there is no file to play yourself) */
  isYoutube: boolean;
  /** For cards that mix the music themselves (the radio): 0 pauses a YouTube song, anything above plays it at that share of the volume */
  setLevel: (level: number) => void;
}

const noop = () => {};
const CardAudioContext = createContext<CardAudioApi>({
  start: noop, started: false, hasMusic: false, hasVoice: false, musicUrl: null, voiceUrl: null, musicOn: false, voicePlaying: false,
  volume: 60, icon: 'speaker', panelOpen: false, setPanelOpen: noop, setVolume: noop, toggleMusic: noop, playVoice: noop, isYoutube: false, setLevel: noop,
});

export const useCardAudio = () => useContext(CardAudioContext);

const DUCK = 0.2;

export function parseYouTubeLink(link?: string | null): YouTubeSource | null {
  const raw = (link || '').trim();
  if (!raw) return null;
  try {
    const u = new URL(raw.startsWith('http') ? raw : `https://${raw}`);
    const host = u.hostname.replace(/^www\.|^m\.|^music\./, '');
    let id = '';
    if (host === 'youtu.be') id = u.pathname.slice(1).split('/')[0];
    else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
      if (u.pathname === '/watch') id = u.searchParams.get('v') || '';
      else { const m = u.pathname.match(/^\/(embed|shorts|live|v)\/([\w-]{11})/); if (m) id = m[2]; }
    }
    if (!/^[\w-]{11}$/.test(id)) return null;
    const t = u.searchParams.get('t') || u.searchParams.get('start') || '0';
    const start = /^\d+$/.test(t) ? Number(t) : 0;
    return { id, start };
  } catch { return null; }
}

function fade(audio: HTMLAudioElement, to: number, ms = 600) {
  const from = audio.volume;
  const steps = 12;
  let i = 0;
  const id = window.setInterval(() => {
    i += 1;
    audio.volume = Math.max(0, Math.min(1, from + ((to - from) * i) / steps));
    if (i >= steps) window.clearInterval(id);
  }, ms / steps);
}

interface ProviderProps {
  musicUrl?: string | null;
  youtube?: YouTubeSource | null;
  volume?: number;
  icon?: string;
  voiceUrl?: string | null;
  voiceDelay?: number;
  children: React.ReactNode;
}

export function CardAudioProvider({ musicUrl, youtube, volume: startVolume = 60, icon = 'speaker', voiceUrl, voiceDelay = 2, children }: ProviderProps) {
  const musicRef = useRef<HTMLAudioElement | null>(null);
  const voiceRef = useRef<HTMLAudioElement | null>(null);
  const ytRef = useRef<HTMLIFrameElement | null>(null);
  const timerRef = useRef<number>();
  const duckRef = useRef(1);
  const levelRef = useRef(1);
  const [started, setStarted] = useState(false);
  const [musicOn, setMusicOn] = useState(false);
  const [voicePlaying, setVoicePlaying] = useState(false);
  const [volume, setVolumeState] = useState(Math.min(100, Math.max(0, startVolume)));
  const [panelOpen, setPanelOpen] = useState(false);
  const volRef = useRef(volume);
  volRef.current = volume;

  useEffect(() => { setVolumeState(Math.min(100, Math.max(0, startVolume))); }, [startVolume]);

  const ytCommand = useCallback((func: string, args: unknown[] = []) => {
    ytRef.current?.contentWindow?.postMessage(JSON.stringify({ event: 'command', func, args }), 'https://www.youtube-nocookie.com');
  }, []);
  const applyVolume = useCallback((animateFile = false) => {
    const v = (volRef.current / 100) * duckRef.current * levelRef.current;
    const a = musicRef.current;
    if (a) { if (animateFile) fade(a, v, 500); else a.volume = Math.min(1, Math.max(0, v)); }
    ytCommand('setVolume', [Math.round(v * 100)]);
  }, [ytCommand]);

  useEffect(() => {
    if (!musicUrl) return;
    const audio = new Audio(musicUrl);
    audio.loop = true;
    audio.preload = 'auto';
    audio.volume = (volRef.current / 100) * duckRef.current;
    musicRef.current = audio;
    return () => {
      audio.pause();
      audio.src = '';
      musicRef.current = null;
    };
  }, [musicUrl]);

  useEffect(() => { applyVolume(); }, [volume, applyVolume]);

  useEffect(() => {
    if (!voiceUrl) return;
    const audio = new Audio(voiceUrl);
    audio.preload = 'auto';
    const onPlay = () => { setVoicePlaying(true); duckRef.current = DUCK; applyVolume(true); };
    const onEnd = () => { setVoicePlaying(false); duckRef.current = 1; applyVolume(true); };
    audio.addEventListener('play', onPlay);
    audio.addEventListener('ended', onEnd);
    audio.addEventListener('pause', onEnd);
    voiceRef.current = audio;
    return () => {
      audio.pause();
      audio.removeEventListener('play', onPlay);
      audio.removeEventListener('ended', onEnd);
      audio.removeEventListener('pause', onEnd);
      audio.src = '';
      voiceRef.current = null;
    };
  }, [voiceUrl, applyVolume]);

  useEffect(() => () => window.clearTimeout(timerRef.current), []);

  const start = useCallback(() => {
    if (started) return;
    setStarted(true);
    const music = musicRef.current;
    if (music) {
      music.volume = (volRef.current / 100) * duckRef.current;
      music.play().then(() => setMusicOn(true)).catch(() => setMusicOn(false));
    }
    if (youtube) setMusicOn(true); // the player below starts itself once the tap has rendered it
    const voice = voiceRef.current;
    if (voice) {
      // Unlock the element inside this tap so iOS lets us play it after the delay.
      voice.muted = true;
      voice.play().then(() => {
        voice.pause();
        voice.currentTime = 0;
        voice.muted = false;
      }).catch(() => { voice.muted = false; });
      timerRef.current = window.setTimeout(() => {
        voice.currentTime = 0;
        voice.play().catch(() => {});
      }, Math.max(0.4, voiceDelay) * 1000);
    }
  }, [started, voiceDelay, youtube]);

  const toggleMusic = useCallback(() => {
    if (youtube) {
      setMusicOn((on) => { ytCommand(on ? 'pauseVideo' : 'playVideo'); return !on; });
      return;
    }
    const music = musicRef.current;
    if (!music) return;
    if (music.paused) {
      music.play().then(() => setMusicOn(true)).catch(() => {});
    } else {
      music.pause();
      setMusicOn(false);
    }
  }, [youtube, ytCommand]);

  const setLevel = useCallback((level: number) => {
    const next = Math.min(1, Math.max(0, level)), before = levelRef.current;
    levelRef.current = next;
    applyVolume();
    if (youtube) { if (next === 0 && before > 0) ytCommand('pauseVideo'); else if (next > 0 && before === 0) ytCommand('playVideo'); }
  }, [applyVolume, youtube, ytCommand]);

  const setVolume = useCallback((v: number) => setVolumeState(Math.min(100, Math.max(0, Math.round(v)))), []);

  const playVoice = useCallback(() => {
    const voice = voiceRef.current;
    if (!voice) return;
    if (!voice.paused) {
      voice.pause();
      return;
    }
    voice.currentTime = 0;
    voice.play().catch(() => {});
  }, []);

  const api = useMemo<CardAudioApi>(() => ({
    start, started, hasMusic: !!musicUrl || !!youtube, hasVoice: !!voiceUrl, musicUrl: musicUrl || null, voiceUrl: voiceUrl || null, musicOn, voicePlaying, volume,
    icon: (['speaker', 'cassette', 'note'].includes(icon) ? icon : 'speaker') as MusicIcon,
    panelOpen, setPanelOpen, setVolume, toggleMusic, playVoice, isYoutube: !!youtube, setLevel,
  }), [start, started, musicUrl, youtube, voiceUrl, musicOn, voicePlaying, volume, icon, panelOpen, setVolume, toggleMusic, playVoice, setLevel]);

  return (
    <CardAudioContext.Provider value={api}>
      {children}
      {started && youtube && (
        // The player is never shown: it sits off-screen and only supplies the sound.
        <iframe
          ref={ytRef}
          title="Music"
          width={200}
          height={113}
          allow="autoplay; encrypted-media"
          referrerPolicy="strict-origin-when-cross-origin"
          onLoad={() => { window.setTimeout(() => applyVolume(), 600); window.setTimeout(() => applyVolume(), 1800); }}
          src={`https://www.youtube-nocookie.com/embed/${youtube.id}?autoplay=1&playsinline=1&loop=1&playlist=${youtube.id}&controls=0&rel=0&modestbranding=1&enablejsapi=1${youtube.start ? `&start=${youtube.start}` : ''}`}
          className="fixed z-[70] rounded-xl overflow-hidden border border-white/40 shadow-xl"
          style={{ left: -400, top: 0, opacity: 0, pointerEvents: 'none' }}
        />
      )}
    </CardAudioContext.Provider>
  );
}

/* ------------------------------------------------------------------ dock */

type DockVariant = 'gold' | 'velvet' | 'candy' | 'pastel';

const DOCK_STYLES: Record<DockVariant, { wrap: string; button: string; active: string; ring: string }> = {
  // Golden Hour: burgundy discs, top right (as in the original card)
  gold: {
    wrap: 'top-4 right-4 sm:top-6 sm:right-6 flex-row',
    button: 'w-10 h-10 sm:w-12 sm:h-12 bg-[#722F37] text-[#FFF8F0] shadow-lg hover:bg-[#8B3A44]',
    active: '',
    ring: 'border-[#C9A96E]',
  },
  // Velvet Rose: gold medallions, bottom right
  velvet: {
    wrap: 'bottom-6 right-6 flex-col-reverse',
    button: 'w-12 h-12 text-[#2a0a14] shadow-[0_4px_16px_rgba(201,168,76,0.4)] bg-[linear-gradient(135deg,#c9a84c,#e8d48b,#c9a84c)] focus-visible:ring-2 focus-visible:ring-[#c9a84c] focus-visible:ring-offset-2 focus-visible:ring-offset-[#1a0610]',
    active: '',
    ring: 'border-[#c9a84c]/50',
  },
  // Confetti Parade: frosted white pills, top right
  candy: {
    wrap: 'top-6 right-6 flex-row',
    button: 'w-12 h-12 bg-white/80 backdrop-blur-sm shadow-lg border border-[#FEC8D8] text-[#FF6B6B] hover:bg-[#FFF8E7]',
    active: '',
    ring: 'border-[#FFB5A7]',
  },
  // Purrfect Question: white bubbles with pink rim, top right
  pastel: {
    wrap: 'top-4 right-4 flex-row',
    button: 'w-12 h-12 bg-white shadow-lg shadow-pink-200/50 border-2 border-pastel-pink text-pastel-hotpink',
    active: 'bg-pastel-pink/10',
    ring: 'border-pastel-hotpink',
  },
};

export function AudioDock({ variant, visible = true }: { variant: DockVariant; visible?: boolean }) {
  const { started, hasMusic, hasVoice, musicOn, voicePlaying, volume, icon, panelOpen, setPanelOpen, setVolume, toggleMusic, playVoice } = useCardAudio();
  const s = DOCK_STYLES[variant];
  const show = visible && started && (hasMusic || hasVoice);
  const bottom = s.wrap.includes('bottom-');
  const box = useRef<HTMLDivElement>(null);
  const [picture, setPicture] = useState(false);

  useEffect(() => {
    if (!panelOpen) return;
    const away = (e: PointerEvent) => { if (box.current && !box.current.contains(e.target as Node)) setPanelOpen(false); };
    document.addEventListener('pointerdown', away);
    return () => document.removeEventListener('pointerdown', away);
  }, [panelOpen, setPanelOpen]);

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          ref={box}
          className={`fixed z-50 flex gap-3 ${s.wrap}`}
          initial={{ opacity: 0, scale: 0.6 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.6 }}
          transition={{ delay: 0.6, duration: 0.4 }}
        >
          {hasVoice && (
            <motion.button
              type="button"
              onClick={playVoice}
              whileHover={{ scale: 1.08 }}
              whileTap={{ scale: 0.92 }}
              className={`relative rounded-full flex items-center justify-center transition-colors ${s.button} ${voicePlaying ? s.active : ''}`}
              aria-label={voicePlaying ? 'Stop voice note' : 'Play voice note'}
              title={voicePlaying ? 'Stop voice note' : 'Play voice note'}
            >
              <Mic className="w-5 h-5" />
              {voicePlaying && (
                <motion.span
                  className={`absolute inset-0 rounded-full border-2 ${s.ring}`}
                  animate={{ scale: [1, 1.45], opacity: [0.8, 0] }}
                  transition={{ duration: 1.3, repeat: Infinity }}
                />
              )}
            </motion.button>
          )}
          {hasMusic && (
            <div className="relative">
              <motion.button
                type="button"
                onClick={() => setPanelOpen(!panelOpen)}
                whileHover={{ scale: 1.08 }}
                whileTap={{ scale: 0.92 }}
                className={`relative rounded-full flex items-center justify-center transition-colors ${s.button} ${picture ? '!bg-transparent !shadow-none !border-transparent hover:!bg-transparent' : ''} ${musicOn ? s.active : ''}`}
                aria-label="Music controls"
                aria-expanded={panelOpen}
                title="Music"
              >
                <MusicGlyph icon={icon} playing={musicOn} onPicture={setPicture} className={picture ? 'w-[130%] h-[130%] max-w-none shrink-0' : 'w-6 h-6'} />
                {musicOn && (
                  <motion.span
                    className={`absolute inset-0 rounded-full border-2 ${s.ring}`}
                    animate={{ scale: [1, 1.4], opacity: [0.6, 0] }}
                    transition={{ duration: 2, repeat: Infinity }}
                  />
                )}
              </motion.button>
              <AnimatePresence>
                {panelOpen && (
                  <motion.div
                    role="group"
                    aria-label="Music controls"
                    initial={{ opacity: 0, y: bottom ? 8 : -8, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: bottom ? 8 : -8, scale: 0.95 }}
                    transition={{ duration: 0.18 }}
                    className={`absolute right-0 ${bottom ? 'bottom-full mb-3' : 'top-full mt-3'} w-[232px] rounded-2xl bg-white/95 backdrop-blur-md p-3 shadow-2xl text-[#2B2430] border border-black/5`}
                  >
                    <div className="flex items-center gap-2">
                      <button type="button" onClick={toggleMusic} className="w-10 h-10 shrink-0 rounded-full bg-[#2B2430] text-white grid place-items-center" aria-label={musicOn ? 'Pause music' : 'Play music'}>
                        {musicOn ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
                      </button>
                      <button type="button" onClick={() => setVolume(volume - 10)} className="w-8 h-8 shrink-0 rounded-full hover:bg-black/5 grid place-items-center" aria-label="Volume down"><Minus className="w-4 h-4" /></button>
                      <input type="range" min={0} max={100} value={volume} onChange={(e) => setVolume(Number(e.target.value))} aria-label="Volume" className="flex-1 min-w-0 accent-[#2B2430]" />
                      <button type="button" onClick={() => setVolume(volume + 10)} className="w-8 h-8 shrink-0 rounded-full hover:bg-black/5 grid place-items-center" aria-label="Volume up"><Plus className="w-4 h-4" /></button>
                    </div>
                    <p className="mt-2 flex items-center gap-1.5 text-xs text-[#6B5E70]">
                      {volume === 0 ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                      {musicOn ? 'Playing' : 'Paused'} · volume {volume}%
                    </p>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
