import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { KeyboardEvent, PointerEvent as RPointerEvent } from 'react';
import { motion } from 'framer-motion';
import { AudioDock, useCardAudio } from '@/templates/shared/audio';
import { RichText, isSafeUrl } from '@/templates/shared/RichText';

/** Same names as the "key" of every field in card.json. */
interface Content {
  recipient: string; sender: string; year: string; sealHint: string;
  heading: string; paragraphs: string[];
  memoriesTitle: string; photos: { url: string; caption: string }[];
  wishesTitle: string; wishes: string[];
  closing: string; signature: string; ps: string;
}

// Pictures live in public/pack/new-year-midnight/.
const P = '/pack/new-year-midnight/';
const CLOCK = { w: 1184, h: 1305, hubX: 592, hubY: 656, R: 385 };          // clock picture, in its own pixels
const HOUR = { w: 405, h: 1158, px: 202, py: 1032 };                       // hour hand and where it pivots
const MIN = { w: 145, h: 1305, px: 73, py: 1124 };
const CAP = 90;
const KITTEN = { sw: 2170, sh: 1218, aw: 1248, ah: 1328 };                 // asleep and awake pictures
const BENCH = 805;                                                         // y of the mantel top in the room picture
const START = 90, END = 360;                                               // minute-hand angle: 11:15 to 12:00
const GOLD = 'linear-gradient(180deg,#fff3c4 0%,#f6d27a 45%,#d9a13a 100%)';

type Kind = 'gold' | 'pink';
interface Ev { t: number; k: Kind; x: number; y: number; s: number; d?: number }
interface Conf { k: 'c_gold' | 'c_hearts'; s: number; drift: number; ox: number; oy: number; flip?: boolean }
type Live = { id: number; ev: Ev } | { id: number; conf: Conf };

/** The show after midnight: when each firework goes up, where (fractions of the screen) and how big. */
const SHOW: Ev[] = [
  { t: 700, k: 'gold', x: 0.5, y: 0.2, s: 0.95 },
  { t: 1250, k: 'pink', x: 0.2, y: 0.3, s: 0.7 },
  { t: 1700, k: 'gold', x: 0.8, y: 0.25, s: 0.68 },
  { t: 2800, k: 'pink', x: 0.74, y: 0.13, s: 0.72 },
  { t: 3400, k: 'gold', x: 0.27, y: 0.16, s: 0.72 },
  { t: 4300, k: 'pink', x: 0.5, y: 0.22, s: 1.2, d: 1 },
];
const AMBIENT: Kind[] = ['gold', 'pink', 'gold', 'pink'];
const TEASERS = [{ at: 0.28, x: 0.18, y: 0.2, k: 'gold' as Kind }, { at: 0.55, x: 0.82, y: 0.17, k: 'pink' as Kind }, { at: 0.8, x: 0.2, y: 0.3, k: 'gold' as Kind }];

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

