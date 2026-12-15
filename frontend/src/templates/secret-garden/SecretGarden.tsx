import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Delete, RotateCcw } from 'lucide-react';
import { AudioDock, useCardAudio } from '../shared/audio';
import { RichText, isSafeUrl } from '../shared/RichText';
import { sfx } from '../shared/sfx';
import type { SecretGardenContent } from './content';

type Phase = 'lock' | 'bouquet' | 'story';
const BASE = '/films/garden';
const LETTER_AT = { x: 0.536, y: 0.29 };   // where the little letter sits in the 16:9 picture
const FILM_END = 9.3;

function rng(seed: number) {
  let a = seed;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ---------------------------------------------------------------- lock */

function Padlock({ open }: { open: boolean }) {
  return (
    <svg viewBox="0 0 120 140" className="h-[clamp(64px,12dvh,112px)] w-auto drop-shadow-[0_8px_10px_rgba(120,90,140,0.25)]" aria-hidden>
      <defs>
        <linearGradient id="sg-silver" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#FFFFFF" /><stop offset="0.5" stopColor="#D8D6E4" /><stop offset="1" stopColor="#A9A7BC" />
        </linearGradient>
      </defs>
      <motion.path d="M38 62 V40 a22 22 0 0 1 44 0 V62" fill="none" stroke="url(#sg-silver)" strokeWidth="9" strokeLinecap="round"
        animate={open ? { y: -14, rotate: -18 } : { y: 0, rotate: 0 }} style={{ transformOrigin: '38px 62px' }} transition={{ type: 'spring', stiffness: 160, damping: 12 }} />
      <path d="M60 128 C16 98 10 74 24 62 C36 52 54 60 60 72 C66 60 84 52 96 62 C110 74 104 98 60 128Z" fill="url(#sg-silver)" stroke="#9896AE" strokeWidth="1.5" />
      <circle cx="60" cy="86" r="7" fill="#8B88A5" /><path d="M57 90 H63 L65 104 H55Z" fill="#8B88A5" />
      <path d="M32 70 C36 64 44 62 50 66" stroke="#fff" strokeWidth="3" strokeLinecap="round" fill="none" opacity=".8" />
    </svg>
  );
}

function LockScreen({ c, onUnlock, onTouch }: { c: SecretGardenContent; onUnlock: () => void; onTouch: () => void }) {
  const pin = (c.pin || '').replace(/\D/g, '').slice(0, 6);
  const [digits, setDigits] = useState('');
  const [state, setState] = useState<'idle' | 'wrong' | 'ok'>('idle');
  const [misses, setMisses] = useState(0);
  // On the sample card (the design preview) the code is shown so visitors can explore
  const isSample = typeof window !== 'undefined' && window.location.pathname.startsWith('/demo/');

  const press = (d: string) => {
    onTouch();
    if (state !== 'idle' || digits.length >= pin.length) return;
    const next = digits + d;
    setDigits(next);
    if (next.length === pin.length) {
      if (next === pin) {
        setState('ok');
        window.setTimeout(onUnlock, 1100);
      } else {
        setState('wrong');
        setMisses((m) => m + 1);
        window.setTimeout(() => { setDigits(''); setState('idle'); }, 700);
      }
    }
  };
  const back = () => { if (state === 'idle') setDigits((d) => d.slice(0, -1)); };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (/^\d$/.test(e.key)) press(e.key);
      else if (e.key === 'Backspace') back();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <motion.div className="absolute inset-0 overflow-hidden flex items-center justify-center p-4"
      style={{ background: '#E9D9CF' }}
      exit={{ opacity: 0 }} transition={{ duration: 0.6 }}>
      <img src={`${BASE}/bouquet.jpg`} alt="" aria-hidden className="absolute inset-0 w-full h-full object-cover pointer-events-none" style={{ filter: 'blur(7px) saturate(1.05)', transform: 'scale(1.08)' }} />
      <div className="absolute inset-0 pointer-events-none" style={{ background: 'linear-gradient(180deg, rgba(250,238,232,.35) 0%, rgba(250,238,232,.15) 50%, rgba(250,238,232,.4) 100%)' }} />
      {[0, 1, 2, 3, 4].map((i) => (
        <motion.span key={i} className="absolute text-white/80 select-none" style={{ left: `${10 + i * 19}%`, top: `${8 + (i % 3) * 9}%`, fontSize: 14 + (i % 3) * 6 }}
          animate={{ y: [0, -12, 0], opacity: [0.4, 1, 0.4] }} transition={{ duration: 4 + i, repeat: Infinity, delay: i * 0.6 }} aria-hidden>{i % 2 ? '♡' : '✦'}</motion.span>
      ))}

      <div className="relative z-10 w-full max-w-[340px] max-h-full flex flex-col items-center rounded-[28px] px-6 py-[clamp(14px,3dvh,28px)] gap-[clamp(10px,2.2dvh,22px)]"
        style={{ background: 'rgba(252,244,238,.72)', backdropFilter: 'blur(16px)', WebkitBackdropFilter: 'blur(16px)', boxShadow: '0 24px 60px rgba(70,40,40,.28), inset 0 0 0 1px rgba(255,255,255,.6)' }}>
      <div className="flex flex-col items-center text-center">
        <Padlock open={state === 'ok'} />
        <p className="font-['Great_Vibes'] text-[clamp(26px,4.2dvh,34px)] leading-none text-[#5B4A63] mt-2">From: {c.sender}</p>
        <p className="font-['Great_Vibes'] text-[clamp(26px,4.2dvh,34px)] leading-none text-[#5B4A63] mt-1">For: {c.recipient}</p>
        <p className="font-hand text-xl text-[#8E7F99] mt-2">{c.lockLine}</p>
        <motion.div className="flex gap-3 mt-4 h-4" animate={state === 'wrong' ? { x: [0, -10, 10, -8, 8, 0] } : {}} transition={{ duration: 0.45 }} aria-label={`${digits.length} of ${pin.length} digits entered`}>
          {Array.from({ length: pin.length }, (_, i) => (
            <span key={i} className={`w-3.5 h-3.5 rounded-full border transition-colors ${i < digits.length ? (state === 'wrong' ? 'bg-[#D1556F] border-[#D1556F]' : state === 'ok' ? 'bg-[#5BAA84] border-[#5BAA84]' : 'bg-[#6B5A75] border-[#6B5A75]') : 'border-[#8E7F99] bg-transparent'}`} />
          ))}
        </motion.div>
        <p className="text-xs text-[#8E7F99] h-5 mt-2" role="status">
          {state === 'ok' ? 'Opening…' : state === 'wrong' ? 'Not quite, try again' : misses >= 2 && c.pinHint ? `Hint: ${c.pinHint}` : ''}
        </p>
        {isSample && state === 'idle' && (
          <p className="mt-1 rounded-full bg-white/80 px-4 py-1.5 text-sm font-semibold text-[#7A3B4A] shadow-sm">
            Sample code: <span className="tracking-[0.25em]">{pin}</span>
          </p>
        )}
      </div>

      <div className="grid grid-cols-3 gap-[clamp(6px,1.4dvh,12px)] w-full max-w-[290px]">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
          <button key={d} type="button" onClick={() => press(d)}
            className="h-[clamp(40px,6.4dvh,56px)] rounded-2xl bg-[#F4EBDD]/90 text-[#5B4A63] text-2xl font-['Cormorant_Garamond'] font-semibold shadow-[0_2px_0_rgba(140,120,150,0.25)] active:translate-y-px active:shadow-none">{d}</button>
        ))}
        <span />
        <button type="button" onClick={() => press('0')} className="h-[clamp(40px,6.4dvh,56px)] rounded-2xl bg-[#F4EBDD]/90 text-[#5B4A63] text-2xl font-['Cormorant_Garamond'] font-semibold shadow-[0_2px_0_rgba(140,120,150,0.25)] active:translate-y-px active:shadow-none">0</button>
        <button type="button" onClick={back} aria-label="Delete last digit" className="h-[clamp(40px,6.4dvh,56px)] rounded-2xl bg-[#F4EBDD]/60 text-[#5B4A63] grid place-items-center"><Delete className="w-5 h-5" /></button>
      </div>
      </div>
    </motion.div>
  );
}

