import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { animate, motion, useMotionValue, useTransform, useVelocity } from 'framer-motion';
import type { AnimationPlaybackControls, MotionValue } from 'framer-motion';
import { AudioDock, useCardAudio } from '@/templates/shared/audio';
import { RichText, isSafeUrl } from '@/templates/shared/RichText';

interface Photo { url: string; caption: string; month?: string; year?: string }
interface Content {
  recipient: string; sender: string; sealHint: string; fromMonth: string; fromYear: string;
  photos: Photo[]; memoriesTitle: string;
  heading: string; paragraphs: string[]; wishesTitle: string; wishes: string[];
  closing: string; signature: string; ps: string;
}
interface Mem { i: number; url: string; caption: string; idx: number }
type Stage = 'idle' | 'spin' | 'done' | 'note' | 'read';
interface Leaf { id: number; idx: number; tx: number; ty: number; rot: number }
interface Flash { id: number; x: number; y: number; d: number; conf?: boolean }

const P = '/pack/time-turner/';
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
/** The watch picture, in its own pixels: size, the middle of the dial, the small window at six o'clock and the crown. */
const WP = { w: 946, h: 1374, cx: 475, cy: 900, subX: 473, subY: 1103, crownX: 473, crownY: 275 };
/** The three hands are saved 1.25 times bigger than they are shown. px/py is the pivot inside each picture. */
const HS = 1.25;
const HANDS = {
  hour: { w: 59, h: 349, px: 29.47, py: 256.25 },
  min: { w: 60, h: 477, px: 29.78, py: 375 },
  sec: { w: 47, h: 548, px: 23.29, py: 418.75 },
};
const LEAF = { w: 562, h: 736 };
const CARD = { w: 506, h: 685 };
const PAPER = { W: 921, top: 340, bot: 90 };
const GOLD = 'linear-gradient(180deg,#fff3c4 0%,#f6d27a 45%,#c9972f 100%)';
const WINE = '#7a1f35';
const INK = '#3b2a1c';

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const rotOf = (i: number) => (i % 2 ? 1 : -1) * (2.5 + (i % 3) * 1.6);

/** Puts the memories in order from the newest to the oldest, giving any undated photo a month of its own. */
function buildMemories(photos: Photo[], fromM: string, fromY: string) {
  const now = new Date();
  let fm = parseInt(fromM, 10), fy = parseInt(fromY, 10);
  if (!(fm >= 1 && fm <= 12)) fm = now.getMonth() + 1;
  if (!(fy >= 1900 && fy <= 2200)) fy = now.getFullYear();
  const base = fy * 12 + (fm - 1);
  const rows = photos.map((p, i) => {
    const m = parseInt(p.month ?? '', 10), y = parseInt(p.year ?? '', 10);
    return { i, url: p.url, caption: p.caption || '', idx: m >= 1 && m <= 12 && y >= 1900 && y <= 2200 ? y * 12 + (m - 1) : null as number | null };
  });
  const top = Math.max(base, ...rows.map((r) => r.idx ?? -Infinity));
  let cursor = top;
  const mems: Mem[] = rows.map((r) => ({ i: r.i, url: r.url, caption: r.caption, idx: r.idx ?? cursor-- }));
  mems.sort((a, b) => b.idx - a.idx || a.i - b.i);
  const m0 = Math.max(base, mems[0]?.idx ?? base);
  const mEnd = mems.length ? mems[mems.length - 1].idx : m0 - 5;
  return { mems, m0, mEnd };
}
const monthName = (idx: number) => MONTHS[((idx % 12) + 12) % 12];
const yearOf = (idx: number) => Math.floor(idx / 12);