export default function AlmostMidnight({ content }: { content: Content }) {
  const audio = useCardAudio();
  const root = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const timers = useRef<number[]>([]);
  const idc = useRef(0);
  const touched = useRef(false);
  const aRef = useRef(START);
  const drag = useRef<{ last: number; moved: number } | null>(null);
  const fired = useRef<Set<number>>(new Set());
  const done = useRef(false);
  const actx = useRef<AudioContext | null>(null);
  const lastMin = useRef(Math.round(START / 6));
  const reduced = useRef(false);
  const [size, setSize] = useState({ w: 390, h: 780 });
  const [a, setA] = useState(START);
  const [smooth, setSmooth] = useState(false);
  const [used, setUsed] = useState(false);
  const [phase, setPhase] = useState<'idle' | 'midnight' | 'read'>('idle');
  const [awake, setAwake] = useState(false);
  const [clockGone, setClockGone] = useState(false);
  const [flash, setFlash] = useState(0);
  const [hero, setHero] = useState(false);
  const [letter, setLetter] = useState(false);
  const [zoom, setZoom] = useState<{ url: string; caption: string } | null>(null);
  const [live, setLive] = useState<Live[]>([]);

  useLayoutEffect(() => {
    const el = root.current; if (!el) return;
    const read = () => setSize({ w: el.clientWidth || window.innerWidth, h: el.clientHeight || window.innerHeight });
    read();
    const ro = new ResizeObserver(read); ro.observe(el);
    return () => ro.disconnect();
  }, []);
  useEffect(() => {
    reduced.current = !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    return () => { timers.current.forEach((t) => window.clearTimeout(t)); try { actx.current?.close(); } catch { /* ignore */ } };
  }, []);
  const later = useCallback((fn: () => void, ms: number) => { timers.current.push(window.setTimeout(fn, ms)); }, []);

  // ---- Layout: where the mantel, the clock and the kitten go ----
  const { w, h } = size;
  const portrait = w / h < 0.85;
  const g = (() => {
    const iw = portrait ? 740 : 2576, ih = 1449;
    const sc = Math.max(w / iw, h / ih);
    const benchY = (h - ih * sc) / 2 + BENCH * sc;
    const Wc = Math.min(w * 0.9, h * 0.4, 460), kc = Wc / CLOCK.w, Hc = CLOCK.h * kc;
    const cLeft = (w - Wc) / 2, cTop = benchY + 4 - Hc;
    const hubX = cLeft + CLOCK.hubX * kc, hubY = cTop + CLOCK.hubY * kc;
    const Wk = Math.min(w * 0.82, h * 0.42, 520), Hk = Wk * KITTEN.sh / KITTEN.sw;
    const kBottom = h * 0.94;
    const Wa = Wk * 0.9, Ha = Wa * KITTEN.ah / KITTEN.aw;
    return { benchY, Wc, kc, Hc, cLeft, cTop, hubX, hubY, Wk, Hk, kBottom, Wa, Ha, base: Math.min(w * 1.05, h * 0.74) };
  })();

  // ---- Little sounds, made in the browser so there is nothing to load ----
  const ensureAudio = () => {
    try {
      if (!actx.current) { const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext; if (AC) actx.current = new AC(); }
      if (actx.current?.state === 'suspended') void actx.current.resume();
    } catch { /* no sound is fine */ }
  };
  const tick = () => {
    const c = actx.current; if (!c) return;
    try {
      const t = c.currentTime, o = c.createOscillator(), gn = c.createGain();
      o.type = 'square'; o.frequency.setValueAtTime(1900, t); o.frequency.exponentialRampToValueAtTime(900, t + 0.025);
      gn.gain.setValueAtTime(0.0001, t); gn.gain.exponentialRampToValueAtTime(0.03, t + 0.003); gn.gain.exponentialRampToValueAtTime(0.0001, t + 0.035);
      o.connect(gn); gn.connect(c.destination); o.start(t); o.stop(t + 0.05);
    } catch { /* ignore */ }
  };
  const bell = () => {
    const c = actx.current; if (!c) return;
    try {
      const t = c.currentTime;
      [[1, 0.26, 3.4], [2.76, 0.13, 2.4], [5.4, 0.08, 1.6], [8.93, 0.04, 1.0]].forEach(([m, v, d]) => {
        const o = c.createOscillator(), gn = c.createGain();
        o.type = 'sine'; o.frequency.value = 392 * m;
        gn.gain.setValueAtTime(0.0001, t); gn.gain.exponentialRampToValueAtTime(v, t + 0.01); gn.gain.exponentialRampToValueAtTime(0.0001, t + d);
        o.connect(gn); gn.connect(c.destination); o.start(t); o.stop(t + d + 0.05);
      });
    } catch { /* ignore */ }
  };

  // ---- Fireworks and confetti ----
  const push = useCallback((item: Live, life: number) => {
    setLive((l) => [...l.slice(-9), item]);
    later(() => setLive((l) => l.filter((x) => x.id !== item.id)), life);
  }, [later]);
  const launch = useCallback((ev: Ev) => push({ id: ++idc.current, ev }, 4200), [push]);
  const confetti = useCallback((conf: Conf) => push({ id: ++idc.current, conf }, 3400), [push]);

  // ---- Midnight ----
  const midnight = () => {
    if (done.current) return;
    done.current = true;
    ensureAudio(); bell(); audio.start();
    try { navigator.vibrate?.([30, 50, 30, 50, 90]); } catch { /* ignore */ }
    setPhase('midnight'); setSmooth(true); aRef.current = END; setA(END); setFlash((n) => n + 1);
    const kx = size.w / 2, ky = g.kBottom - g.Ha * 0.7;
    later(() => { setAwake(true); confetti({ k: 'c_gold', s: 2.5, drift: 0.2, ox: kx + size.w * 0.12, oy: ky }); confetti({ k: 'c_gold', s: 2.2, drift: 0.24, ox: kx + size.w * 0.42, oy: ky }); }, 450);
    later(() => { confetti({ k: 'c_hearts', s: 2.7, drift: 0.26, ox: kx + size.w * 0.12, oy: ky }); confetti({ k: 'c_hearts', s: 2.4, drift: 0.3, ox: kx + size.w * 0.42, oy: ky }); }, 1250);
    const list = reduced.current ? SHOW.filter((e) => e.t === 700 || e.t === 4300) : SHOW;
    list.forEach((ev) => later(() => launch(ev), ev.t));
    later(() => { setClockGone(true); confetti({ k: 'c_gold', s: 1.9, drift: 0.12, ox: g.hubX, oy: g.hubY }); }, 2200);
    later(() => setHero(true), 2700);
    later(() => confetti({ k: 'c_gold', s: 2.9, drift: 0.22, ox: kx, oy: ky }), 4300);
    later(() => { setLetter(true); setPhase('read'); }, 6000);
    later(() => {
      const el = scroller.current;
      if (el && !touched.current) el.scrollTo({ top: Math.round(el.clientHeight * 0.86), behavior: 'smooth' });
    }, 9000);
  };

  const advance = (d: number) => {
    if (done.current) return;
    const na = clamp(aRef.current + d, START, END);
    if (na === aRef.current) return;
    aRef.current = na; setA(na);
    const m = Math.round(na / 6);
    if (m !== lastMin.current) { lastMin.current = m; tick(); }
    const p = (na - START) / (END - START);
    TEASERS.forEach((tz, i) => {
      if (p >= tz.at && !fired.current.has(i)) { fired.current.add(i); launch({ t: 0, k: tz.k, x: tz.x, y: tz.y, s: 0.42, d: 0.01 }); }
    });
    if (na >= END - 1) midnight();
  };

  // ---- Turning the hand with a finger or mouse ----
  const angleOf = (e: RPointerEvent) => {
    const r = root.current!.getBoundingClientRect();
    return Math.atan2(e.clientX - r.left - g.hubX, -(e.clientY - r.top - g.hubY)) * 180 / Math.PI;
  };
  const onDown = (e: RPointerEvent<HTMLDivElement>) => {
    if (done.current) return;
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* ignore */ }
    ensureAudio(); setUsed(true); setSmooth(false);
    drag.current = { last: angleOf(e), moved: 0 };
  };
  const onMove = (e: RPointerEvent<HTMLDivElement>) => {
    const d0 = drag.current; if (!d0) return;
    const th = angleOf(e);
    let d = th - d0.last; if (d > 180) d -= 360; if (d < -180) d += 360;
    d0.last = th; d0.moved += Math.abs(d);
    advance(d);
  };
  const onUp = () => {
    const d0 = drag.current; drag.current = null;
    if (d0 && d0.moved < 6) { setSmooth(true); advance(30); }   // a simple tap also nudges the hand
  };
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') { e.preventDefault(); ensureAudio(); setUsed(true); setSmooth(true); advance(12); }
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') { e.preventDefault(); setSmooth(true); advance(-12); }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); ensureAudio(); setUsed(true); setSmooth(true); advance(30); }
  };

  // Little fireworks keep going in the window while the sky is on screen.
  useEffect(() => {
    if (phase !== 'read' || reduced.current) return;
    let n = 0;
    const id = window.setInterval(() => {
      const el = scroller.current;
      if (el && el.scrollTop > el.clientHeight * 0.5) return;
      const k = AMBIENT[n++ % AMBIENT.length];
      launch({ t: 0, k, x: 0.18 + ((n * 37) % 64) / 100, y: 0.12 + ((n * 23) % 24) / 100, s: 0.55 + ((n * 13) % 20) / 100, d: 0.01 });
    }, 2800);
    return () => window.clearInterval(id);
  }, [phase, launch]);

  const turnBack = () => {
    timers.current.forEach((t) => window.clearTimeout(t)); timers.current = [];
    done.current = false; fired.current = new Set(); touched.current = false;
    aRef.current = START; lastMin.current = Math.round(START / 6);
    setLive([]); setA(START); setSmooth(false); setUsed(false); setAwake(false); setClockGone(false); setHero(false); setLetter(false); setPhase('idle');
    scroller.current?.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const p = (a - START) / (END - START);
  const bucket = Math.ceil(p * 4);
  const mins = Math.min(60, Math.round(a / 6));
  const timeText = mins >= 60 ? '12:00 AM' : `11:${String(mins).padStart(2, '0')} PM`;
  const hs = Math.min(w, h * 0.62);
  const Lw = Math.min(w * 0.92, 520);
  const fs = Math.max(15.5, Math.min(19, Lw / 24));
  const paragraphs = (content.paragraphs || []).filter(Boolean);
  const photos = (content.photos || []).filter((x) => isSafeUrl(x.url));
  const wishes = (content.wishes || []).filter(Boolean);
  const yearText = content.year || '';
  const sh = g.kc * (0.55 * CLOCK.R / HOUR.py), sm = g.kc * (0.88 * CLOCK.R / MIN.py);   // hand scales
  const idle = phase === 'idle';
  const hubIn = { x: CLOCK.hubX * g.kc, y: CLOCK.hubY * g.kc };
  const ease = smooth ? 'transform .3s cubic-bezier(.3,.7,.3,1)' : 'none';

  return (
    <div ref={root} className="relative w-full h-screen h-[100dvh] overflow-hidden select-none" style={{ background: '#070b1d' }}>
      <img src={`${P}${portrait ? 'room_port' : 'room'}.webp`} alt="" draggable={false} className="absolute inset-0 w-full h-full object-cover pointer-events-none" />
      <div className="absolute inset-0 pointer-events-none" style={{ background: 'linear-gradient(180deg, rgba(4,7,22,.5) 0%, rgba(4,7,22,.08) 40%, rgba(4,7,22,0) 60%), radial-gradient(ellipse at 50% 70%, rgba(0,0,0,0) 48%, rgba(2,4,14,.55) 100%)' }} />

      {/* The garland glows brighter as midnight gets closer */}
      <div className="absolute pointer-events-none" aria-hidden style={{ left: '-10%', right: '-10%', top: g.benchY + h * 0.02, height: h * 0.3, mixBlendMode: 'screen', opacity: 0.08 + 0.55 * p, background: 'radial-gradient(ellipse at 50% 40%, rgba(255,196,110,.55), rgba(255,170,80,0) 65%)', transition: 'opacity .3s' }} />
      <motion.img src={`${P}sparkle.webp`} alt="" draggable={false} aria-hidden className="absolute pointer-events-none"
        style={{ left: 0, top: -h * 0.04, width: Math.max(w, h * 1.78), height: h * 1.08, objectFit: 'cover', mixBlendMode: 'screen', zIndex: 1 }}
        initial={false} animate={{ opacity: phase === 'idle' ? 0.12 + 0.55 * p : 0.85, y: [0, -h * 0.03, 0] }} transition={{ opacity: { duration: 0.4 }, y: { duration: 14, repeat: Infinity, ease: 'easeInOut' } }} />

      {/* Words before midnight */}
      <motion.div className="absolute left-0 right-0 text-center pointer-events-none px-5" style={{ top: Math.max(14, g.cTop - Math.min(h * 0.1, 64)), zIndex: 3 }}
        initial={false} animate={{ opacity: idle ? 1 : 0, y: idle ? 0 : -14 }} transition={{ duration: 0.5 }}>
        <p className="font-bubblegum" style={{ fontSize: Math.max(24, Math.min(42, hs / 12)), color: '#FFE9B8', textShadow: '0 2px 16px rgba(0,0,0,.9)', lineHeight: 1.15 }}>it&rsquo;s almost midnight, {content.recipient}</p>
      </motion.div>

      {/* Fireworks and confetti (their black background disappears with the screen blend) */}
      <div className="absolute inset-0 pointer-events-none" aria-hidden>
        {live.map((it) => 'ev' in it
          ? <Rocket key={it.id} ev={it.ev} w={w} h={h} base={g.base} ox={w / 2} oy={g.kBottom - g.Ha * 0.8} />
          : <Confetti key={it.id} c={it.conf} h={h} W={g.Wk} />)}
      </div>

      {/* The brass clock */}
      <motion.div className="absolute pointer-events-none" style={{ left: g.cLeft, top: g.cTop, width: g.Wc, height: g.Hc, zIndex: 4, transformOrigin: '50% 100%', filter: 'drop-shadow(0 14px 16px rgba(0,0,0,.5))' }}
        initial={false}
        animate={clockGone ? { opacity: 0, scale: 1.07, y: -10 } : phase === 'midnight' ? { opacity: 1, scale: 1, y: 0, rotate: [0, -2, 2, -1.6, 1.6, -1, 0] } : { opacity: 1, scale: 1, y: 0, rotate: 0 }}
        transition={clockGone ? { duration: 0.9, ease: 'easeIn' } : { duration: 0.9 }}>
        <img src={`${P}clock.webp`} alt="" draggable={false} className="absolute left-0 top-0 w-full h-full" />
        {/* hour hand */}
        <img src={`${P}hour.webp`} alt="" draggable={false} className="absolute" style={{ left: hubIn.x - HOUR.px * sh, top: hubIn.y - HOUR.py * sh, width: HOUR.w * sh, height: HOUR.h * sh, transformOrigin: `${HOUR.px * sh}px ${HOUR.py * sh}px`, transform: `rotate(${330 + a / 12}deg)`, transition: ease, filter: 'drop-shadow(1px 3px 2px rgba(0,0,0,.45))' }} />
        {/* minute hand with a glowing handle on its tip */}
        <div className="absolute" style={{ left: hubIn.x - MIN.px * sm, top: hubIn.y - MIN.py * sm, width: MIN.w * sm, height: MIN.h * sm, transformOrigin: `${MIN.px * sm}px ${MIN.py * sm}px`, transform: `rotate(${a}deg)`, transition: ease }}>
          <img src={`${P}minute.webp`} alt="" draggable={false} className="block w-full h-full" style={{ filter: 'drop-shadow(1px 3px 2px rgba(0,0,0,.45))' }} />
          {idle && !used && (
            <motion.span aria-hidden className="absolute rounded-full" style={{ left: '50%', top: g.Wc * 0.012, width: g.Wc * 0.1, height: g.Wc * 0.1, marginLeft: -g.Wc * 0.05, marginTop: -g.Wc * 0.03 }}
              animate={{ boxShadow: ['0 0 0 0 rgba(255,214,120,.85)', `0 0 0 ${g.Wc * 0.07}px rgba(255,214,120,0)`], backgroundColor: ['rgba(255,214,120,.5)', 'rgba(255,214,120,.12)'] }} transition={{ duration: 1.5, repeat: Infinity, ease: 'easeOut' }} />
          )}
        </div>
        {/* centre cap on top of the hands */}
        <img src={`${P}cap.webp`} alt="" draggable={false} className="absolute" style={{ left: hubIn.x - (CAP / 2) * g.kc * 1.05, top: hubIn.y - (CAP / 2) * g.kc * 1.05, width: CAP * g.kc * 1.05, height: CAP * g.kc * 1.05, filter: 'drop-shadow(0 2px 2px rgba(0,0,0,.5))' }} />
      </motion.div>
      {/* Golden flash when it strikes twelve */}
      <motion.img key={flash} src={`${P}glow.webp`} alt="" draggable={false} aria-hidden className="absolute pointer-events-none"
        style={{ left: g.hubX - g.Wc * 0.9, top: g.hubY - g.Wc * 0.9, width: g.Wc * 1.8, mixBlendMode: 'screen', zIndex: 6 }}
        initial={{ opacity: 0, scale: 0.4 }} animate={flash ? { opacity: [0, 1, 0.25], scale: [0.4, 1.15, 1] } : { opacity: 0 }} transition={{ duration: 1.3, ease: 'easeOut' }} />

      {/* Soft shadow under the cushion */}
      <div className="absolute pointer-events-none" aria-hidden style={{ left: w / 2 - g.Wk * 0.54, top: g.kBottom - g.Wk * 0.07, width: g.Wk * 1.08, height: g.Wk * 0.16, borderRadius: '50%', background: 'radial-gradient(ellipse at center, rgba(0,0,0,.6) 0%, rgba(0,0,0,0) 70%)', zIndex: 3 }} />
      {/* The kitten: asleep, then awake */}
      <div className="absolute pointer-events-none" style={{ left: w / 2 - g.Wk / 2, top: g.kBottom - g.Ha, width: g.Wk, height: g.Ha, zIndex: 4 }}>
        <motion.img src={`${P}kitten_sleep.webp`} alt="" draggable={false} className="absolute" style={{ left: 0, bottom: 0, width: g.Wk, height: g.Hk, transformOrigin: '50% 100%', filter: 'drop-shadow(0 8px 10px rgba(0,0,0,.5))' }}
          initial={false}
          animate={awake ? { opacity: 0, scale: 0.96 } : { opacity: 1, scale: [1, 1.014, 1], rotate: bucket >= 2 ? [0, -0.5 * bucket, 0.5 * bucket, 0] : 0 }}
          transition={awake ? { duration: 0.15 } : { scale: { duration: 3.2 - bucket * 0.4, repeat: Infinity, ease: 'easeInOut' }, rotate: { duration: 1.3, repeat: Infinity, ease: 'easeInOut' } }} />
        <motion.img src={`${P}kitten_awake.webp`} alt="" draggable={false} className="absolute" style={{ left: (g.Wk - g.Wa) / 2, bottom: 0, width: g.Wa, height: g.Ha, transformOrigin: '50% 100%', filter: 'drop-shadow(0 8px 10px rgba(0,0,0,.5))' }}
          initial={false}
          animate={awake ? { opacity: 1, y: [0, -g.Ha * 0.26, 0, -g.Ha * 0.08, 0], scaleY: [0.9, 1.06, 0.94, 1.02, 1] } : { opacity: 0, y: 0 }}
          transition={{ duration: awake ? 0.9 : 0.1, ease: 'easeOut', opacity: { duration: 0.12 } }} />
      </div>

      {/* What time is it, and what to do */}
      <motion.div className="absolute left-0 right-0 flex flex-col items-center pointer-events-none" style={{ top: g.benchY + 12, zIndex: 5 }}
        initial={false} animate={{ opacity: idle ? 1 : 0 }} transition={{ duration: 0.4 }}>
        <p className="font-bubblegum rounded-full" style={{ fontSize: 26, color: '#FFE9B8', background: 'rgba(6,10,28,.6)', padding: '2px 18px', letterSpacing: '.04em' }}>{timeText}</p>
        <p className="font-nunito font-bold mt-2 rounded-full text-center" style={{ fontSize: 15, color: '#FFF4DC', background: 'rgba(6,10,28,.55)', padding: '5px 14px', maxWidth: '86%', textShadow: '0 1px 4px rgba(0,0,0,.8)' }}>{content.sealHint}</p>
      </motion.div>

      {/* Drag anywhere around the clock to turn the minute hand */}
      {idle && (
        <div role="slider" tabIndex={0} aria-label="Minute hand. Turn it clockwise to reach midnight" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(p * 100)} aria-valuetext={timeText}
          onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} onKeyDown={onKey}
          className="absolute inset-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#FFD25E]" style={{ zIndex: 8, touchAction: 'none', cursor: 'grab', background: 'transparent' }} />
      )}

      {/* Big greeting in the sky, then the letter below it */}
      <div ref={scroller} className="absolute inset-0 overflow-y-auto overflow-x-hidden" style={{ zIndex: 10, scrollbarWidth: 'none', overscrollBehavior: 'contain', pointerEvents: letter ? 'auto' : 'none' }}
        onTouchStart={() => { touched.current = true; }} onWheel={() => { touched.current = true; }}>
        <div className="relative flex flex-col items-center text-center" style={{ height: h, paddingTop: h * 0.1 }}>
          <motion.div initial={false} animate={hero ? { opacity: 1, y: 0, scale: 1 } : { opacity: 0, y: 14, scale: 0.94 }} transition={{ duration: 1.0, ease: [0.2, 0.7, 0.2, 1] }} style={{ filter: 'drop-shadow(0 4px 20px rgba(0,0,0,.75))' }}>
            <p className="font-bubblegum leading-none" style={{ fontSize: Math.max(32, Math.min(74, hs / 8.8)), whiteSpace: 'nowrap', backgroundImage: GOLD, WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent', padding: '0 .1em' }}>{content.heading}</p>
            {yearText && <p className="font-bubblegum leading-none" style={{ fontSize: Math.max(70, Math.min(124, hs / 3.1)), letterSpacing: '.05em', marginTop: '.1em', backgroundImage: GOLD, WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent' }}>{yearText}</p>}
            {content.recipient && <p className="font-nunito font-semibold" style={{ fontSize: 21, marginTop: 14, color: '#FFF1D6', textShadow: '0 1px 6px rgba(0,0,0,.9)' }}>for {content.recipient}</p>}
          </motion.div>
        </div>

        <div className="flex justify-center" style={{ padding: '0 0 56px' }}>
          <motion.div initial={false} animate={letter ? { opacity: 1, y: 0 } : { opacity: 0, y: 40 }} transition={{ duration: 0.9, ease: [0.2, 0.7, 0.2, 1] }}
            style={{ width: Lw, minHeight: Lw * 1.5, backgroundImage: `url(${P}paper.webp)`, backgroundSize: '100% 100%', boxShadow: '0 20px 40px rgba(0,0,0,.55), 0 0 0 1px rgba(0,0,0,.25)', padding: `${Lw * 0.15}px ${Lw * 0.14}px ${Lw * 0.13}px`, color: '#1d2547', textAlign: 'left' }}>
            <p className="font-['Great_Vibes'] leading-tight" style={{ fontSize: fs * 2.3, color: '#7a5a14' }}>Dear {content.recipient || 'friend'},</p>
            <Postcard src={`${P}banner_top.webp`} tilt={-1.6} fs={fs} on={letter} delay={0.35} />
            {paragraphs.map((x, i) => (
              <p key={i} className="font-['Cormorant_Garamond'] font-medium" style={{ fontSize: fs * 1.12, lineHeight: 1.5, marginTop: i === 0 ? fs * 1.1 : fs * 0.75 }}><RichText text={x} strongClassName="font-bold" /></p>
            ))}
            {photos.length > 0 && (
              <div style={{ marginTop: fs * 1.4 }}>
                {content.memoriesTitle && <p className="font-['Great_Vibes'] leading-tight" style={{ fontSize: fs * 1.9, color: '#7a5a14' }}>{content.memoriesTitle}</p>}
                <div className="flex flex-col" style={{ marginTop: fs * 0.8, gap: fs * 1.1 }}>
                  {photos.map((ph, i) => (
                    <motion.button key={i} type="button" onClick={() => setZoom(ph)} aria-label={ph.caption ? `Open photo: ${ph.caption}` : `Open photo ${i + 1}`}
                      className="relative block text-left bg-[#fffdf7]" initial={false} animate={letter ? { opacity: 1, y: 0, rotate: i % 2 ? 2.4 : -2.4 } : { opacity: 0, y: 24, rotate: 0 }} transition={{ duration: 0.7, delay: letter ? 0.5 + i * 0.15 : 0 }}
                      style={{ width: '82%', alignSelf: i % 2 ? 'flex-end' : 'flex-start', padding: `${fs * 0.55}px ${fs * 0.55}px ${ph.caption ? fs * 2.3 : fs * 0.55}px`, boxShadow: '0 8px 18px rgba(60,40,10,.28)' }}>
                      <img src={ph.url} alt={ph.caption || `Memory ${i + 1}`} draggable={false} className="block w-full object-cover bg-[#eadfce]" style={{ aspectRatio: '1 / 1' }} />
                      {ph.caption && <span className="absolute left-3 right-3 font-hand truncate" style={{ bottom: fs * 0.5, fontSize: fs * 1.25, color: '#4a4f6e' }}>{ph.caption}</span>}
                    </motion.button>
                  ))}
                </div>
              </div>
            )}
            {wishes.length > 0 && (
              <div style={{ marginTop: fs * 1.3 }}>
                <p className="font-['Great_Vibes'] leading-tight" style={{ fontSize: fs * 1.9, color: '#7a5a14' }}>{content.wishesTitle}</p>
                <ul style={{ marginTop: fs * 0.4 }}>
                  {wishes.map((x, i) => (
                    <li key={i} className="font-['Cormorant_Garamond'] font-medium flex gap-2.5" style={{ fontSize: fs * 1.08, lineHeight: 1.4, marginTop: fs * 0.55 }}>
                      <span aria-hidden style={{ color: '#b98a2c', flex: 'none', transform: 'translateY(1px)' }}>&#10022;</span><span><RichText text={x} strongClassName="font-bold" /></span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <p className="font-['Cormorant_Garamond'] italic" style={{ fontSize: fs * 1.12, marginTop: fs * 1.4, color: '#4a4f6e' }}>{content.closing}</p>
            <p className="font-['Great_Vibes'] leading-tight" style={{ fontSize: fs * 2.4, color: '#7a5a14' }}>{content.signature}</p>
            {content.ps && <p className="font-hand" style={{ fontSize: fs * 1.2, marginTop: fs * 0.6, color: '#4a4f6e' }}>{content.ps}</p>}
            <Postcard src={`${P}banner_end.webp`} tilt={1.5} fs={fs} on={letter} delay={0.2} top={fs * 1.8} />
            <button type="button" onClick={turnBack} className="font-['Cormorant_Garamond'] italic block mx-auto underline underline-offset-4" style={{ marginTop: fs * 1.5, fontSize: fs * 1.05, color: '#7a5a14' }}>Turn back the clock</button>
          </motion.div>
        </div>
      </div>

      {zoom && (
        <motion.div className="absolute inset-0 flex flex-col items-center justify-center p-5" style={{ zIndex: 30, background: 'rgba(3,6,18,.88)' }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} onClick={() => setZoom(null)}>
          <button type="button" aria-label="Close the photo" onClick={() => setZoom(null)} className="absolute w-11 h-11 rounded-full text-2xl leading-none flex items-center justify-center" style={{ top: 12, right: 12, background: 'rgba(251,233,198,.95)', color: '#7a5a14' }}>&times;</button>
          <img src={zoom.url} alt={zoom.caption || 'Memory'} draggable={false} style={{ maxWidth: '100%', maxHeight: '82%', objectFit: 'contain', boxShadow: '0 20px 50px rgba(0,0,0,.6)', border: '8px solid #fffdf7' }} />
          {zoom.caption && <p className="font-hand mt-4 text-center" style={{ fontSize: 24, color: '#F6E3B4' }}>{zoom.caption}</p>}
        </motion.div>
      )}

      <AudioDock variant="gold" />
    </div>
  );
}

/** A little tilted photo print with a strip of tape on top. */
function Postcard({ src, tilt, fs, on, delay, top }: { src: string; tilt: number; fs: number; on: boolean; delay: number; top?: number }) {
  return (
    <motion.div className="relative bg-[#fffdf7]" aria-hidden initial={false}
      animate={on ? { opacity: 1, y: 0, rotate: tilt } : { opacity: 0, y: 24, rotate: 0 }} transition={{ duration: 0.7, delay: on ? delay : 0 }}
      style={{ marginTop: top ?? fs * 1.1, padding: fs * 0.5, boxShadow: '0 8px 18px rgba(60,40,10,.28)' }}>
      <span className="absolute" style={{ left: '50%', top: -fs * 0.55, width: fs * 4.2, height: fs * 1.2, transform: 'translateX(-50%) rotate(-3deg)', background: 'rgba(244,205,150,.78)', boxShadow: '0 1px 2px rgba(0,0,0,.15)' }} />
      <img src={src} alt="" draggable={false} className="block w-full" style={{ aspectRatio: '16 / 9', objectFit: 'cover' }} />
    </motion.div>
  );
}

/** Confetti bursting out from a point. */
function Confetti({ c, h, W }: { c: Conf; h: number; W: number }) {
  const S = W * c.s;
  return (
    <motion.img src={`${P}${c.k}.webp`} alt="" draggable={false} className="absolute"
      style={{ left: c.ox - S / 2, top: c.oy - S / 2, width: S, height: S, mixBlendMode: 'screen', scaleX: c.flip ? -1 : 1 }}
      initial={{ scale: 0.12, opacity: 0, y: 0 }}
      animate={{ scale: [0.12, 1, 1.12], opacity: [0, 1, 1, 0], y: [0, -S * 0.12, h * c.drift] }}
      transition={{ duration: 2.8, ease: 'easeOut', scale: { times: [0, 0.22, 1], duration: 2.8 }, opacity: { times: [0, 0.1, 0.65, 1], duration: 2.8 }, y: { times: [0, 0.22, 1], duration: 2.8 } }} />
  );
}

/** A spark climbing up from the kitten, then the firework it makes. */
function Rocket({ ev, w, h, base, ox, oy }: { ev: Ev; w: number; h: number; base: number; ox: number; oy: number }) {
  const tx = ev.x * w, ty = ev.y * h;
  const dur = ev.d !== undefined ? ev.d : Math.max(0.6, Math.min(1.05, (oy - ty) / h * 1.2));
  const S = base * ev.s;
  const finale = ev.s > 1;
  const streak = dur > 0.1;
  return (
    <>
      {streak && (
        <motion.span className="absolute rounded-full" style={{ left: ox - 2, top: oy - 40, width: 4, height: 54, background: 'linear-gradient(180deg, rgba(255,246,214,0) 0%, #ffe39a 70%, #fff 100%)', boxShadow: '0 0 12px 3px rgba(255,210,120,.65)', mixBlendMode: 'screen' }}
          initial={{ x: 0, y: 0, opacity: 0 }} animate={{ x: tx - ox, y: ty - oy, opacity: [0, 1, 1, 0] }}
          transition={{ duration: dur, ease: [0.25, 0.6, 0.4, 1], opacity: { times: [0, 0.12, 0.85, 1], duration: dur } }} />
      )}
      <motion.img src={`${P}b_${ev.k}.webp`} alt="" draggable={false} className="absolute"
        style={{ left: tx - S / 2, top: ty - S / 2, width: S, height: S, mixBlendMode: 'screen' }}
        initial={{ scale: 0.1, opacity: 0, y: 0 }}
        animate={{ scale: [0.1, 0.96, 1.05], opacity: [0, 1, 1, 0], y: S * (finale ? 0.09 : 0.05) }}
        transition={{ delay: dur, duration: finale ? 3.2 : 2.5, ease: 'easeOut', scale: { times: [0, 0.2, 1], duration: finale ? 3.2 : 2.5, delay: dur, ease: 'easeOut' }, opacity: { times: [0, 0.14, 0.62, 1], duration: finale ? 3.2 : 2.5, delay: dur } }} />
      <motion.img src={`${P}glow.webp`} alt="" draggable={false} className="absolute"
        style={{ left: tx - S * 0.45, top: ty - S * 0.45, width: S * 0.9, mixBlendMode: 'screen' }}
        initial={{ opacity: 0, scale: 0.4 }} animate={{ opacity: [0, 0.7, 0], scale: [0.4, 1, 1.15] }} transition={{ delay: dur, duration: 0.9, ease: 'easeOut' }} />
    </>
  );
}