/* ------------------------------------------------------------- bouquet */

function BouquetScene({ c, onDone }: { c: SecretGardenContent; onDone: () => void }) {
  const wrap = useRef<HTMLDivElement>(null);
  const vid = useRef<HTMLVideoElement>(null);
  const [view, setView] = useState({ w: 0, h: 0, vw: 0, vh: 0 });
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    const el = wrap.current; if (!el) return;
    const fit = () => {
      const vw = el.clientWidth, vh = el.clientHeight;
      const w = Math.min(Math.max(vw, (vh * 16) / 9), vw * 1.5);
      setView({ w, h: (w * 9) / 16, vw, vh });
    };
    fit(); const ro = new ResizeObserver(fit); ro.observe(el); return () => ro.disconnect();
  }, []);
  const left = Math.min(0, Math.max(view.vw - view.w, view.vw / 2 - 0.5 * view.w));
  const top = (view.vh - view.h) / 2;
  const mask = view.h < view.vh - 4 ? 'linear-gradient(to bottom, transparent, #000 14%, #000 86%, transparent)' : undefined;

  const tap = () => {
    if (playing) return;
    const v = vid.current; if (!v) return;
    setPlaying(true); v.currentTime = 0; void v.play().catch(() => undefined);
    let chimed = false; let raf = 0;
    const tick = () => {
      if (!chimed && v.currentTime >= 1.6) { chimed = true; sfx.chime(); }
      if (v.currentTime >= FILM_END || v.ended) { onDone(); return; }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    window.setTimeout(() => cancelAnimationFrame(raf), 15000);
  };

  return (
    <motion.div ref={wrap} className="absolute inset-0 overflow-hidden" style={{ background: '#CDBBAE' }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.8 }}>
      <img src={`${BASE}/bouquet.jpg`} alt="" aria-hidden className="absolute inset-0 w-full h-full object-cover scale-125 pointer-events-none" style={{ filter: 'blur(40px) brightness(.85) saturate(1.1)' }} />
      <div className="absolute" style={{ left, top, width: view.w, height: view.h, WebkitMaskImage: mask, maskImage: mask }}>
        <img src={`${BASE}/bouquet.jpg`} alt="" className="absolute inset-0 w-full h-full" />
        <video ref={vid} src={`${BASE}/letter.mp4`} muted playsInline preload="auto" disablePictureInPicture className="absolute inset-0 w-full h-full" style={{ opacity: playing ? 1 : 0, transition: 'opacity .2s' }} />
        {!playing && (
          <button type="button" aria-label="Take the letter" onClick={tap} className="absolute z-10 grid place-items-center rounded-full cursor-pointer"
            style={{ left: `${LETTER_AT.x * 100}%`, top: `${LETTER_AT.y * 100}%`, width: 96, height: 96, marginLeft: -48, marginTop: -48 }}>
            <motion.span className="absolute inset-0 rounded-full border-2 border-white" animate={{ opacity: [0.2, 0.95, 0.2], scale: [0.7, 1.25, 0.7] }} transition={{ duration: 2.2, repeat: Infinity }} style={{ boxShadow: '0 0 18px rgba(0,0,0,.25)' }} />
          </button>
        )}
      </div>
      {!playing && (
        <>
          <p className="absolute left-0 right-0 top-[6%] text-center pointer-events-none font-['Great_Vibes'] text-[38px] text-[#FFF6EC]" style={{ textShadow: '0 2px 4px rgba(40,20,20,.6), 0 2px 22px rgba(40,20,20,.7)' }}>For {c.recipient}</p>
          <motion.p className="absolute left-0 right-0 bottom-[7%] text-center pointer-events-none font-['Great_Vibes'] text-[32px] text-[#FFF6EC]" style={{ textShadow: '0 2px 4px rgba(40,20,20,.6), 0 2px 22px rgba(40,20,20,.7)' }} animate={{ opacity: [0.55, 1, 0.55] }} transition={{ duration: 2.2, repeat: Infinity }}>{c.envelopeHint || 'tap to open'}</motion.p>
        </>
      )}
    </motion.div>
  );
}

