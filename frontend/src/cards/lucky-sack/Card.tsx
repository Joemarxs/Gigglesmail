import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { motion } from 'framer-motion';
import type { TargetAndTransition } from 'framer-motion';
import { AudioDock, useCardAudio } from '@/templates/shared/audio';
import { RichText, isSafeUrl } from '@/templates/shared/RichText';

interface Content {
  recipient: string; sender: string; year: string; sealHint: string;
  heading: string; paragraphs: string[];
  memoriesTitle: string; photos: { url: string; caption: string }[];
  wishesTitle: string; wishes: string[];
  closing: string; signature: string; ps: string;
}

const P = '/pack/lucky-sack/';
/** Each cut-out picture: its size, and for the ones that sit on the sack, where the sack's middle and bottom are and how wide it is. */
const POSE = {
  carry: { w: 527, h: 639 },
  closed: { w: 701, h: 670, sx: 350.1, sb: 628.7, sw: 525.2 },
  open: { w: 582, h: 666, sx: 291.8, sb: 616.6, sw: 580.2 },
  look: { w: 842, h: 623, sx: 568.7, sb: 589.1, sw: 418.0 },
  peek: { w: 536, h: 676, sx: 267.6, sb: 638.6, sw: 536.2 },
  dive: { w: 598, h: 711, sx: 298.9, sb: 663.8, sw: 475.8 },
  hold: { w: 669, h: 691 },
  toss: { w: 574, h: 653 },
};
const WIN = { cx: 0.506, cy: 0.5248, w: 0.3041, h: 0.306, ang: -4.708 };   // the white window of the polaroid the cat holds
const SCROLL = { rodAspect: 125 / 1073, rolledAspect: 327 / 1300 };
const GOLD = 'linear-gradient(180deg,#fff3c4 0%,#f6d27a 45%,#d9a13a 100%)';

type Stage = 'walk' | 'closed' | 'open' | 'look' | 'peek' | 'dive' | 'hold' | 'toss' | 'scroll' | 'read';
type Kind = 'gold' | 'pink';
interface Ev { t: number; k: Kind; x: number; y: number; s: number; d?: number }
interface Conf { k: 'c_gold' | 'c_hearts'; s: number; drift: number; ox: number; oy: number }
interface Burst { x: number; y: number; d: number }
type Live = { id: number; ev: Ev } | { id: number; conf: Conf } | { id: number; burst: Burst } | { id: number; shower: true };

const SHOW: Ev[] = [
  { t: 500, k: 'gold', x: 0.5, y: 0.2, s: 0.95 },
  { t: 1050, k: 'pink', x: 0.2, y: 0.3, s: 0.7 },
  { t: 1500, k: 'gold', x: 0.8, y: 0.25, s: 0.68 },
  { t: 2400, k: 'pink', x: 0.74, y: 0.13, s: 0.72 },
  { t: 3000, k: 'gold', x: 0.27, y: 0.16, s: 0.72 },
  { t: 3900, k: 'pink', x: 0.5, y: 0.22, s: 1.2, d: 1 },
];
const AMBIENT: Kind[] = ['gold', 'pink', 'gold', 'pink'];
/** Where each memory print lands: f is across the pile zone (0 to 1), row 0 is the front edge of the floor, row 1 is beside the sack */
const PILE = [
  { f: 0.16, row: 0, r: -8 }, { f: 0.84, row: 0, r: 7 }, { f: 0.0, row: 1, r: 6 },
  { f: 1.0, row: 1, r: -6 }, { f: 0.38, row: 0, r: 4 }, { f: 0.62, row: 0, r: -4 },
];

