import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AudioDock, useCardAudio } from '../shared/audio';
import { Confetti } from '../shared/Confetti';
import { RichText } from '../shared/RichText';
import { sfx } from '../shared/sfx';
import type { ChristmasFilmContent } from './content';

/** The six shots, in order. `len` is how many seconds of each clip we use. */
const BASE = '/films/christmas';
const RATE = 1.4;                                   // footage plays a little faster so the gift is never far away
const LEN = [6.6, 4.4, 4.4, 5.2, 4.2, 10];          // seconds of footage per shot (before RATE)
const LAST = LEN.length - 1;
const FADE = 1.0; // seconds of cross-dissolve between shots
const GOLD = ['#F6D98B', '#E9B95A', '#FFF3CF', '#D9A441'];

type Caption = { key: string; kicker?: string; text: string; big?: boolean } | null;

export default function ChristmasFilm({ content }: { content: ChristmasFilmContent }) {
  const audio = useCardAudio();
  const [phase, setPhase] = useState<'gate' | 'film' | 'letter'>('gate');
  const [idx, setIdx] = useState(0);
  const [caption, setCaption] = useState<Caption>(null);
  const [ready, setReady] = useState(false);
  const [sparkle, setSparkle] = useState(0);
  const [opening, setOpening] = useState(false);
  const vids = useRef<(HTMLVideoElement | null)[]>([]);
  const lines = (content.storyLines || []).filter(Boolean);
  const capRef = useRef<(i: number, t: number) => Caption>(() => null);

  const captionAt = useCallback((i: number, t: number): Caption => {
    if (i === 0 && t > 1.0 && t < 5.4) return { key: 'c0', kicker: content.kicker, text: content.recipient, big: true };
    if (i === 1 && t > 0.4 && t < 3.8 && lines[0]) return { key: 'c1', text: lines[0] };
    if (i === 2 && t > 0.4 && t < 3.8 && lines[1]) return { key: 'c2', text: lines[1] };
    if (i === 3 && t > 0.7 && t < 4.4 && lines[2]) return { key: 'c3', text: lines[2] };
    return null;
  }, [content.kicker, content.recipient, lines]);
  capRef.current = captionAt;

  // first video can paint its frame as soon as it has data
  useEffect(() => {
    const v = vids.current[0];
    if (!v) return;
    const ok = () => setReady(true);
    if (v.readyState >= 2) ok(); else v.addEventListener('loadeddata', ok, { once: true });
    return () => v.removeEventListener('loadeddata', ok);
  }, []);

  // play the current shot, keep the timeline moving
  useEffect(() => {
    if (phase === 'gate') return;
    const v = vids.current[idx];
    if (!v) return;
    v.currentTime = 0; v.playbackRate = idx === LAST ? 1 : RATE;
    void v.play().catch(() => undefined);
    // stop earlier shots once the dissolve has covered them
    const stop = window.setTimeout(() => vids.current.forEach((o, k) => { if (o && k < idx) o.pause(); }), FADE * 1000 + 200);
    let raf = 0;
    const tick = () => {
      const t = v.currentTime;
      if (phase === 'film') setCaption(capRef.current(idx, t));
      if (idx < LAST && (t >= LEN[idx] - FADE || v.ended)) {
        const next = vids.current[idx + 1];
        if (!next || next.readyState >= 2) { setIdx(idx + 1); return; }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); window.clearTimeout(stop); };
  }, [phase, idx]);

  const begin = () => {
    audio.start(); sfx.chime();
    setIdx(0); setPhase('film');
  };
  const skip = () => { setCaption(null); setIdx(LAST); };
  const open = () => {
    if (opening || idx !== LAST) return;
    setOpening(true); sfx.chime(); setSparkle((s) => s + 1); window.setTimeout(() => sfx.pop(), 250);
    window.setTimeout(() => { setPhase('letter'); setOpening(false); }, 1400);
  };
  const again = () => {
    vids.current.forEach((o) => o?.pause());
    setPhase('film'); setCaption(null); setIdx(0);
  };

  return (
    <div className="relative w-full h-screen h-[100dvh] overflow-hidden grid place-items-center" style={{ background: '#0a0705' }}>
      {/* on wide screens the film sits in a column, so the sides carry its colours instead of plain black */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none" aria-hidden>
        {LEN.map((_, i) => (
          <img key={i} src={`${BASE}/shot${i + 1}.jpg`} alt="" className="absolute inset-0 w-full h-full object-cover scale-125"
            style={{ filter: 'blur(48px) brightness(0.55) saturate(1.2)', opacity: i === (phase === 'gate' ? 0 : idx) ? 1 : 0, transition: `opacity ${FADE * 1.5}s ease-in-out` }} />
        ))}
      </div>
      <div className="relative h-full max-w-full overflow-hidden sm:rounded-2xl sm:shadow-[0_30px_90px_rgba(0,0,0,.6)]" style={{ aspectRatio: '9 / 16' }}>
        {LEN.map((_, i) => (
          <video
            key={i}
            ref={(el) => { vids.current[i] = el; }}
            src={`${BASE}/shot${i + 1}.mp4`} poster={`${BASE}/shot${i + 1}.jpg`}
            muted playsInline preload="auto" loop={i === LAST} disablePictureInPicture
            className="absolute inset-0 w-full h-full object-cover"
            style={{ zIndex: i, opacity: phase === 'gate' ? (i === 0 ? 1 : 0) : i <= idx ? 1 : 0, transition: `opacity ${FADE}s ease-in-out` }}
          />
        ))}
        {/* film finish */}
        <div className="absolute inset-0 pointer-events-none z-[20]" style={{ background: 'radial-gradient(ellipse at 50% 45%, rgba(0,0,0,0) 55%, rgba(0,0,0,0.5) 100%)' }} />

        {/* progress */}
        {phase === 'film' && (
          <div className="absolute top-3 left-4 right-20 z-[30] flex gap-1.5">
            {LEN.map((_, i) => <span key={i} className="h-[3px] flex-1 rounded-full" style={{ background: i <= idx ? 'rgba(255,243,207,0.9)' : 'rgba(255,243,207,0.28)', transition: 'background .6s' }} />)}
          </div>
        )}
        {phase === 'film' && idx < LAST && (
          <button onClick={skip} className="absolute top-6 right-4 z-[30] text-[12px] font-semibold text-[#FFF3CF] rounded-full px-3 py-1.5 bg-black/35 backdrop-blur">Skip</button>
        )}

        {/* captions */}
        <div className="absolute left-0 right-0 top-[11%] z-[25] px-8 text-center pointer-events-none">
          <AnimatePresence mode="wait">
            {phase === 'film' && caption && (
              <motion.div key={caption.key} initial={{ opacity: 0, y: 10, filter: 'blur(6px)' }} animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }} exit={{ opacity: 0, filter: 'blur(6px)' }} transition={{ duration: 0.9 }}>
                {caption.kicker && <p className="font-['Cormorant_Garamond'] italic text-[22px] text-[#FFF3CF]" style={{ textShadow: '0 2px 18px rgba(0,0,0,.7)' }}>{caption.kicker}</p>}
                <p className={`font-['Great_Vibes'] text-[#FFF3CF] ${caption.big ? 'text-[64px] leading-[1.05]' : 'text-[44px] leading-[1.1]'}`} style={{ textShadow: '0 3px 24px rgba(0,0,0,.75)' }}>{caption.text}</p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* the last frame waits for a tap */}
        {phase === 'film' && idx === LAST && (
          <button onClick={open} aria-label="Open your gift" className="absolute inset-0 z-[26] cursor-pointer">
            <motion.span initial={{ opacity: 0 }} animate={{ opacity: opening ? 0 : 1 }} transition={{ delay: opening ? 0 : 1.2, duration: 1 }}
              className="absolute left-1/2 -translate-x-1/2 top-[64%] font-['Cormorant_Garamond'] italic text-[22px] text-[#FFF3CF]" style={{ textShadow: '0 2px 16px rgba(0,0,0,.8)' }}>
              {content.openHint}
            </motion.span>
            <motion.span className="absolute left-[55%] top-[84%] -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#F6D98B]" style={{ width: 90, height: 90 }}
              initial={{ opacity: 0 }} animate={opening ? { opacity: 0 } : { opacity: [0, 0.9, 0], scale: [0.7, 1.5, 1.8] }} transition={opening ? {} : { delay: 1.4, duration: 2.2, repeat: Infinity }} />
          </button>
        )}
        {sparkle > 0 && <div key={sparkle} className="absolute inset-0 z-[27] pointer-events-none"><Confetti colors={GOLD} count={60} x={55} y={84} /></div>}
        {opening && <motion.div className="absolute inset-0 z-[28] pointer-events-none" style={{ background: 'radial-gradient(circle at 55% 84%, rgba(255,226,150,.85), rgba(255,226,150,0) 60%)' }} initial={{ opacity: 0 }} animate={{ opacity: [0, 1, 0.7] }} transition={{ duration: 1.3 }} />}

        {/* title gate */}
        <AnimatePresence>
          {phase === 'gate' && (
            <motion.div className="absolute inset-0 z-[40] flex flex-col items-center justify-center text-center px-8" style={{ background: 'linear-gradient(180deg, rgba(6,10,26,.45), rgba(6,10,26,.2) 45%, rgba(6,10,26,.65))' }} exit={{ opacity: 0 }} transition={{ duration: 0.9 }}>
              <motion.p initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3, duration: 1 }} className="font-['Cormorant_Garamond'] italic text-[24px] text-[#FFF3CF]" style={{ textShadow: '0 2px 18px rgba(0,0,0,.7)' }}>{content.kicker}</motion.p>
              <motion.h1 initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.7, duration: 1 }} className="font-['Great_Vibes'] text-[#FFF3CF] text-[76px] leading-[1.05]" style={{ textShadow: '0 3px 26px rgba(0,0,0,.75)' }}>{content.recipient}</motion.h1>
              <motion.p initial={{ opacity: 0 }} animate={{ opacity: 0.9 }} transition={{ delay: 1.1, duration: 1 }} className="font-['Cormorant_Garamond'] text-[18px] text-[#FFF3CF]/90 mt-1">from {content.sender}</motion.p>
              <motion.button initial={{ opacity: 0 }} animate={{ opacity: ready ? 1 : 0.4 }} transition={{ delay: 1.5, duration: 0.8 }} onClick={begin} disabled={!ready}
                className="mt-12 rounded-full px-9 py-3 text-[15px] font-semibold tracking-wide text-[#2A1A0C]" style={{ background: 'linear-gradient(180deg,#F8E2A0,#D9A441)', boxShadow: '0 10px 30px rgba(0,0,0,.45)' }}>
                {content.startLabel || 'Play'}
              </motion.button>
              <p className="absolute bottom-10 text-[12px] text-[#FFF3CF]/70">Sound on for the full story</p>
            </motion.div>
          )}
        </AnimatePresence>

        {/* the message */}
        <AnimatePresence>
          {phase === 'letter' && (
            <motion.div className="absolute inset-0 z-[40] overflow-y-auto overscroll-contain" style={{ background: 'rgba(8,5,3,.62)', backdropFilter: 'blur(6px)' }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.9 }}>
              <div className="min-h-full px-5 py-12 flex items-center">
                <motion.div initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4, duration: 1, ease: [0.2, 0.7, 0.2, 1] }}
                  className="w-full rounded-[18px] px-7 py-9" style={{ background: 'linear-gradient(180deg,#FBF5E6,#F3EAD3)', boxShadow: '0 30px 70px rgba(0,0,0,.55), inset 0 0 0 1px rgba(184,138,60,.35)' }}>
                  <h2 className="font-['Great_Vibes'] text-[#8A5A1E] text-[46px] leading-[1.1]">{content.greeting}</h2>
                  <div className="mt-4 space-y-4 font-['Cormorant_Garamond'] text-[#3A2A1A] text-[21px] leading-[1.5]">
                    {(content.paragraphs || []).filter(Boolean).map((p, i) => <p key={i}><RichText text={p} /></p>)}
                  </div>
                  <p className="font-['Cormorant_Garamond'] italic text-[#6B5640] text-[20px] mt-6">{content.closing}</p>
                  <p className="font-['Great_Vibes'] text-[#8A5A1E] text-[40px] leading-none">{content.signature}</p>
                  <button onClick={again} className="mt-7 text-[13px] font-semibold text-[#8A5A1E] underline underline-offset-4">Watch again</button>
                </motion.div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      <AudioDock variant="gold" />
    </div>
  );
}