/* --------------------------------------------------------------- story */

function Petals() {
  const items = useMemo(() => { const r = rng(21); return Array.from({ length: 14 }, () => ({ x: r() * 100, d: r() * 8, dur: 9 + r() * 7, s: 10 + r() * 12 })); }, []);
  return (
    <div className="fixed inset-0 pointer-events-none overflow-hidden z-20" aria-hidden>
      {items.map((p, i) => (
        <motion.span key={i} className="absolute -top-6 rounded-[60%_40%_60%_40%] bg-[#F5B6C4]/80" style={{ left: `${p.x}%`, width: p.s, height: p.s * 1.25 }}
          animate={{ y: ['0vh', '108vh'], x: [0, 30, -20, 12], rotate: [0, 160, 320] }} transition={{ duration: p.dur, delay: p.d, repeat: Infinity, ease: 'linear' }} />
      ))}
    </div>
  );
}

function PolaroidStack({ photos }: { photos: { url: string; caption: string }[] }) {
  const [order, setOrder] = useState(() => photos.map((_, i) => i));
  const [flying, setFlying] = useState(false);
  const next = () => {
    if (flying || photos.length < 2) return;
    setFlying(true);
    window.setTimeout(() => { setOrder((o) => [...o.slice(1), o[0]]); setFlying(false); }, 380);
  };
  const tilt = [-3, 4, -6, 5, -2, 6];
  return (
    <div className="relative mx-auto w-[240px] h-[300px]">
      {order.slice(0, 4).map((idx, pos) => {
        const p = photos[idx];
        const top = pos === 0;
        return (
          <motion.button key={idx} type="button" onClick={top ? next : undefined} tabIndex={top ? 0 : -1} aria-label={top ? 'Next photo' : undefined}
            className="absolute inset-0 bg-[#FBF6EC] p-3 pb-10 shadow-[0_8px_18px_rgba(90,60,40,0.25)] text-left"
            style={{ zIndex: 10 - pos, rotate: tilt[(idx + pos) % tilt.length] }}
            animate={top && flying ? { x: 280, rotate: 24, opacity: 0 } : { x: 0, y: pos * -5, opacity: 1 }} transition={{ duration: 0.38 }}>
            <img src={p.url} alt={p.caption || `Photo ${idx + 1}`} className="w-full h-[210px] object-cover bg-[#eadfce]" draggable={false} />
            <span className="absolute left-3 right-3 bottom-2 font-hand text-xl text-[#6B5646] truncate">{p.caption}</span>
            <span className="absolute right-3 bottom-2 text-[10px] tracking-widest text-[#B7A38D]">{String(idx + 1).padStart(2, '0')}</span>
          </motion.button>
        );
      })}
      {photos.length > 1 && <p className="absolute -bottom-9 inset-x-0 text-center font-hand text-lg text-[#8A7461]">tap the photo for the next one</p>}
    </div>
  );
}