export default function LuckySack({ content }: { content: Content }) {
  const audio = useCardAudio();
  const root = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const timers = useRef<number[]>([]);
  const idc = useRef(0);
  const touched = useRef(false);
  const clothRef = useRef<HTMLDivElement>(null);
  const endRodRef = useRef<HTMLImageElement>(null);
  const actx = useRef<AudioContext | null>(null);
  const stageRef = useRef<Stage>('walk');
  const idxRef = useRef(0);
  const busy = useRef(false);
  const [size, setSize] = useState({ w: 390, h: 780 });
  const [stage, setStageState] = useState<Stage>('walk');
  const [run, setRun] = useState(0);
  const [round, setRound] = useState(0);
  const [pile, setPile] = useState<number[]>([]);
  const [bump, setBump] = useState(0);
  const [hero, setHero] = useState(false);
  const [letter, setLetter] = useState(false);
  const [zoom, setZoom] = useState<{ url: string; caption: string } | null>(null);
  const [live, setLive] = useState<Live[]>([]);

  const photos = (content.photos || []).filter((x) => isSafeUrl(x.url)).slice(0, 6);
  const n = photos.length;
  const photosRef = useRef(photos); photosRef.current = photos;

  const setStage = useCallback((s: Stage) => { stageRef.current = s; setStageState(s); }, []);
  const later = useCallback((fn: () => void, ms: number) => { timers.current.push(window.setTimeout(fn, ms)); }, []);

  useLayoutEffect(() => {
    const el = root.current; if (!el) return;
    const read = () => setSize({ w: el.clientWidth || window.innerWidth, h: el.clientHeight || window.innerHeight });
    read();
    const ro = new ResizeObserver(read); ro.observe(el);
    return () => ro.disconnect();
  }, []);
  useEffect(() => () => { timers.current.forEach((t) => window.clearTimeout(t)); try { actx.current?.close(); } catch { /* ignore */ } }, []);

  // ---- Layout ----
  const { w, h } = size;
  const portrait = w / h < 0.85;
  const u = Math.min(w * 0.94, h * 0.5, 560);
  const ground = h * 0.87;
  const Wt = 0.52 * u;
  const ax = w / 2 + 0.08 * u;
  const lay = (k: 'closed' | 'open' | 'look' | 'peek' | 'dive') => {
    const p = POSE[k]; const f = Wt / p.sw;
    return { left: ax - p.sx * f, top: ground - p.sb * f, width: p.w * f, height: p.h * f };
  };
  const carryW = 0.8 * u, carryH = carryW * POSE.carry.h / POSE.carry.w;
  const holdW = 0.95 * u, holdH = holdW * POSE.hold.h / POSE.hold.w, holdL = w / 2 - holdW / 2, holdT = ground + 8 - holdH;
  const tossW = 0.95 * u, tossH = tossW * POSE.toss.h / POSE.toss.w;
  const rollW = Math.min(w * 0.9, u * 0.95), rollH = rollW * SCROLL.rolledAspect;
  const mouthY = lay('open').top + lay('open').height * 0.13;

  // ---- Small sounds made in the browser ----
  const ensureAudio = () => {
    try {
      if (!actx.current) { const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext; if (AC) actx.current = new AC(); }
      if (actx.current?.state === 'suspended') void actx.current.resume();
    } catch { /* silence is fine */ }
  };
  const jingle = (count = 5, vol = 0.07) => {
    const c = actx.current; if (!c) return;
    try {
      for (let i = 0; i < count; i++) {
        const t = c.currentTime + i * 0.055 + Math.random() * 0.02;
        const f = 1800 + Math.random() * 1700;
        [1, 2.4].forEach((m, j) => {
          const o = c.createOscillator(), g = c.createGain();
          o.type = 'sine'; o.frequency.value = f * m;
          g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol / (j + 1), t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
          o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + 0.4);
        });
      }
    } catch { /* ignore */ }
  };
  const thump = () => {
    const c = actx.current; if (!c) return;
    try {
      const t = c.currentTime, o = c.createOscillator(), g = c.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(48, t + 0.2);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.3, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.26);
      o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + 0.3);
    } catch { /* ignore */ }
  };
  const buzz = (p: number | number[]) => { try { navigator.vibrate?.(p); } catch { /* ignore */ } };

  // ---- Effects ----
  const push = useCallback((item: Live, life: number) => {
    setLive((l) => [...l.slice(-11), item]);
    later(() => setLive((l) => l.filter((x) => x.id !== item.id)), life);
  }, [later]);
  const launch = useCallback((ev: Ev) => push({ id: ++idc.current, ev }, 4200), [push]);
  const confetti = useCallback((conf: Conf) => push({ id: ++idc.current, conf }, 3400), [push]);
  const burst = useCallback((x: number, y: number, d: number) => push({ id: ++idc.current, burst: { x, y, d } }, 1600), [push]);
  const shower = useCallback(() => push({ id: ++idc.current, shower: true }, 4200), [push]);

  // ---- The story ----
  const intro = useCallback(() => {
    timers.current.forEach((t) => window.clearTimeout(t)); timers.current = [];
    busy.current = false; idxRef.current = 0; touched.current = false;
    setLive([]); setPile([]); setRound(0); setHero(false); setLetter(false);
    setStage('walk'); setRun((r) => r + 1);
    later(() => { setStage('closed'); setBump((b) => b + 1); burst(root.current?.clientWidth ? root.current.clientWidth / 2 + 0.08 * Math.min(root.current.clientWidth * 0.94, root.current.clientHeight * 0.5, 560) : 200, (root.current?.clientHeight || 780) * 0.84, 0.4 * 300); thump(); buzz(25); }, 2900);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [later, burst, setStage]);
  useEffect(() => { intro(); }, [intro]);

  const finish = () => {
    setStage('toss'); busy.current = true;
    const cx = w / 2, cy = h * 0.55;
    ensureAudio(); jingle(9, 0.09); buzz([30, 40, 30, 40, 80]);
    burst(cx, cy, u * 1.1); shower();
    SHOW.forEach((ev) => later(() => launch(ev), ev.t));
    later(() => confetti({ k: 'c_gold', s: 2.2, drift: 0.2, ox: cx, oy: cy }), 700);
    later(() => confetti({ k: 'c_hearts', s: 2.6, drift: 0.26, ox: cx, oy: cy }), 1300);
    later(() => setHero(true), 1500);
    later(() => { setStage('scroll'); busy.current = false; jingle(5, 0.07); buzz(25); burst(ax, mouthY, u * 0.8); }, 2800);
  };

  const unwrap = () => {
    if (stageRef.current !== 'scroll') return;
    setStage('read'); ensureAudio(); jingle(6, 0.06); buzz([15, 25, 15]);
    burst(w / 2, h * 0.5, u * 0.9);
    later(() => setLetter(true), 350);
    later(() => scroller.current?.scrollTo({ top: Math.round(h * 0.84), behavior: 'smooth' }), 900);
  };

  const flyAway = () => {
    if (stageRef.current !== 'hold') return;
    const i = idxRef.current;
    setPile((p) => [...p, i]);
    ensureAudio(); jingle(3, 0.05);
    idxRef.current = i + 1; setRound(i + 1);
    burst(w / 2, ground - holdH * 0.3, u * 0.5);
    if (i + 1 < photosRef.current.length) { setStage('peek'); busy.current = false; later(() => getMemory(), 20); }
    else later(() => finish(), 150);
  };

  const getMemory = () => {
    if (busy.current || stageRef.current !== 'peek') return;
    busy.current = true; ensureAudio();
    setStage('dive'); jingle(6, 0.06); buzz(20);
    burst(ax, mouthY, u * 0.9);
    later(() => { setStage('hold'); busy.current = false; burst(w / 2, ground - holdH * 0.6, u * 0.7); jingle(3, 0.05); buzz(10); }, 170);
    const mine = idxRef.current;
    later(() => { if (stageRef.current === 'hold' && idxRef.current === mine) flyAway(); }, 170 + 270);
  };

  const openSack = () => {
    if (busy.current || stageRef.current !== 'closed') return;
    busy.current = true; ensureAudio(); audio.start();
    setStage('open'); jingle(8, 0.08); buzz([20, 30, 20]);
    burst(ax, mouthY, u * 1.1);
    later(() => setStage('look'), 450);
    later(() => {
      burst(ax, mouthY, u * 0.8);
      if (photosRef.current.length > 0) { setStage('peek'); busy.current = false; later(() => getMemory(), 20); } else finish();
    }, 1500);
  };

  const onTap = () => {
    const s = stageRef.current;
    if (s === 'closed') openSack();
    else if (s === 'peek') getMemory();
    else if (s === 'hold') flyAway();
    else if (s === 'scroll') unwrap();
  };
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onTap(); } };

  // The cloth rolls out as the reader scrolls: only the part above the bottom edge of the screen is shown, with the rolled end riding along
  const unrollToScroll = useCallback(() => {
    const el = scroller.current, cloth = clothRef.current, rod = endRodRef.current;
    if (!el || !cloth || !rod) return;
    const full = cloth.offsetHeight;
    const top = cloth.getBoundingClientRect().top - el.getBoundingClientRect().top;
    const reveal = Math.max(0, Math.min(full, el.clientHeight - top - rod.offsetHeight * 0.95));
    cloth.style.clipPath = `inset(0 0 ${full - reveal}px 0)`;
    rod.style.transform = `translateY(${reveal}px)`;
  }, []);
  useEffect(() => {
    unrollToScroll();
    const c = clothRef.current; if (!c) return;
    const ro = new ResizeObserver(unrollToScroll); ro.observe(c);
    return () => ro.disconnect();
  }, [unrollToScroll, letter, size]);

  // Fireworks keep going in the window while the sky is on screen
  useEffect(() => {
    if (stage !== 'scroll' && stage !== 'read') return;
    let k = 0;
    const id = window.setInterval(() => {
      const el = scroller.current;
      if (el && el.scrollTop > el.clientHeight * 0.5) return;
      const kind = AMBIENT[k++ % AMBIENT.length];
      launch({ t: 0, k: kind, x: 0.18 + ((k * 37) % 64) / 100, y: 0.12 + ((k * 23) % 24) / 100, s: 0.55 + ((k * 13) % 20) / 100, d: 0.01 });
    }, 2800);
    return () => window.clearInterval(id);
  }, [stage, launch]);

  // ---- Words ----
  const name = content.recipient || 'you';
  const interactive = stage === 'closed' || stage === 'peek' || stage === 'hold' || stage === 'scroll';
  let title = '';
  if (stage === 'walk') title = `somebody has a delivery for you, ${name}`;
  else if (stage === 'closed') title = content.sealHint || 'tap the sack to open it';
  else if (stage === 'open' || stage === 'look') title = 'what is in there?';
  else if (stage === 'peek') title = round === 0 ? 'found something!' : 'and another one…';
  else if (stage === 'dive') title = 'rummaging…';
  else if (stage === 'scroll') title = '';
  else if (stage === 'hold') title = photos[round]?.caption || 'a memory for you';
  const hs = Math.min(w, h * 0.62);
  const Sw = Math.min(w * 0.98, 560);
  const fs = Math.max(15.5, Math.min(19, Sw * 0.72 / 22));
  const paragraphs = (content.paragraphs || []).filter(Boolean);
  const wishes = (content.wishes || []).filter(Boolean);
  const yearText = content.year || '';
  const aria = stage === 'closed' ? 'Tap the sack to open it' : stage === 'peek' ? 'Skip ahead to the next memory' : stage === 'hold' ? 'Skip ahead' : stage === 'scroll' ? 'Tap to unwrap the scroll' : 'Lucky sack card';

  const show = (s: Stage) => stage === s;
  const pl = (k: 'closed' | 'open' | 'look' | 'peek' | 'dive') => lay(k);

  return (
    <div ref={root} className="relative w-full h-screen h-[100dvh] overflow-hidden select-none" style={{ background: '#1a1008' }}>
      <img src={`${P}${portrait ? 'room_snow_port' : 'room_snow'}.webp`} alt="" draggable={false} className="absolute inset-0 w-full h-full object-cover pointer-events-none" />
      <div className="absolute inset-0 pointer-events-none" style={{ background: 'linear-gradient(180deg, rgba(6,4,2,.45) 0%, rgba(6,4,2,.05) 38%, rgba(0,0,0,0) 60%), radial-gradient(ellipse at 50% 72%, rgba(0,0,0,0) 50%, rgba(3,2,1,.5) 100%)' }} />
      <motion.img src={`${P}sparkle.webp`} alt="" draggable={false} aria-hidden className="absolute pointer-events-none"
        style={{ left: 0, top: -h * 0.04, width: Math.max(w, h * 1.78), height: h * 1.08, maxWidth: 'none', objectFit: 'cover', mixBlendMode: 'screen', zIndex: 1 }}
        initial={false} animate={{ opacity: stage === 'scroll' || stage === 'read' || stage === 'toss' ? 0.85 : 0.3, y: [0, -h * 0.03, 0] }} transition={{ opacity: { duration: 0.6 }, y: { duration: 14, repeat: Infinity, ease: 'easeInOut' } }} />

      {/* What is happening, in a few words */}
      <motion.div key={title} className="absolute left-0 right-0 text-center pointer-events-none px-6" style={{ top: Math.max(14, h * 0.06), zIndex: 3 }}
        initial={{ opacity: 0, y: -8 }} animate={{ opacity: title ? 1 : 0, y: 0 }} transition={{ duration: 0.4 }}>
        <p className={stage === 'hold' ? 'font-hand' : 'font-bubblegum'} style={{ fontSize: stage === 'hold' ? Math.max(28, Math.min(44, hs / 12)) : Math.max(24, Math.min(38, hs / 13)), color: '#FFE9B8', textShadow: '0 2px 16px rgba(0,0,0,.95)', lineHeight: 1.15 }}>{title}</p>
        {(stage === 'peek' || stage === 'hold' || stage === 'dive') && n > 0 && (
          <p className="font-nunito font-bold inline-block mt-2 rounded-full" style={{ fontSize: 14, color: '#FFF4DC', background: 'rgba(18,10,4,.6)', padding: '3px 14px' }}>memory {Math.min(round + 1, n)} of {n}</p>
        )}
      </motion.div>

      {/* Coin bursts, fireworks, confetti */}
      <div className="absolute inset-0 pointer-events-none" aria-hidden>
        {live.map((it) => 'ev' in it
          ? <Rocket key={it.id} ev={it.ev} w={w} h={h} base={Math.min(w * 1.05, h * 0.74)} ox={w / 2} oy={ground - holdH * 0.5} />
          : 'conf' in it ? <ConfettiPiece key={it.id} c={it.conf} h={h} W={u * 0.9} />
            : 'burst' in it ? <CoinBurst key={it.id} b={it.burst} />
              : <CoinShower key={it.id} h={h} />)}
      </div>

      {/* Floor shadow of the sack */}
      <div className="absolute pointer-events-none" aria-hidden style={{ left: ax - Wt * 0.62, top: ground - Wt * 0.07, width: Wt * 1.24, height: Wt * 0.16, borderRadius: '50%', background: 'radial-gradient(ellipse at center, rgba(0,0,0,.55) 0%, rgba(0,0,0,0) 70%)', zIndex: 3, opacity: show('walk') || show('toss') || show('hold') ? 0 : 1, transition: 'opacity .3s' }} />

      {/* 1. The cat walks in with the sack on its back */}
      <motion.div key={run} className="absolute pointer-events-none" style={{ left: w / 2 - carryW / 2, top: ground - carryH, width: carryW, height: carryH, zIndex: 4 }}
        initial={{ x: -(w / 2 + carryW), opacity: 1 }} animate={stage === 'walk' ? { x: 0, opacity: 1 } : { x: 0, opacity: 0 }}
        transition={stage === 'walk' ? { x: { duration: 2.7, ease: [0.25, 0.55, 0.35, 1] } } : { opacity: { duration: 0.18 } }}>
        <div className="absolute" style={{ left: '10%', right: '4%', bottom: -carryH * 0.01, height: carryH * 0.08, borderRadius: '50%', background: 'radial-gradient(ellipse at center, rgba(0,0,0,.5) 0%, rgba(0,0,0,0) 70%)' }} />
        <motion.img src={`${P}carry.webp`} alt="" draggable={false} className="absolute inset-0 w-full h-full" style={{ transformOrigin: '50% 100%', filter: 'drop-shadow(0 6px 8px rgba(0,0,0,.4))' }}
          animate={stage === 'walk' ? { y: [0, -carryH * 0.035, 0], rotate: [-1.6, 1.6, -1.6] } : { y: 0, rotate: 0 }}
          transition={stage === 'walk' ? { duration: 0.46, repeat: Infinity, ease: 'easeInOut' } : { duration: 0.15 }} />
      </motion.div>

      {/* 2. The sack lands, is opened, and the cat looks in */}
      <Pose name="closed" box={pl('closed')} on={show('closed')} z={4}
        animate={show('closed') ? { opacity: 1, y: 0, scaleY: 1, rotate: 0 } : { opacity: 0 }} key={`c${bump}`} pulse={show('closed')} drop />
      <Pose name="open" box={pl('open')} on={show('open') || show('scroll') || show('read')} z={4}
        animate={show('open') ? { opacity: 1, scale: [1, 1.04, 1] } : show('scroll') || show('read') ? { opacity: 1 } : { opacity: 0 }} />
      <Pose name="look" box={pl('look')} on={show('look')} z={5} animate={show('look') ? { opacity: 1, x: 0 } : { opacity: 0, x: -30 }} />
      <Pose name="peek" box={pl('peek')} on={show('peek')} z={5} animate={show('peek') ? { opacity: 1, y: [0, -3, 0] } : { opacity: 0 }} bob />
      <Pose name="dive" box={pl('dive')} on={show('dive')} z={5} animate={show('dive') ? { opacity: 1, rotate: [-3, 3, -3, 3, 0] } : { opacity: 0 }} wobble />

      {/* 3. The cat holds up a memory in a polaroid */}
      <motion.div className="absolute pointer-events-none" style={{ left: holdL, top: holdT, width: holdW, height: holdH, zIndex: 5, transformOrigin: '50% 100%' }}
        initial={false} animate={show('hold') ? { opacity: 1, scale: 1, y: 0 } : { opacity: 0, scale: 0.94, y: 8 }} transition={{ duration: show('hold') ? 0.08 : 0.05, ease: 'easeOut' }}>
        <img src={`${P}hold.webp`} alt="" draggable={false} className="absolute inset-0 w-full h-full" style={{ filter: 'drop-shadow(0 6px 8px rgba(0,0,0,.4))' }} />
        {photos[round] && (
          <div className="absolute inset-0" style={{ WebkitMaskImage: `url(${P}hold_mask.png)`, maskImage: `url(${P}hold_mask.png)`, WebkitMaskSize: '100% 100%', maskSize: '100% 100%' }}>
            <div className="absolute" style={{ left: `${(WIN.cx - WIN.w * 0.54) * 100}%`, top: `${(WIN.cy - WIN.h * 0.54) * 100}%`, width: `${WIN.w * 1.08 * 100}%`, height: `${WIN.h * 1.08 * 100}%`, transform: `rotate(${WIN.ang}deg)`, backgroundImage: `url(${photos[round].url})`, backgroundSize: 'cover', backgroundPosition: 'center' }} />
          </div>
        )}
      </motion.div>

      {/* 4. The finale: the cat leaps out of the sack */}
      <motion.img src={`${P}toss.webp`} alt="" draggable={false} className="absolute pointer-events-none"
        style={{ left: w / 2 - tossW / 2, top: h * 0.55 - tossH / 2, width: tossW, height: tossH, zIndex: 9, filter: 'drop-shadow(0 8px 10px rgba(0,0,0,.4))' }}
        initial={false} animate={show('toss') ? { opacity: 1, y: [h * 0.1, -h * 0.05, 0, -h * 0.02, 0], rotate: [-8, 5, -2, 3, 0], scale: [0.8, 1.05, 1] } : { opacity: 0, y: -h * 0.05 }}
        transition={show('toss') ? { duration: 1.6, ease: 'easeOut', opacity: { duration: 0.2 } } : { duration: 0.6 }} />

      {/* The memories land on the floor; tap one to see it big */}
      {pile.map((i) => {
        const pos = PILE[i % PILE.length], S = Math.min(u * 0.34, h * 0.15);
        const zone = Math.min(w, u * 1.45);
        const tx = Math.max(S / 2 + 6, Math.min(w - S / 2 - 6, w / 2 + (pos.f - 0.5) * zone));
        const ty = pos.row === 0 ? h * 0.955 - S * 0.57 : ground - S * 0.1;
        const sx0 = holdL + WIN.cx * holdW, sy0 = holdT + WIN.cy * holdH, st = (WIN.w * holdW) / (S * 0.88);
        const ph = photos[i]; if (!ph) return null;
        return (
          <motion.button key={i} type="button" aria-label={ph.caption ? `Open photo: ${ph.caption}` : `Open memory ${i + 1}`} onClick={() => setZoom(ph)}
            className="absolute bg-[#fffdf7] block" style={{ left: tx - S / 2, top: ty - S * 0.57, width: S, padding: `${S * 0.06}px ${S * 0.06}px ${S * 0.2}px`, zIndex: 6, boxShadow: '0 8px 18px rgba(0,0,0,.55), 0 0 0 1px rgba(0,0,0,.12)', touchAction: 'manipulation' }}
            initial={{ x: sx0 - tx, y: sy0 - ty, scale: st, rotate: WIN.ang, opacity: 1 }} animate={{ x: 0, y: 0, scale: 1, rotate: pos.r }} transition={{ type: 'spring', stiffness: 520, damping: 28, mass: 0.6 }}>
            <span aria-hidden className="absolute" style={{ left: '50%', top: -S * 0.07, width: S * 0.36, height: S * 0.13, transform: 'translateX(-50%) rotate(-3deg)', background: 'rgba(244,205,150,.8)', boxShadow: '0 1px 2px rgba(0,0,0,.2)' }} />
            <img src={ph.url} alt={ph.caption || `Memory ${i + 1}`} draggable={false} className="block w-full object-cover bg-[#eadfce]" style={{ aspectRatio: '1 / 1' }} />
          </motion.button>
        );
      })}

      {/* The rolled cloth scroll comes out of the sack */}
      {(show('scroll') || show('read')) && (
        <motion.div className="absolute pointer-events-none" style={{ left: w / 2 - rollW / 2, top: h * 0.5 - rollH / 2, width: rollW, height: rollH, zIndex: 6 }}
          initial={{ x: ax - w / 2, y: mouthY - h * 0.5, scale: 0.25, rotate: -40, opacity: 0 }}
          animate={show('scroll') ? { x: 0, y: 0, scale: 1, rotate: -4, opacity: 1 } : { x: 0, y: -h * 0.06, scale: 1.15, rotate: 0, opacity: 0 }}
          transition={show('scroll') ? { type: 'spring', stiffness: 90, damping: 11, mass: 1 } : { duration: 0.35 }}>
          <motion.img src={`${P}scroll_rolled.webp`} alt="" draggable={false} className="absolute inset-0 w-full h-full" style={{ filter: 'drop-shadow(0 10px 14px rgba(0,0,0,.55))' }}
            animate={show('scroll') ? { y: [0, -8, 0], rotate: [-1.5, 1.5, -1.5] } : {}} transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }} />
        </motion.div>
      )}

      {show('scroll') && (
        <motion.p className="absolute left-0 right-0 text-center font-nunito font-bold pointer-events-none" style={{ top: h * 0.5 + rollH / 2 + 18, zIndex: 6 }}
          initial={{ opacity: 0 }} animate={{ opacity: 1, y: [0, -4, 0] }} transition={{ opacity: { delay: 1.1, duration: 0.4 }, y: { duration: 1.4, repeat: Infinity, ease: 'easeInOut' } }}>
          <span className="rounded-full" style={{ fontSize: 15, color: '#FFF4DC', background: 'rgba(18,10,4,.65)', padding: '5px 16px' }}>a letter for you, tap to unwrap</span>
        </motion.p>
      )}

      {/* Tap anywhere */}
      {interactive && (
        <div role="button" tabIndex={0} aria-label={aria} onClick={onTap} onKeyDown={onKey}
          className="absolute inset-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#FFD25E]" style={{ zIndex: 8, cursor: 'pointer', background: 'transparent', touchAction: 'manipulation' }} />
      )}

      {/* Greeting, then the letter */}
      <div ref={scroller} className="absolute inset-0 overflow-y-auto overflow-x-hidden" style={{ zIndex: 10, scrollbarWidth: 'none', overscrollBehavior: 'contain', pointerEvents: letter ? 'auto' : 'none' }}
        onScroll={unrollToScroll} onTouchStart={() => { touched.current = true; }} onWheel={() => { touched.current = true; }}>
        <div className="relative flex flex-col items-center text-center" style={{ height: h, paddingTop: h * 0.1 }}>
          <motion.div initial={false} animate={hero ? { opacity: 1, y: 0, scale: 1 } : { opacity: 0, y: 14, scale: 0.94 }} transition={{ duration: 1.0, ease: [0.2, 0.7, 0.2, 1] }} style={{ filter: 'drop-shadow(0 4px 20px rgba(0,0,0,.75))' }}>
            <p className="font-bubblegum leading-none" style={{ fontSize: Math.max(32, Math.min(74, hs / 8.8)), whiteSpace: 'nowrap', backgroundImage: GOLD, WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent', padding: '0 .1em' }}>{content.heading}</p>
            {yearText && <p className="font-bubblegum leading-none" style={{ fontSize: Math.max(70, Math.min(124, hs / 3.1)), letterSpacing: '.05em', marginTop: '.1em', backgroundImage: GOLD, WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent' }}>{yearText}</p>}
            {content.recipient && <p className="font-nunito font-semibold" style={{ fontSize: 21, marginTop: 14, color: '#FFF1D6', textShadow: '0 1px 6px rgba(0,0,0,.9)' }}>for {content.recipient}</p>}
          </motion.div>
        </div>

        <div className="flex justify-center" style={{ padding: '0 0 48px' }}>
          <motion.div initial={false} animate={letter ? { opacity: 1 } : { opacity: 0 }} transition={{ duration: 0.3 }} style={{ position: 'relative', width: Sw, filter: 'drop-shadow(0 18px 26px rgba(0,0,0,.55))' }}>
            <img src={`${P}scroll_top.webp`} alt="" draggable={false} className="block w-full relative" style={{ zIndex: 2, maxWidth: 'none' }} />
            <div ref={clothRef} style={{ position: 'relative', marginTop: -Sw * SCROLL.rodAspect * 0.04, backgroundImage: `url(${P}cloth_tile.webp)`, backgroundSize: '100% auto', backgroundRepeat: 'repeat-y', clipPath: 'inset(0 0 100% 0)' }}>
              <div style={{ padding: `${Sw * 0.07}px ${Sw * 0.14}px ${Sw * 0.08}px`, color: '#3a2714', textAlign: 'left', minHeight: Sw * 0.9 }}>
<p className="font-['Great_Vibes'] leading-tight" style={{ fontSize: fs * 2.3, color: '#6b4a17' }}>Dear {content.recipient || 'friend'},</p>
                <Postcard src={`${P}banner_top.webp`} tilt={-1.6} fs={fs} on={letter} delay={0.35} />
                {paragraphs.map((x, i) => (
                  <p key={i} className="font-['Cormorant_Garamond'] font-medium" style={{ fontSize: fs * 1.12, lineHeight: 1.5, marginTop: i === 0 ? fs * 1.1 : fs * 0.75 }}><RichText text={x} strongClassName="font-bold" /></p>
                ))}
                {photos.length > 0 && (
                  <div style={{ marginTop: fs * 1.4 }}>
                    {content.memoriesTitle && <p className="font-['Great_Vibes'] leading-tight" style={{ fontSize: fs * 1.9, color: '#6b4a17' }}>{content.memoriesTitle}</p>}
                    <div className="flex flex-col" style={{ marginTop: fs * 0.8, gap: fs * 1.1 }}>
                      {photos.map((ph, i) => (
                        <motion.button key={i} type="button" onClick={() => setZoom(ph)} aria-label={ph.caption ? `Open photo: ${ph.caption}` : `Open photo ${i + 1}`}
                          className="relative block text-left bg-[#fffdf7]" initial={false} animate={letter ? { opacity: 1, y: 0, rotate: i % 2 ? 2.4 : -2.4 } : { opacity: 0, y: 24, rotate: 0 }} transition={{ duration: 0.7, delay: letter ? 0.5 + i * 0.15 : 0 }}
                          style={{ width: '82%', alignSelf: i % 2 ? 'flex-end' : 'flex-start', padding: `${fs * 0.55}px ${fs * 0.55}px ${ph.caption ? fs * 2.3 : fs * 0.55}px`, boxShadow: '0 8px 18px rgba(60,40,10,.28)' }}>
                          <img src={ph.url} alt={ph.caption || `Memory ${i + 1}`} draggable={false} className="block w-full object-cover bg-[#eadfce]" style={{ aspectRatio: '1 / 1' }} />
                          {ph.caption && <span className="absolute left-3 right-3 font-hand truncate" style={{ bottom: fs * 0.5, fontSize: fs * 1.25, color: '#5a4026' }}>{ph.caption}</span>}
                        </motion.button>
                      ))}
                    </div>
                  </div>
                )}
                {wishes.length > 0 && (
                  <div style={{ marginTop: fs * 1.3 }}>
                    <p className="font-['Great_Vibes'] leading-tight" style={{ fontSize: fs * 1.9, color: '#6b4a17' }}>{content.wishesTitle}</p>
                    <ul style={{ marginTop: fs * 0.4 }}>
                      {wishes.map((x, i) => (
                        <li key={i} className="font-['Cormorant_Garamond'] font-medium flex gap-2.5" style={{ fontSize: fs * 1.08, lineHeight: 1.4, marginTop: fs * 0.55 }}>
                          <span aria-hidden style={{ color: '#9a6f22', flex: 'none', transform: 'translateY(1px)' }}>&#10022;</span><span><RichText text={x} strongClassName="font-bold" /></span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                <p className="font-['Cormorant_Garamond'] italic" style={{ fontSize: fs * 1.12, marginTop: fs * 1.4, color: '#5a4026' }}>{content.closing}</p>
                <p className="font-['Great_Vibes'] leading-tight" style={{ fontSize: fs * 2.4, color: '#6b4a17' }}>{content.signature}</p>
                {content.ps && <p className="font-hand" style={{ fontSize: fs * 1.2, marginTop: fs * 0.6, color: '#5a4026' }}>{content.ps}</p>}
                <Postcard src={`${P}banner_end.webp`} tilt={1.5} fs={fs} on={letter} delay={0.2} top={fs * 1.8} />
                <button type="button" onClick={() => { scroller.current?.scrollTo({ top: 0 }); intro(); }} className="font-['Cormorant_Garamond'] italic block mx-auto underline underline-offset-4" style={{ marginTop: fs * 1.5, fontSize: fs * 1.05, color: '#6b4a17' }}>Watch the cat bring it again</button>

              </div>
            </div>
            <div style={{ height: Sw * SCROLL.rodAspect * 0.96 }} />
            <img ref={endRodRef} src={`${P}scroll_bot.webp`} alt="" draggable={false} className="block absolute left-0 w-full" style={{ zIndex: 2, maxWidth: 'none', top: Sw * SCROLL.rodAspect * 0.96, marginTop: -Sw * SCROLL.rodAspect * 0.04, transform: 'translateY(0px)' }} />
          </motion.div>
        </div>
      </div>

      {zoom && (
        <motion.div className="absolute inset-0 flex flex-col items-center justify-center p-5" style={{ zIndex: 30, background: 'rgba(8,4,2,.88)' }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} onClick={() => setZoom(null)}>
          <button type="button" aria-label="Close the photo" onClick={() => setZoom(null)} className="absolute w-11 h-11 rounded-full text-2xl leading-none flex items-center justify-center" style={{ top: 12, right: 12, background: 'rgba(251,233,198,.95)', color: '#7a5a14' }}>&times;</button>
          <img src={zoom.url} alt={zoom.caption || 'Memory'} draggable={false} style={{ maxWidth: '100%', maxHeight: '82%', objectFit: 'contain', boxShadow: '0 20px 50px rgba(0,0,0,.6)', border: '8px solid #fffdf7' }} />
          {zoom.caption && <p className="font-hand mt-4 text-center" style={{ fontSize: 24, color: '#F6E3B4' }}>{zoom.caption}</p>}
        </motion.div>
      )}

      <AudioDock variant="gold" />
    </div>
  );
}

/** One cut-out picture of the sack scene, drawn at the same sack spot so they swap smoothly. */
function Pose({ name, box, on, z, animate, pulse, bob, wobble, drop }: {
  name: string; box: { left: number; top: number; width: number; height: number }; on: boolean; z: number;
  animate: TargetAndTransition; pulse?: boolean; bob?: boolean; wobble?: boolean; drop?: boolean;
}) {
  const repeat = pulse ? { scale: [1, 1.035, 1] } : bob ? { scale: [1, 1.018, 1] } : {};
  return (
    <motion.img src={`${P}${name}.webp`} alt="" draggable={false} aria-hidden className="absolute pointer-events-none"
      style={{ left: box.left, top: box.top, width: box.width, height: box.height, zIndex: z, transformOrigin: '50% 100%', filter: 'drop-shadow(0 6px 8px rgba(0,0,0,.4))' }}
      initial={drop ? { opacity: 0, y: -box.height * 0.12, scaleY: 1.08 } : false}
      animate={on && (pulse || bob) ? { ...animate, ...repeat } : animate}
      transition={on && (pulse || bob) ? { scale: { duration: 1.6, repeat: Infinity, ease: 'easeInOut' }, opacity: { duration: 0.2 }, y: { duration: drop ? 0.45 : 1.4, ease: 'easeOut', repeat: bob ? Infinity : 0 } }
        : wobble ? { rotate: { duration: 0.17, ease: 'easeInOut' }, opacity: { duration: 0.05 } } : { duration: 0.25 }} />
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

/** A flash of gold coins at a point. */
function CoinBurst({ b }: { b: Burst }) {
  const W = b.d * 2.1, H = W * 9 / 16;
  return (
    <motion.img src={`${P}coin_burst.webp`} alt="" draggable={false} className="absolute"
      style={{ left: b.x - W / 2, top: b.y - H / 2, width: W, height: H, mixBlendMode: 'screen', zIndex: 7, maxWidth: 'none' }}
      initial={{ scale: 0.2, opacity: 0 }} animate={{ scale: [0.2, 1, 1.15], opacity: [0, 1, 0] }} transition={{ duration: 1.2, ease: 'easeOut', times: [0, 0.3, 1] }} />
  );
}

/** Gold coins falling over the whole room. */
function CoinShower({ h }: { h: number }) {
  return (
    <motion.img src={`${P}coin_shower.webp`} alt="" draggable={false} className="absolute"
      style={{ left: 0, top: 0, width: '100%', height: '125%', objectFit: 'cover', mixBlendMode: 'screen', zIndex: 7, maxWidth: 'none' }}
      initial={{ y: -h * 0.25, opacity: 0 }} animate={{ y: [-h * 0.25, h * 0.02], opacity: [0, 1, 1, 0] }} transition={{ duration: 3.8, ease: 'linear', opacity: { times: [0, 0.12, 0.7, 1], duration: 3.8 } }} />
  );
}

/** Confetti bursting out from a point. */
function ConfettiPiece({ c, h, W }: { c: Conf; h: number; W: number }) {
  const S = W * c.s;
  return (
    <motion.img src={`${P}${c.k}.webp`} alt="" draggable={false} className="absolute"
      style={{ left: c.ox - S / 2, top: c.oy - S / 2, width: S, height: S, mixBlendMode: 'screen', zIndex: 7, maxWidth: 'none' }}
      initial={{ scale: 0.12, opacity: 0, y: 0 }}
      animate={{ scale: [0.12, 1, 1.12], opacity: [0, 1, 1, 0], y: [0, -S * 0.12, h * c.drift] }}
      transition={{ duration: 2.8, ease: 'easeOut', scale: { times: [0, 0.22, 1], duration: 2.8 }, opacity: { times: [0, 0.1, 0.65, 1], duration: 2.8 }, y: { times: [0, 0.22, 1], duration: 2.8 } }} />
  );
}

/** A spark climbing up, then the firework it makes. */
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
        style={{ left: tx - S / 2, top: ty - S / 2, width: S, height: S, mixBlendMode: 'screen', maxWidth: 'none' }}
        initial={{ scale: 0.1, opacity: 0, y: 0 }}
        animate={{ scale: [0.1, 0.96, 1.05], opacity: [0, 1, 1, 0], y: S * (finale ? 0.09 : 0.05) }}
        transition={{ delay: dur, duration: finale ? 3.2 : 2.5, ease: 'easeOut', scale: { times: [0, 0.2, 1], duration: finale ? 3.2 : 2.5, delay: dur, ease: 'easeOut' }, opacity: { times: [0, 0.14, 0.62, 1], duration: finale ? 3.2 : 2.5, delay: dur } }} />
      <motion.img src={`${P}glow.webp`} alt="" draggable={false} className="absolute"
        style={{ left: tx - S * 0.45, top: ty - S * 0.45, width: S * 0.9, mixBlendMode: 'screen' }}
        initial={{ opacity: 0, scale: 0.4 }} animate={{ opacity: [0, 0.7, 0], scale: [0.4, 1, 1.15] }} transition={{ delay: dur, duration: 0.9, ease: 'easeOut' }} />
    </>
  );
}