export default function TimeTurner({ content }: { content: Content }) {
  const audio = useCardAudio();
  const root = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const timers = useRef<number[]>([]);
  const idc = useRef(0);
  const actx = useRef<AudioContext | null>(null);
  const stageRef = useRef<Stage>('idle');
  const runId = useRef(0);
  const skip = useRef<(() => void) | null>(null);
  const ctl = useRef<AnimationPlaybackControls | null>(null);
  const lastM = useRef(0);
  const [size, setSize] = useState({ w: 390, h: 780 });
  const [stage, setStageState] = useState<Stage>('idle');
  const [cur, setCur] = useState(0);
  const [hero, setHero] = useState<number | null>(null);
  const [lane, setLane] = useState<number[]>([]);
  const [leaves, setLeaves] = useState<Leaf[]>([]);
  const [flashes, setFlashes] = useState<Flash[]>([]);
  const [letter, setLetter] = useState(false);
  const [bg, setBg] = useState<string | null>(null);
  const [ghosts, setGhosts] = useState<{ id: number; url: string; dx: number; dy: number; rot: number; s: number }[]>([]);
  const heroRef = useRef<number | null>(null);
  const [zoom, setZoom] = useState<{ url: string; caption: string } | null>(null);

  const photos = useMemo(() => (content.photos || []).filter((x) => x && isSafeUrl(x.url)).slice(0, 12), [content.photos]);
  const { mems, m0, mEnd } = useMemo(() => buildMemories(photos, content.fromMonth, content.fromYear), [photos, content.fromMonth, content.fromYear]);
  const memsRef = useRef(mems); memsRef.current = mems;
  heroRef.current = hero;
  const n = mems.length;

  const T = useMotionValue(m0);
  const setStage = useCallback((s: Stage) => { stageRef.current = s; setStageState(s); }, []);
  const later = useCallback((fn: () => void, ms: number) => { timers.current.push(window.setTimeout(fn, ms)); }, []);

  useLayoutEffect(() => {
    const el = root.current; if (!el) return;
    const read = () => setSize({ w: el.clientWidth || window.innerWidth, h: el.clientHeight || window.innerHeight });
    read();
    const ro = new ResizeObserver(read); ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // ---- Layout ----
  const { w, h } = size;
  const land = w / h > 1.15;
  const k = land ? Math.min((h * 0.84) / WP.h, (w * 0.4) / WP.w) : Math.min((h * 0.47) / WP.h, (w * 0.8) / WP.w, 0.62);
  const Ww = WP.w * k, Hw = WP.h * k;
  const wx = land ? w * 0.3 : w / 2;
  const colX = land ? w * 0.7 : w / 2;
  const wl = wx - Ww / 2;
  const dialX = wl + WP.cx * k, dialY = WP.cy * k;
  const heroW = land ? Math.min(w * 0.27, h * 0.45) : Math.min(w * 0.5, h * 0.235);
  const heroH = heroW * 1.15;
  const heroCx = colX, heroCy = land ? h * 0.5 : h * 0.745;
  const S = land ? Math.min(w * 0.07, h * 0.13) : Math.min(w * 0.17, h * 0.085);
  const sH = S * 1.15;
  const laneY = land ? h * 0.9 : h * 0.945;
  const laneX0 = land ? w * 0.5 : S / 2 + 10;
  const gap = S * 1.12;
  const readY = land ? h * 0.15 : Hw + h * 0.012;
  const monthFS = land ? clamp(h * 0.07, 36, 64) : clamp(w * 0.085, 28, 44);
  const cardH = land ? h * 0.5 : Math.min(h * 0.32, (w * 0.62) / (CARD.w / CARD.h));
  const cardW = cardH * (CARD.w / CARD.h);
  const cardCx = colX, cardCy = land ? h * 0.48 : h * 0.66;
  const Sw = Math.min(w * 0.96, 520);
  const fs = clamp(Sw * 0.72 / 22, 15.5, 19);

  const lay = useRef({ w, h, dialX, dialY, Ww });
  lay.current = { w, h, dialX, dialY, Ww };

  // ---- The hands: one turn of the minute hand is one month, and the hour hand points at the month like a real clock ----
  const hourRot = useTransform(T, (t) => ((((t + 1) % 12) + 12) % 12) * 30);
  const minRot = useTransform(T, (t) => t * 360);
  const secRot = useTransform(T, (t) => t * 360 * 7);
  const drift = useMotionValue(0);
  useEffect(() => { const c = animate(drift, 360, { duration: 120, repeat: Infinity, ease: 'linear' }); return () => c.stop(); }, [drift]);
  const g1 = useTransform([T, drift], ([t, d]: number[]) => t * 40 + d * 0.6);
  const g2 = useTransform([T, drift], ([t, d]: number[]) => -t * 62 - d * 0.9);
  const g3 = useTransform([T, drift], ([t, d]: number[]) => t * 95 + d * 1.4);
  // The golden tunnel: it opens inwards as time runs back, and gets brighter the faster the hands go
  const spd = useTransform(useVelocity(T), (v) => Math.min(0.8, Math.abs(v) / 5));
  const phA = useTransform(T, (t) => (((t * 0.9) % 1) + 1) % 1);
  const phB = useTransform(phA, (p) => (p + 0.5) % 1);
  const scA = useTransform(phA, (p) => 0.5 + p * 1.1);
  const scB = useTransform(phB, (p) => 0.5 + p * 1.1);
  const opA = useTransform([phA, spd], ([p, s]: number[]) => s * Math.sin(Math.PI * p));
  const opB = useTransform([phB, spd], ([p, s]: number[]) => s * Math.sin(Math.PI * p));

  // ---- Small sounds made in the browser ----
  const ensureAudio = () => {
    try {
      if (!actx.current) { const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext; if (AC) actx.current = new AC(); }
      if (actx.current?.state === 'suspended') void actx.current.resume();
    } catch { /* silence is fine */ }
  };
  const jingle = (count = 4, vol = 0.05) => {
    const c = actx.current; if (!c) return;
    try {
      for (let i = 0; i < count; i++) {
        const t = c.currentTime + i * 0.06 + Math.random() * 0.02, f = 1500 + Math.random() * 1700;
        [1, 2.4].forEach((m, j) => {
          const o = c.createOscillator(), g = c.createGain();
          o.type = 'sine'; o.frequency.value = f * m;
          g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol / (j + 1), t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
          o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + 0.4);
        });
      }
    } catch { /* ignore */ }
  };
  const tick = () => {
    const c = actx.current; if (!c) return;
    try {
      const t = c.currentTime, o = c.createOscillator(), g = c.createGain();
      o.type = 'square'; o.frequency.value = 2100 + Math.random() * 400;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.03, t + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.035);
      o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + 0.05);
    } catch { /* ignore */ }
  };
  const bell = () => {
    const c = actx.current; if (!c) return;
    try {
      [1, 2.76, 5.4].forEach((m, j) => {
        const t = c.currentTime, o = c.createOscillator(), g = c.createGain();
        o.type = 'sine'; o.frequency.value = 392 * m;
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.13 / (j + 1), t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 2.2);
        o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + 2.3);
      });
    } catch { /* ignore */ }
  };
  const buzz = (p: number | number[]) => { try { navigator.vibrate?.(p); } catch { /* ignore */ } };

  // ---- Effects ----
  const flash = useCallback((x: number, y: number, d: number, conf?: boolean) => {
    const f = { id: ++idc.current, x, y, d, conf };
    setFlashes((l) => [...l.slice(-6), f]);
    later(() => setFlashes((l) => l.filter((q) => q.id !== f.id)), conf ? 3000 : 1300);
  }, [later]);
  const spawnLeaf = useCallback((idx: number) => {
    const L = lay.current, side = Math.random() < 0.5 ? -1 : 1;
    const item = { id: ++idc.current, idx, tx: side * (L.Ww * 0.55 + Math.random() * L.w * 0.3), ty: (Math.random() - 0.4) * L.h * 0.5, rot: side * (60 + Math.random() * 140) };
    setLeaves((l) => (l.length > 6 ? l : [...l, item]));
    later(() => setLeaves((l) => l.filter((q) => q.id !== item.id)), 1000);
  }, [later]);
  const tickRef = useRef(() => {}); tickRef.current = tick;
  const leafRef = useRef(spawnLeaf); leafRef.current = spawnLeaf;

  // Your memories stream out of the dial towards you while time runs back
  useEffect(() => {
    if (stage !== 'spin') return;
    const iv = window.setInterval(() => {
      const list = memsRef.current; if (!list.length || Math.abs(T.getVelocity()) < 0.5) return;
      const L = lay.current, a = Math.random() * Math.PI * 2, dist = Math.max(L.w, L.h) * (0.55 + Math.random() * 0.3);
      const gh = { id: ++idc.current, url: list[Math.floor(Math.random() * list.length)].url, dx: Math.cos(a) * dist, dy: Math.sin(a) * dist, rot: (Math.random() - 0.5) * 70, s: 1.4 + Math.random() * 1.2 };
      setGhosts((g) => [...g.slice(-7), gh]);
      window.setTimeout(() => setGhosts((g) => g.filter((q) => q.id !== gh.id)), 1250);
    }, 130);
    return () => window.clearInterval(iv);
  }, [stage, T]);

  // The month shown follows the hands; every month that passes ticks and tears off a calendar page
  useEffect(() => {
    lastM.current = Math.round(T.get());
    return T.on('change', (v) => {
      const m = Math.round(v);
      if (m === lastM.current) return;
      const prev = lastM.current; lastM.current = m; setCur(m);
      if (stageRef.current === 'spin' && m < prev) { tickRef.current(); leafRef.current(m); }
    });
  }, [T]);

  // ---- The story ----
  const wait = (ms: number) => new Promise<void>((res) => {
    const t = window.setTimeout(() => { skip.current = null; res(); }, ms);
    timers.current.push(t);
    skip.current = () => { window.clearTimeout(t); skip.current = null; res(); };
  });

  const reset = useCallback(() => {
    runId.current++; skip.current = null; ctl.current?.stop();
    timers.current.forEach((t) => window.clearTimeout(t)); timers.current = [];
    T.set(m0); lastM.current = m0; setCur(m0);
    setHero(null); setBg(null); setGhosts([]); setLane([]); setLeaves([]); setFlashes([]); setLetter(false);
    setStage('idle');
  }, [T, m0, setStage]);
  useEffect(() => { if (stageRef.current === 'idle') { T.set(m0); lastM.current = m0; setCur(m0); } }, [m0, T]);
  useEffect(() => { reset(); return () => { runId.current++; ctl.current?.stop(); timers.current.forEach((t) => window.clearTimeout(t)); try { actx.current?.close(); } catch { /* ignore */ } }; // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const spin = async () => {
    if (stageRef.current !== 'idle') return;
    const id = ++runId.current, alive = () => runId.current === id;
    ensureAudio(); audio.start(); buzz([15, 25, 15]);
    setStage('spin'); jingle(5, 0.06);
    const L = lay.current;
    flash(L.dialX, L.dialY, L.Ww * 1.2);
    const list = memsRef.current, N = list.length;
    const base = clamp(2300 - 110 * N, 1300, 2100) / 1000;
    // One unbroken run: the clock reaches each memory's month at the moment that memory appears, and never stops in between
    const ts: number[] = [0], vs: number[] = [m0], R: number[] = [];
    if (!N) { ts.push(3.6); vs.push(m0 - 5); }
    else {
      list.forEach((m, j) => {
        const prevT = vs[vs.length - 1];
        const target = Math.min(m.idx - 0.4, j ? prevT - 0.15 : m0 - 0.2);
        const t = ts[ts.length - 1] + (j ? base : 1.1) + Math.min(prevT - target, 8) * 0.07;
        ts.push(t); vs.push(target); R.push(t);
      });
      ts.push(R[N - 1] + base * 0.9 + 1.4); vs.push(vs[vs.length - 1] - 0.09);
    }
    const total = ts[ts.length - 1];
    const sv = vs.map((v) => m0 - v);
    const dd = sv.slice(1).map((v, i) => (v - sv[i]) / (ts[i + 1] - ts[i]));
    const mt = sv.map((_, i) => (i === 0 || i === sv.length - 1 ? 0 : dd[i - 1] * dd[i] <= 0 ? 0 : 2 / (1 / dd[i - 1] + 1 / dd[i])));
    const at = (t: number) => {
      let i = 0; while (i < ts.length - 2 && t > ts[i + 1]) i++;
      const hh = ts[i + 1] - ts[i], u = clamp((t - ts[i]) / hh, 0, 1), u2 = u * u, u3 = u2 * u;
      const sVal = (2 * u3 - 3 * u2 + 1) * sv[i] + (u3 - 2 * u2 + u) * hh * mt[i] + (-2 * u3 + 3 * u2) * sv[i + 1] + (u3 - u2) * hh * mt[i + 1];
      return m0 - sVal;
    };
    const hold = base * 0.86;
    let ei = 0, hi = 0;
    await new Promise<void>((res) => {
      ctl.current = animate(0, total, {
        duration: total, ease: 'linear',
        onUpdate: (t) => {
          if (!alive()) return;
          T.set(at(t));
          while (ei < N && t >= R[ei]) {
            const m = list[ei++];
            setHero(m.i); setBg(m.url); jingle(3, 0.05); buzz(8); flash(heroCx, heroCy, heroW * 1.7);
          }
          while (hi < ei && t >= R[hi] + hold) {
            const m = list[hi++];
            setLane((l) => [...l, m.i]); setHero((cur) => (cur === m.i ? null : cur)); jingle(2, 0.04);
          }
        },
        onComplete: () => res(),
      });
    });
    if (!alive()) return;
    // the last month: the hands settle and the watch rings
    setStage('done'); bell(); jingle(8, 0.07); buzz([30, 40, 30, 40, 80]);
    flash(L.dialX, L.dialY, L.Ww * 1.7);
    flash(colX, h * 0.34, Math.min(w, h) * 1.1, true);
    await wait(1500); if (!alive()) return;
    setStage('note'); jingle(5, 0.06); buzz(25);
    flash(cardCx, cardCy, cardW * 1.6);
  };

  const openNote = () => {
    if (stageRef.current !== 'note') return;
    setStage('read'); ensureAudio(); jingle(6, 0.06); buzz([15, 25, 15]);
    flash(cardCx, cardCy, cardW * 1.8);
    later(() => { setLetter(true); scroller.current?.scrollTo({ top: 0 }); }, 450);
  };

  const onTap = () => {
    const s = stageRef.current;
    if (s === 'idle') void spin();
    else if (s === 'spin') skip.current?.();
    else if (s === 'note') openNote();
  };
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onTap(); } };

  // ---- Words ----
  const name = content.recipient || 'you';
  const interactive = stage === 'idle' || stage === 'spin' || stage === 'note';
  const aria = stage === 'idle' ? 'Tap the crown to turn back time' : stage === 'spin' ? 'Skip ahead' : stage === 'note' ? 'Tap to open the note' : 'The Time Turner';
  const paragraphs = (content.paragraphs || []).filter(Boolean);
  const wishes = (content.wishes || []).filter(Boolean);
  const chrono = [...mems].reverse();
  const heroMem = hero !== null ? mems.find((m) => m.i === hero) : undefined;
  const dim = stage === 'note' ? 0.55 : 1;
  const hand = (kind: 'hour' | 'min' | 'sec', rot: MotionValue<number>) => {
    const H = HANDS[kind], sw = k / HS;
    return (
      <motion.div key={kind} aria-hidden className="absolute pointer-events-none" style={{ left: (WP.cx - H.px / HS) * k, top: (WP.cy - H.py / HS) * k, width: H.w * sw, height: H.h * sw, rotate: rot, transformOrigin: `${H.px * sw}px ${H.py * sw}px` }}>
        <img src={`${P}hand_${kind}.webp`} alt="" draggable={false} className="block w-full h-full" style={{ filter: 'drop-shadow(1px 3px 3px rgba(0,0,0,.45))', maxWidth: 'none' }} />
      </motion.div>
    );
  };

  return (
    <div ref={root} className="relative w-full h-screen h-[100dvh] overflow-hidden select-none" style={{ background: '#120a05' }}>
      <img src={`${P}${land ? 'room' : 'room_port'}.webp`} alt="" draggable={false} className="absolute inset-0 w-full h-full object-cover pointer-events-none" />
      {bg && (
        <motion.img src={bg} alt="" draggable={false} aria-hidden className="absolute inset-0 w-full h-full object-cover pointer-events-none" style={{ filter: 'blur(16px) sepia(.55) brightness(.55) saturate(1.2)', transform: 'scale(1.12)' }}
          initial={false} animate={{ opacity: hero !== null ? 0.85 : 0 }} transition={{ duration: 0.6 }} />
      )}
      <div className="absolute inset-0 pointer-events-none" style={{ background: 'linear-gradient(180deg, rgba(8,4,2,.35) 0%, rgba(8,4,2,.1) 45%, rgba(8,4,2,.4) 100%), radial-gradient(ellipse at 50% 40%, rgba(0,0,0,0) 45%, rgba(3,2,1,.6) 100%)' }} />
      <motion.img src={`${P}sparkle.webp`} alt="" draggable={false} aria-hidden className="absolute pointer-events-none"
        style={{ left: 0, top: -h * 0.04, width: Math.max(w, h * 1.78), height: h * 1.08, maxWidth: 'none', objectFit: 'cover', mixBlendMode: 'screen', zIndex: 1 }}
        initial={false} animate={{ opacity: stage === 'spin' ? 0.55 : 0.3, y: [0, -h * 0.03, 0] }} transition={{ opacity: { duration: 0.6 }, y: { duration: 14, repeat: Infinity, ease: 'easeInOut' } }} />

      {/* The golden tunnel that opens while time runs back */}
      {[[scA, opA], [scB, opB]].map(([sc, op], i) => {
        const TW = Math.max(w, h * 1.78) * 1.25, TH = TW * 9 / 16;
        return (
          <motion.img key={i} src={`${P}streaks.webp`} alt="" draggable={false} aria-hidden className="absolute pointer-events-none"
            style={{ left: dialX - TW / 2, top: dialY - TH / 2, width: TW, height: TH, maxWidth: 'none', mixBlendMode: 'screen', zIndex: 1, scale: sc, opacity: op }} />
        );
      })}

      {/* Clockwork turning behind the watch */}
      {[
        { f: 'gear1', d: Ww * 0.92, x: wl - Ww * 0.02, y: Hw * 0.66, r: g1 },
        { f: 'gear2', d: Ww * 0.62, x: wl + Ww * 1.0, y: Hw * 0.8, r: g2 },
        { f: 'gear3', d: Ww * 0.36, x: wl + Ww * 0.96, y: Hw * 0.46, r: g3 },
      ].map((g) => (
        <motion.img key={g.f} src={`${P}${g.f}.webp`} alt="" draggable={false} aria-hidden className="absolute pointer-events-none"
          style={{ left: g.x - g.d / 2, top: g.y - g.d / 2, width: g.d, height: g.d, maxWidth: 'none', rotate: g.r, zIndex: 1, filter: 'brightness(.55) contrast(1.05)', opacity: 0.9 }} />
      ))}

      {/* Photos streaming past */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden" aria-hidden style={{ zIndex: 2 }}>
        {ghosts.map((g) => {
          const gw = Math.min(w, h) * 0.2;
          return (
            <motion.div key={g.id} className="absolute" style={{ left: dialX - gw / 2, top: dialY - gw / 2, width: gw, padding: gw * 0.05, background: '#fffdf7', boxShadow: '0 6px 16px rgba(0,0,0,.5)' }}
              initial={{ x: 0, y: 0, scale: 0.2, rotate: 0, opacity: 0 }} animate={{ x: g.dx, y: g.dy, scale: g.s, rotate: g.rot, opacity: [0, 0.8, 0.8, 0] }} transition={{ duration: 1.15, ease: [0.5, 0, 0.9, 0.6], opacity: { times: [0, 0.12, 0.65, 1], duration: 1.15 } }}>
              <img src={g.url} alt="" draggable={false} className="block w-full" style={{ aspectRatio: '1 / 1', objectFit: 'cover', filter: 'sepia(.7) contrast(1.05)', maxWidth: 'none' }} />
            </motion.div>
          );
        })}
      </div>

      {/* Calendar pages tearing off */}
      <div className="absolute inset-0 pointer-events-none" aria-hidden style={{ zIndex: 2 }}>
        {leaves.map((lf) => {
          const lw = Ww * 0.42, lh = lw * LEAF.h / LEAF.w;
          return (
            <motion.div key={lf.id} className="absolute" style={{ left: dialX - lw / 2, top: dialY - lh / 2, width: lw, height: lh, filter: 'drop-shadow(0 6px 8px rgba(0,0,0,.5))' }}
              initial={{ x: 0, y: 0, scale: 0.5, rotate: 0, opacity: 0 }} animate={{ x: lf.tx, y: lf.ty, scale: 1.1, rotate: lf.rot, opacity: [0, 1, 1, 0] }} transition={{ duration: 0.9, ease: 'easeOut', opacity: { times: [0, 0.15, 0.7, 1], duration: 0.9 } }}>
              <img src={`${P}leaf.webp`} alt="" draggable={false} className="absolute inset-0 w-full h-full" style={{ maxWidth: 'none' }} />
              <div className="absolute left-0 right-0 text-center" style={{ top: '34%', color: '#3b2a1c', fontFamily: "'Cormorant Garamond', serif", fontWeight: 700, lineHeight: 1 }}>
                <div style={{ fontSize: lw * 0.27, letterSpacing: '.04em' }}>{monthName(lf.idx).slice(0, 3).toUpperCase()}</div>
                <div style={{ fontSize: lw * 0.11, marginTop: lw * 0.03, color: '#8b5a2b' }}>{yearOf(lf.idx)}</div>
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* The watch, hanging on its chain */}
      <motion.div className="absolute pointer-events-none" style={{ left: wl, top: 0, width: Ww, height: Hw, zIndex: 3, transformOrigin: '50% 0%' }}
        initial={{ rotate: -1 }} animate={{ rotate: [-1, 1], filter: `brightness(${dim})` }}
        transition={{ rotate: { duration: 3.4, repeat: Infinity, repeatType: 'mirror', ease: 'easeInOut' }, filter: { duration: 0.3 } }}>
        <div className="absolute" style={{ left: Ww * 0.1, right: Ww * 0.1, top: Hw * 0.9, height: Hw * 0.06, borderRadius: '50%', background: 'radial-gradient(ellipse at center, rgba(0,0,0,.45) 0%, rgba(0,0,0,0) 70%)' }} />
        <img src={`${P}watch.webp`} alt="" draggable={false} className="absolute inset-0 w-full h-full" style={{ filter: 'drop-shadow(0 10px 16px rgba(0,0,0,.6))', maxWidth: 'none' }} />
        <div className="absolute text-center" aria-hidden style={{ left: (WP.subX - 80) * k, top: (WP.subY - 56) * k, width: 160 * k, color: '#3b2a1c', fontFamily: "'Cormorant Garamond', serif", fontWeight: 700, lineHeight: 1 }}>
          <div style={{ fontSize: 50 * k, paddingTop: 14 * k, letterSpacing: '.04em' }}>{monthName(cur).slice(0, 3).toUpperCase()}</div>
          <div style={{ fontSize: 28 * k, marginTop: 6 * k, color: '#7a5a3a' }}>{yearOf(cur)}</div>
        </div>
        {hand('hour', hourRot)}
        {hand('min', minRot)}
        {hand('sec', secRot)}
        <img src={`${P}glare.webp`} alt="" draggable={false} aria-hidden className="absolute pointer-events-none" style={{ left: (WP.cx - 365) * k, top: (WP.cy - 365) * k, width: 730 * k, opacity: 0.5, maxWidth: 'none' }} />
      </motion.div>

      {/* A ring on the crown so people know where to tap */}
      {stage === 'idle' && (
        <motion.span aria-hidden className="absolute pointer-events-none rounded-full" style={{ left: wl + WP.crownX * k - 26, top: WP.crownY * k - 26, width: 52, height: 52, border: '2px solid #FFE08A', zIndex: 4, boxShadow: '0 0 14px rgba(255,214,120,.7)' }}
          animate={{ scale: [0.7, 1.35], opacity: [0.9, 0] }} transition={{ duration: 1.5, repeat: Infinity, ease: 'easeOut' }} />
      )}

      {/* The month and year, counting down */}
      <div className="absolute text-center pointer-events-none" style={{ left: colX - Math.min(w * 0.9, 520) / 2, width: Math.min(w * 0.9, 520), top: readY, zIndex: 4, opacity: stage === 'note' || stage === 'read' ? 0 : 1, transition: 'opacity .4s' }}>
        <div style={{ overflow: 'hidden', height: monthFS * 1.15, filter: 'drop-shadow(0 3px 10px rgba(0,0,0,.8))' }}>
          <motion.p key={cur} initial={{ y: -monthFS * 0.7, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 0.14, ease: 'easeOut' }} style={{ fontFamily: "'Cormorant Garamond', serif", fontWeight: 700, fontSize: monthFS, letterSpacing: '.14em', lineHeight: 1.15, backgroundImage: GOLD, WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent', paddingLeft: '.14em' }}>{monthName(cur).toUpperCase()}</motion.p>
        </div>
        <p style={{ fontFamily: "'Cormorant Garamond', serif", fontWeight: 600, fontSize: monthFS * 0.62, letterSpacing: '.3em', marginTop: monthFS * 0.12, color: '#E9D6A4', textShadow: '0 2px 10px rgba(0,0,0,.9)', paddingLeft: '.3em' }}>{yearOf(cur)}</p>
        <motion.p initial={false} animate={{ opacity: stage === 'idle' ? 1 : 0 }} transition={{ duration: 0.3 }} className="font-hand" style={{ fontSize: Math.max(22, monthFS * 0.62), marginTop: monthFS * 0.5, color: '#FFE9B8', textShadow: '0 2px 12px rgba(0,0,0,.95)' }}>{content.sealHint || 'tap the crown to turn back time'}</motion.p>
        {stage === 'idle' && <p className="font-nunito font-semibold" style={{ fontSize: 14, marginTop: 6, color: '#E9D6A4', opacity: 0.85, textShadow: '0 2px 8px rgba(0,0,0,.9)' }}>a little something for {name}</p>}
      </div>

      {/* Flashes and gold confetti */}
      <div className="absolute inset-0 pointer-events-none" aria-hidden>
        {flashes.map((f) => (f.conf
          ? <motion.img key={f.id} src={`${P}c_gold.webp`} alt="" draggable={false} className="absolute" style={{ left: f.x - f.d / 2, top: f.y - f.d / 2, width: f.d, height: f.d, mixBlendMode: 'screen', maxWidth: 'none', zIndex: 7 }}
            initial={{ scale: 0.12, opacity: 0, y: 0 }} animate={{ scale: [0.12, 1, 1.12], opacity: [0, 1, 1, 0], y: [0, -f.d * 0.1, h * 0.2] }} transition={{ duration: 2.8, ease: 'easeOut' }} />
          : <motion.img key={f.id} src={`${P}glow.webp`} alt="" draggable={false} className="absolute" style={{ left: f.x - f.d / 2, top: f.y - f.d / 2, width: f.d, mixBlendMode: 'screen', maxWidth: 'none', zIndex: 7 }}
            initial={{ opacity: 0, scale: 0.3 }} animate={{ opacity: [0, 0.9, 0], scale: [0.3, 1, 1.25] }} transition={{ duration: 1.1, ease: 'easeOut' }} />))}
      </div>

      {/* A memory pops out of the dial */}
      {heroMem && (
        <motion.div key={`h${heroMem.i}`} className="absolute pointer-events-none" style={{ left: heroCx - heroW / 2, top: heroCy - heroH / 2, width: heroW, zIndex: 6 }}
          initial={{ x: dialX - heroCx, y: dialY - heroCy, scale: 0.12, rotate: -25, opacity: 0 }} animate={{ x: 0, y: 0, scale: 1, rotate: rotOf(heroMem.i), opacity: 1 }}
          transition={{ type: 'spring', stiffness: 330, damping: 21, mass: 0.7, opacity: { duration: 0.12 } }}>
          <Polaroid url={heroMem.url} caption={heroMem.caption} idx={heroMem.idx} S={heroW} develop />
        </motion.div>
      )}

      {/* The memory lane along the bottom */}
      {lane.map((mi, order) => {
        const m = mems.find((q) => q.i === mi); if (!m) return null;
        const slot = lane.length - 1 - order;
        const sx = laneX0 + slot * gap;
        const off = sx > w - S * 0.2;
        return (
          <motion.button key={`l${mi}`} type="button" aria-label={m.caption ? `Open photo: ${m.caption}` : `Open memory ${order + 1}`} onClick={() => setZoom({ url: m.url, caption: m.caption })}
            className="absolute block" style={{ left: 0, top: 0, width: S, zIndex: 9, touchAction: 'manipulation', pointerEvents: off || stage === 'spin' || stage === 'idle' ? 'none' : 'auto', transformOrigin: '50% 50%' }}
            initial={{ x: heroCx - S / 2, y: heroCy - sH / 2, scale: heroW / S, rotate: rotOf(m.i), opacity: 1 }}
            animate={{ x: sx - S / 2, y: laneY - sH / 2, scale: 1, rotate: rotOf(m.i) * 0.8, opacity: off || stage === 'read' ? 0 : 1 }}
            transition={{ type: 'spring', stiffness: 260, damping: 24, mass: 0.7, opacity: { duration: 0.3 } }}>
            <Polaroid url={m.url} caption="" idx={m.idx} S={S} small />
          </motion.button>
        );
      })}

      {/* The paper card with its ribbon drops out of the watch */}
      {(stage === 'note' || stage === 'read') && (
        <motion.div className="absolute pointer-events-none" style={{ left: cardCx - cardW / 2, top: cardCy - cardH / 2, width: cardW, height: cardH, zIndex: 6 }}
          initial={{ x: dialX - cardCx, y: dialY - cardCy, scale: 0.2, rotate: -40, opacity: 0 }}
          animate={stage === 'note' ? { x: 0, y: 0, scale: 1, rotate: -3, opacity: 1 } : { x: 0, y: -h * 0.04, scale: 1.25, rotate: 0, opacity: 0 }}
          transition={stage === 'note' ? { type: 'spring', stiffness: 90, damping: 12, mass: 1 } : { duration: 0.4 }}>
          <motion.img src={`${P}card_closed.webp`} alt="" draggable={false} className="absolute inset-0 w-full h-full" style={{ filter: 'drop-shadow(0 12px 16px rgba(0,0,0,.6))', maxWidth: 'none' }}
            animate={stage === 'note' ? { y: [0, -7, 0], rotate: [-1.2, 1.2, -1.2] } : {}} transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }} />
        </motion.div>
      )}
      {stage === 'note' && (
        <motion.p className="absolute left-0 right-0 text-center font-nunito font-bold pointer-events-none" style={{ left: colX - w / 2, top: cardCy + cardH / 2 + 18, zIndex: 6 }}
          initial={{ opacity: 0 }} animate={{ opacity: 1, y: [0, -4, 0] }} transition={{ opacity: { delay: 1.0, duration: 0.4 }, y: { duration: 1.4, repeat: Infinity, ease: 'easeInOut' } }}>
          <span className="rounded-full" style={{ fontSize: 15, color: '#FFF4DC', background: 'rgba(18,10,4,.7)', padding: '5px 16px' }}>a note for you, tap to open</span>
        </motion.p>
      )}

      {/* Tap anywhere */}
      {interactive && (
        <div role="button" tabIndex={0} aria-label={aria} onClick={onTap} onKeyDown={onKey}
          className="absolute inset-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#FFD25E]" style={{ zIndex: 8, cursor: 'pointer', background: 'transparent', touchAction: 'manipulation' }} />
      )}

      {/* The letter on brown paper */}
      <div ref={scroller} className="absolute inset-0 overflow-y-auto overflow-x-hidden" style={{ zIndex: 10, scrollbarWidth: 'none', overscrollBehavior: 'contain', pointerEvents: letter ? 'auto' : 'none' }}>
        <div className="flex justify-center" style={{ padding: `${Math.max(14, h * 0.03)}px 0 56px` }}>
          <motion.div initial={false} animate={letter ? { opacity: 1, y: 0, rotate: 0 } : { opacity: 0, y: 36, rotate: -1.5 }} transition={{ duration: 0.7, ease: [0.2, 0.7, 0.2, 1] }}
            style={{ position: 'relative', width: Sw, filter: 'drop-shadow(0 18px 30px rgba(0,0,0,.6))' }}>
            <img src={`${P}paper_top.webp`} alt="" draggable={false} className="block w-full" style={{ maxWidth: 'none' }} />
            <div style={{ marginTop: -1, marginBottom: -1, backgroundImage: `url(${P}paper_mid.webp)`, backgroundSize: '100% auto', backgroundRepeat: 'repeat-y' }}>
              <div style={{ padding: `0 ${Sw * 0.12}px`, color: INK, textAlign: 'left' }}>
                {content.heading && <p className="text-center" style={{ fontFamily: "'Cormorant Garamond', serif", fontStyle: 'italic', fontWeight: 600, fontSize: fs * 1.9, lineHeight: 1.1, color: WINE }}>{content.heading}</p>}
                <p className="font-['Great_Vibes'] leading-tight" style={{ fontSize: fs * 2.3, marginTop: fs * 0.9, color: WINE }}>Dear {content.recipient || 'friend'},</p>
                {paragraphs.map((x, i) => (
                  <p key={i} className="font-['Cormorant_Garamond'] font-medium" style={{ fontSize: fs * 1.14, lineHeight: 1.5, marginTop: i === 0 ? fs * 0.9 : fs * 0.75 }}><RichText text={x} strongClassName="font-bold" /></p>
                ))}
                {chrono.length > 0 && (
                  <div style={{ marginTop: fs * 1.6 }}>
                    {content.memoriesTitle && <p className="font-['Great_Vibes'] leading-tight text-center" style={{ fontSize: fs * 2, color: WINE }}>{content.memoriesTitle}</p>}
                    <div className="flex flex-col" style={{ marginTop: fs * 0.9, gap: fs * 1.5 }}>
                      {chrono.map((m, i) => (
                        <div key={m.i} style={{ width: '80%', alignSelf: i % 2 ? 'flex-end' : 'flex-start' }}>
                          <p className="font-['Cormorant_Garamond'] font-bold" style={{ fontSize: fs * 0.82, letterSpacing: '.22em', color: WINE, marginBottom: fs * 0.4, textAlign: i % 2 ? 'right' : 'left' }}>{monthName(m.idx).toUpperCase()} {yearOf(m.idx)}</p>
                          <motion.button type="button" onClick={() => setZoom({ url: m.url, caption: m.caption })} aria-label={m.caption ? `Open photo: ${m.caption}` : `Open memory ${i + 1}`}
                            className="block w-full text-left" initial={false} animate={letter ? { opacity: 1, y: 0, rotate: i % 2 ? 2.2 : -2.2 } : { opacity: 0, y: 24, rotate: 0 }} transition={{ duration: 0.7, delay: letter ? 0.5 + Math.min(i, 5) * 0.12 : 0 }}
                            style={{ filter: 'drop-shadow(0 8px 14px rgba(60,35,10,.35))' }}>
                            <Polaroid url={m.url} caption={m.caption} idx={m.idx} S={Sw * 0.76 * 0.8} letter fs={fs} />
                          </motion.button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                {wishes.length > 0 && (
                  <div style={{ marginTop: fs * 1.6 }}>
                    <p className="font-['Great_Vibes'] leading-tight" style={{ fontSize: fs * 1.95, color: WINE }}>{content.wishesTitle}</p>
                    <ul style={{ marginTop: fs * 0.4 }}>
                      {wishes.map((x, i) => (
                        <li key={i} className="font-['Cormorant_Garamond'] font-medium flex gap-2.5" style={{ fontSize: fs * 1.1, lineHeight: 1.4, marginTop: fs * 0.55 }}>
                          <span aria-hidden style={{ color: WINE, flex: 'none', transform: 'translateY(1px)' }}>&#10022;</span><span><RichText text={x} strongClassName="font-bold" /></span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                <p className="font-['Cormorant_Garamond'] italic" style={{ fontSize: fs * 1.14, marginTop: fs * 1.6, color: '#5a4026' }}>{content.closing}</p>
                <p className="font-['Great_Vibes'] leading-tight" style={{ fontSize: fs * 2.5, color: WINE }}>{content.signature}</p>
                {content.ps && <p className="font-hand" style={{ fontSize: fs * 1.25, marginTop: fs * 0.6, color: '#5a4026' }}>{content.ps}</p>}
                <button type="button" onClick={() => { scroller.current?.scrollTo({ top: 0 }); reset(); }} className="font-['Cormorant_Garamond'] italic block mx-auto underline underline-offset-4" style={{ marginTop: fs * 1.8, paddingBottom: fs * 0.6, fontSize: fs * 1.08, color: WINE }}>Turn back time again</button>
              </div>
            </div>
            <img src={`${P}paper_bot.webp`} alt="" draggable={false} className="block w-full" style={{ maxWidth: 'none' }} />
          </motion.div>
        </div>
      </div>

      {zoom && (
        <motion.div className="absolute inset-0 flex flex-col items-center justify-center p-5" style={{ zIndex: 30, background: 'rgba(8,4,2,.9)' }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} onClick={() => setZoom(null)}>
          <button type="button" aria-label="Close the photo" onClick={() => setZoom(null)} className="absolute w-11 h-11 rounded-full text-2xl leading-none flex items-center justify-center" style={{ top: 12, right: 12, background: 'rgba(251,233,198,.95)', color: '#7a5a14' }}>&times;</button>
          <img src={zoom.url} alt={zoom.caption || 'Memory'} draggable={false} style={{ maxWidth: '100%', maxHeight: '82%', objectFit: 'contain', boxShadow: '0 20px 50px rgba(0,0,0,.6)', border: '8px solid #fffdf7' }} />
          {zoom.caption && <p className="font-hand mt-4 text-center" style={{ fontSize: 24, color: '#F6E3B4' }}>{zoom.caption}</p>}
        </motion.div>
      )}

      <AudioDock variant="gold" />
    </div>
  );
}

/** A polaroid: the photo, then the caption and the month it belongs to. */
function Polaroid({ url, caption, idx, S, small, letter, fs, develop }: { url: string; caption: string; idx: number; S: number; small?: boolean; letter?: boolean; fs?: number; develop?: boolean }) {
  return (
    <div className="relative bg-[#fffdf7]" style={{ width: S, padding: `${S * 0.06}px ${S * 0.06}px 0`, boxShadow: small ? '0 4px 10px rgba(0,0,0,.55)' : '0 10px 24px rgba(0,0,0,.55), 0 0 0 1px rgba(0,0,0,.1)' }}>
      {!small && <span aria-hidden className="absolute" style={{ left: '50%', top: -S * 0.035, width: S * 0.3, height: S * 0.075, transform: 'translateX(-50%) rotate(-3deg)', background: 'rgba(244,205,150,.82)', boxShadow: '0 1px 2px rgba(0,0,0,.2)' }} />}
      <motion.img src={url} alt={caption || 'Memory'} draggable={false} className="block w-full object-cover bg-[#eadfce]" style={{ aspectRatio: '1 / 1', objectPosition: 'center 38%' }}
        initial={develop ? { filter: 'sepia(1) brightness(.3) blur(7px)' } : false} animate={{ filter: 'sepia(0) brightness(1) blur(0px)' }} transition={{ duration: 1.1, delay: 0.15, ease: 'easeOut' }} />
      <div className="flex flex-col items-center justify-center text-center" style={{ height: S * 0.2 }}>
        {small
          ? <span style={{ fontFamily: "'Cormorant Garamond', serif", fontWeight: 700, fontSize: S * 0.115, letterSpacing: '.12em', color: WINE }}>{monthName(idx).slice(0, 3).toUpperCase()} {String(yearOf(idx)).slice(2)}</span>
          : (
            <>
              {caption && <span className="font-hand truncate max-w-full" style={{ fontSize: letter ? (fs || 16) * 1.25 : S * 0.1, lineHeight: 1, color: '#4b3523' }}>{caption}</span>}
              {!letter && <span style={{ fontFamily: "'Cormorant Garamond', serif", fontWeight: 700, fontSize: S * 0.052, letterSpacing: '.2em', color: WINE, marginTop: S * 0.012 }}>{monthName(idx).toUpperCase()} {yearOf(idx)}</span>}
            </>
          )}
      </div>
    </div>
  );
}