function Story({ c, onReplay }: { c: SecretGardenContent; onReplay: () => void }) {
  const photos = (c.photos || []).filter((p) => isSafeUrl(p.url));
  const reasons = (c.reasons || []).filter(Boolean);
  const reveal = { initial: { opacity: 0, y: 28 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true, margin: '-60px' }, transition: { duration: 0.7 } };
  return (
    <motion.div className="relative min-h-screen min-h-[100dvh] bg-[#F5EDE0] overflow-x-hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.8 }}>
      <Petals />

      <div className="relative z-10 max-w-md mx-auto px-6 pt-14 pb-24 space-y-20">
        <motion.section {...reveal} className="relative rounded-[3px] px-7 py-10 shadow-[0_18px_44px_rgba(90,60,40,0.28)]" style={{ backgroundImage: 'url(/papers/aged-paper.jpg)', backgroundSize: 'cover', backgroundPosition: 'center' }}>
          <p className="font-['Great_Vibes'] text-4xl text-[#7A3B4A] mb-5">{c.greeting}</p>
          <div className="space-y-4 font-['Cormorant_Garamond'] text-[21px] leading-[1.55] text-[#4A3B34]">
            {c.paragraphs.filter(Boolean).map((p, i) => <p key={i}><RichText text={p} strongClassName="font-bold" /></p>)}
          </div>
          <p className="font-['Cormorant_Garamond'] italic text-xl text-[#6B5646] mt-7">{c.closing}</p>
          <p className="font-['Great_Vibes'] text-4xl text-[#7A3B4A] mt-1">{c.signature}</p>
        </motion.section>

        {photos.length > 0 && (
          <motion.section {...reveal} className="pb-8">
            <h2 className="font-['Great_Vibes'] text-4xl text-center text-[#7A3B4A] mb-8">{c.photosTitle}</h2>
            <PolaroidStack photos={photos} />
          </motion.section>
        )}

        {reasons.length > 0 && (
          <section>
            <h2 className="font-['Great_Vibes'] text-4xl text-center text-[#7A3B4A] mb-8">{c.reasonsTitle}</h2>
            <ul className="space-y-4">
              {reasons.map((r, i) => (
                <motion.li key={i} initial={{ opacity: 0, x: i % 2 ? 30 : -30, rotate: 0 }} whileInView={{ opacity: 1, x: 0, rotate: i % 2 ? 1.6 : -1.6 }} viewport={{ once: true, margin: '-40px' }} transition={{ duration: 0.6 }}
                  className="relative bg-[#FFFDF8] border border-[#EADFCB] px-5 py-4 shadow-sm font-['Cormorant_Garamond'] text-xl text-[#4A3B34]">
                  <span className="absolute -top-2 left-6 w-14 h-4 bg-[#F5B6C4]/70 rotate-[-4deg]" aria-hidden />
                  <span className="inline-block w-2 h-2 rounded-full bg-[#C9788A] mr-3 align-middle" aria-hidden />
                  <RichText text={r} />
                </motion.li>
              ))}
            </ul>
          </section>
        )}

        <motion.section {...reveal} className="text-center">
          <img src={`${BASE}/bouquet.jpg`} alt="" className="w-full max-w-sm mx-auto rounded-[4px] shadow-[0_18px_44px_rgba(90,60,40,0.3)] aspect-[4/3] object-cover" style={{ objectPosition: '50% 40%' }} />
          <h2 className="font-['Great_Vibes'] text-5xl text-[#7A3B4A] mt-2">{c.finalTitle}</h2>
          <p className="font-['Cormorant_Garamond'] italic text-xl text-[#6B5646] mt-2">{c.finalLine}</p>
          <button type="button" onClick={onReplay} className="mt-8 inline-flex items-center gap-2 text-sm font-semibold text-[#8A7461] hover:text-[#5C4636]">
            <RotateCcw className="w-4 h-4" /> Read it again
          </button>
        </motion.section>
      </div>
    </motion.div>
  );
}

/* ---------------------------------------------------------------- root */

export default function SecretGarden({ content }: { content: SecretGardenContent }) {
  const hasPin = (content.pin || '').replace(/\D/g, '').length >= 3;
  const [phase, setPhase] = useState<Phase>(hasPin ? 'lock' : 'bouquet');
  const audio = useCardAudio();
  const startedRef = useRef(false);
  const touch = () => { if (!startedRef.current) { startedRef.current = true; audio.start(); } };

  // With no PIN the card starts on the first tap instead
  const [tapped, setTapped] = useState(hasPin);
  return (
    <div className="tpl-secret-garden relative w-full h-screen h-[100dvh] overflow-hidden" onClick={touch}>
      {!hasPin && !tapped && (
        <button type="button" onClick={() => { touch(); setTapped(true); }} className="absolute inset-0 z-50 grid place-items-center bg-[#F3E4DC] font-['Great_Vibes'] text-4xl text-[#7A3B4A]">
          Tap to begin
        </button>
      )}
      <AnimatePresence>
        {phase === 'lock' && <LockScreen key="lock" c={content} onTouch={touch} onUnlock={() => setPhase('bouquet')} />}
        {phase === 'bouquet' && tapped && <BouquetScene key="bq" c={content} onDone={() => setPhase('story')} />}
      </AnimatePresence>
      {phase === 'story' && (
        <div className="absolute inset-0 overflow-y-auto overscroll-contain">
          <Story c={content} onReplay={() => setPhase(hasPin ? 'lock' : 'bouquet')} />
        </div>
      )}
      <AudioDock variant="pastel" />
    </div>
  );
}
