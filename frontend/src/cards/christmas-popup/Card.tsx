import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, animate, motion, useMotionValue, useTransform, type MotionValue } from 'framer-motion';
import { AudioDock, useCardAudio } from '@/templates/shared/audio';
import { RichText, isSafeUrl } from '@/templates/shared/RichText';

/** Same names as the "key" of every field in card.json. */
interface Content {
  recipient: string; sealHint: string; heading: string; message: string;
  photos: { url: string; caption: string }[]; signoff: string; sender: string; postscript: string;
  showCountdown?: boolean;
}

// Pictures live in public/pack/christmas-popup/.
const P = '/pack/christmas-popup/';
const RED = '#9B1C2C';
const GOLD = '#B08A3A';
const INK = '#4A2B24';
const sleep = (ms: number) => new Promise<void>((r) => window.setTimeout(r, ms));
const clamp = (x: number, a: number, b: number) => Math.min(Math.max(x, a), b);
const face = { backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden' } as const;

// The envelope pictures are 1200 x 883. The flap is the top part, 659 high. Points are fractions of the envelope.
const EW = 1200, EH = 883, FLAP_H = 659, RATIO = EH / EW;
const SEAL = { u: 0.5, v: 0.685, w: 0.3, ar: 318 / 640 };   // centre of the seal, its width (fraction of the envelope) and picture shape
const SCENE_AR = 0.75;                                         // every pop-up layer is 3:4
const SLEIGH_AR = 444 / 900;
const WREATH = { cx: 0.5046, cy: 0.4813, r: 0.1893, ar: 0.97 };  // the hole in the wreath picture

/** A guest's name from the share link (?to=Name), so one card can greet each person. */
function guestFromLink() {
  try { return (new URLSearchParams(window.location.search).get('to') || '').trim().slice(0, 40); } catch { return ''; }
}

/** One paper layer of the pop-up. It starts folded flat and stands up, then keeps its own depth. */
function Plane({ unfold, start, z, comp, children, scale = 1 }: { unfold: MotionValue<number>; start: number; z: number; comp: number; scale?: number; children: ReactNode }) {
  const transform = useTransform(unfold, (u) => {
    const p = clamp((u - start) / 0.55, 0, 1);
    const e = 1 + 2.2 * Math.pow(p - 1, 3) + 1.2 * Math.pow(p - 1, 2);   // stands up with a small snap
    return `translateZ(${z}px) scale(${comp * scale}) rotateX(${(1 - e) * 84}deg)`;
  });
  return <motion.div className="absolute inset-0" style={{ transform, transformOrigin: '50% 100%' }}>{children}</motion.div>;
}

const FILL = 'absolute inset-0 w-full h-full pointer-events-none select-none';

export default function ChristmasPopup({ content }: { content: Content }) {
  const audio = useCardAudio();
  const root = useRef<HTMLDivElement>(null);
  const alive = useRef(true);
  const tiltEl = useRef<HTMLDivElement>(null), sleighEl = useRef<HTMLDivElement>(null), snowEl = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState({ w: 390, h: 780 });
  const [phase, setPhase] = useState<'closed' | 'opening' | 'popping' | 'ready'>('closed');
  const [cracked, setCracked] = useState(false);
  const [split, setSplit] = useState(false);
  const [opened, setOpened] = useState(false);
  const [letter, setLetter] = useState(false);
  const guest = useMemo(guestFromLink, []);
  const who = guest || (content.recipient || '').trim();
  const reduce = useMemo(() => { try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; } }, []);

  const flap = useMotionValue(0);
  const unfold = useMotionValue(0);
  const sceneScale = useMotionValue(0.3), sceneDy = useMotionValue(0), sceneO = useMotionValue(0);
  const envY = useMotionValue(0), envO = useMotionValue(1), bodyO = useMotionValue(1), pocketO = useMotionValue(0), clipB = useMotionValue(0);
  const clip = useTransform(clipB, (v) => `inset(0px 0px ${v}px 0px)`);
  const insideO = useMotionValue(0);

  const pointer = useRef({ x: 0, y: 0 }), gyro = useRef({ x: 0, y: 0, on: false, b0: null as number | null, g0: null as number | null });

  useLayoutEffect(() => {
    const el = root.current; if (!el) return;
    const read = () => setSize({ w: el.clientWidth || window.innerWidth, h: el.clientHeight || window.innerHeight });
    read();
    const ro = new ResizeObserver(read); ro.observe(el);
    return () => ro.disconnect();
  }, []);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  // Load every picture now so the pop-up never waits for the network.
  useEffect(() => {
    ['sky', 'sleigh', 'hills', 'village', 'firs', 'glow_v0', 'glow_v1', 'glow_f0', 'glow_f1', 'inside', 'pocket', 'lining', 'letter', 'wreath'].forEach((n) => { const i = new Image(); i.src = `${P}${n}.webp`; });
  }, []);

  // Everything is laid out from the screen size, so nothing is ever cropped.
  const g = useMemo(() => {
    const { w, h } = size;
    const W = Math.min(w * 0.9, (h * 0.4) / RATIO, 760), H = W * RATIO;
    const envL = (w - W) / 2, envTop = h * 0.53 - H / 2;
    const sceneH = Math.min(h * 0.8, (w * 0.98) / SCENE_AR), sceneW = sceneH * SCENE_AR;
    const sceneL = (w - sceneW) / 2, sceneTop = Math.max(h * 0.03, (h * 0.86 - sceneH) / 2 + h * 0.02);
    const persp = sceneW * 2.2;
    return { w, h, W, H, envL, envTop, sceneH, sceneW, sceneL, sceneTop, persp, portrait: w / h < 1 };
  }, [size]);
  const gRef = useRef(g); gRef.current = g;
  const sealW = g.W * SEAL.w;

  /** Ask for the phone's tilt sensor (iPhones need a tap to allow it). */
  const enableGyro = () => {
    const onTilt = (e: DeviceOrientationEvent) => {
      if (e.beta == null || e.gamma == null) return;
      const s = gyro.current;
      if (s.b0 === null) { s.b0 = e.beta; s.g0 = e.gamma; }
      s.on = true;
      s.x = clamp((e.gamma - (s.g0 ?? 0)) / 28, -1, 1);
      s.y = clamp((e.beta - s.b0) / 28, -1, 1);
    };
    try {
      const D = window.DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> };
      if (typeof D?.requestPermission === 'function') {
        D.requestPermission().then((r) => { if (r === 'granted') window.addEventListener('deviceorientation', onTilt); }).catch(() => undefined);
      } else if (D) window.addEventListener('deviceorientation', onTilt);
    } catch { /* no sensor, the card still sways by itself */ }
  };

  const open = async () => {
    if (phase !== 'closed') return;
    setPhase('opening'); audio.start(); enableGyro(); setCracked(true);
    await sleep(380); if (!alive.current) return;
    setSplit(true);
    await sleep(520); if (!alive.current) return;
    const G = gRef.current;
    setOpened(true); insideO.set(1);
    animate(flap, 180, { duration: 1.5, ease: [0.45, 0.05, 0.25, 1] });
    await sleep(950); if (!alive.current) return;
    // the flap is lying back now: swap to the front of the envelope and let the card rise out of it
    animate(bodyO, 0, { duration: 0.3 }); animate(pocketO, 1, { duration: 0.3 });
    const envBottom = G.envTop + G.H;
    sceneDy.set(G.H * 0.55);
    clipB.set(G.h - (envBottom - G.H * 0.02));
    setPhase('popping');
    animate(sceneO, 1, { duration: 0.5 });
    animate(unfold, 1, { duration: 2.8, delay: 0.7, ease: 'linear' });
    animate(sceneScale, (G.W * 0.98) / G.sceneW, { duration: 2.4, ease: [0.2, 0.7, 0.2, 1] });
    animate(sceneDy, 0, { duration: 2.4, ease: [0.2, 0.7, 0.2, 1] });
    await sleep(2300); if (!alive.current) return;
    // the envelope slips down off the table and the card settles in the middle
    animate(envY, G.H * 1.3, { duration: 1.5, ease: [0.5, 0, 0.75, 0.5] });
    animate(clipB, 0, { duration: 1.1, delay: 0.5, ease: 'easeIn' });
    await sleep(450); if (!alive.current) return;
    animate(sceneScale, 1, { duration: 1.9, ease: [0.3, 0.1, 0.2, 1] });
    await sleep(1900); if (!alive.current) return;
    envO.set(0);
    setPhase('ready');
  };

  const replay = () => {
    setLetter(false); setPhase('closed'); setCracked(false); setSplit(false); setOpened(false);
    flap.set(0); unfold.set(0); sceneScale.set(0.3); sceneDy.set(0); sceneO.set(0);
    envY.set(0); envO.set(1); bodyO.set(1); pocketO.set(0); clipB.set(0); insideO.set(0);
  };

  // One animation loop: tilt with the pointer or phone, the sleigh crossing the moon, and the falling snow.
  useEffect(() => {
    if (phase !== 'popping' && phase !== 'ready') return;
    let raf = 0, last = performance.now();
    const t0 = last;
    const cur = { rx: 0, ry: 0 };
    type Flake = { x: number; y: number; r: number; vy: number; sw: number; ph: number; a: number };
    let flakes: Flake[] = [], snowKey = '';
    const loop = (now: number) => {
      const G = gRef.current, t = (now - t0) / 1000, dt = Math.min((now - last) / 1000, 0.05); last = now;
      // tilt
      const s = gyro.current, p = pointer.current;
      const sx = reduce ? 0 : Math.sin(t * 0.55) * 2.6, sy = reduce ? 0 : Math.cos(t * 0.42) * 1.8;
      const ry = clamp(p.x * 12 + (s.on ? s.x * 13 : 0) + sx, -13, 13), rx = clamp(-p.y * 8 - (s.on ? s.y * 9 : 0) + sy, -9, 9);
      cur.rx += (rx - cur.rx) * 0.07; cur.ry += (ry - cur.ry) * 0.07;
      if (tiltEl.current) tiltEl.current.style.transform = `rotateX(${cur.rx.toFixed(2)}deg) rotateY(${cur.ry.toFixed(2)}deg)`;
      // the sleigh: one slow crossing in front of the moon, then a rest
      const el = sleighEl.current;
      if (el) {
        const sw = G.sceneW * 0.52, sh = sw * SLEIGH_AR, cycle = 17, run = 10.5;
        const local = reduce ? 0.38 * run : (t - 1.2) % cycle;
        if (local >= 0 && local < run) {
          const u = local / run, span = G.sceneW + sw * 1.15;
          const x = -sw * 1.05 + u * span, y = G.sceneH * (0.3 - 0.11 * Math.sin(Math.PI * u)) - sh / 2 + Math.sin(t * 2.2) * G.sceneH * 0.004;
          const rot = (Math.atan2(-0.11 * Math.PI * Math.cos(Math.PI * u) * G.sceneH, span) * 180) / Math.PI;
          el.style.opacity = String(Math.min(1, u * 12, (1 - u) * 12));
          el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) rotate(${rot.toFixed(2)}deg)`;
          // keep the sleigh inside the card: it comes in from behind one edge and leaves behind the other
          el.style.clipPath = `inset(0px ${Math.max(0, x + sw - G.sceneW).toFixed(1)}px 0px ${Math.max(0, -x).toFixed(1)}px)`;
        } else el.style.opacity = '0';
      }
      // snow
      const cv = snowEl.current;
      if (cv && !reduce) {
        const dpr = Math.min(window.devicePixelRatio || 1, 2), W = Math.round(G.sceneW), H = Math.round(G.sceneH);
        const key = `${W}x${H}x${dpr}`;
        if (key !== snowKey) {
          snowKey = key; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
          const n = clamp(Math.round((W * H) / 4200), 50, 130);
          flakes = Array.from({ length: n }, () => ({ x: Math.random() * W, y: Math.random() * H, r: 0.8 + Math.random() * 2.6, vy: 14 + Math.random() * 34, sw: 6 + Math.random() * 14, ph: Math.random() * 6.28, a: 0.45 + Math.random() * 0.5 }));
        }
        const c = cv.getContext('2d');
        if (c) {
          c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H); c.fillStyle = '#fff';
          for (const f of flakes) {
            f.y += f.vy * dt * (0.55 + f.r * 0.3); f.x += Math.sin(t * 0.9 + f.ph) * f.sw * dt;
            if (f.y > H + 6) { f.y = -6; f.x = Math.random() * W; }
            if (f.x < -6) f.x = W + 6; else if (f.x > W + 6) f.x = -6;
            c.globalAlpha = f.a; c.beginPath(); c.arc(f.x, f.y, f.r, 0, 6.2832); c.fill();
          }
          c.globalAlpha = 1;
        }
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [phase, reduce]);

  const onMove = (e: React.PointerEvent) => {
    const r = root.current?.getBoundingClientRect(); if (!r) return;
    pointer.current = { x: (e.clientX - r.left) / r.width - 0.5, y: (e.clientY - r.top) / r.height - 0.5 };
  };

  const comp = (z: number) => (g.persp - z) / g.persp;
  const Z = { sky: -0.15, sleigh: -0.12, hills: -0.085, village: -0.05, firs: 0.025 };
  const zp = (k: keyof typeof Z) => Z[k] * g.sceneW;
  const flapPoly = 'polygon(0% 0%,100% 0%,100% 100%,0% 100%)';
  const envStyle = { left: g.envL, top: g.envTop, width: g.W, height: g.H };

  return (
    <div ref={root} onPointerMove={onMove} className="relative w-full h-screen h-[100dvh] overflow-hidden select-none" style={{ background: '#1d120c', color: INK }}>
      {/* the wooden table */}
      <img src={`${P}${g.portrait ? 'table_p' : 'table'}.webp`} alt="" draggable={false} className="absolute inset-0 w-full h-full object-cover pointer-events-none" />
      <div className="absolute inset-0 pointer-events-none" style={{ background: 'radial-gradient(ellipse at 50% 52%, rgba(0,0,0,0) 42%, rgba(14,6,2,.55) 100%)' }} />

      <p className="absolute left-0 right-0 text-center font-['Great_Vibes'] pointer-events-none px-4"
        style={{ top: Math.max(12, g.envTop - Math.max(34, Math.min(58, g.W / 8)) * 1.7), fontSize: Math.max(34, Math.min(58, g.W / 8)), color: '#FBE9C6', textShadow: '0 2px 14px rgba(0,0,0,.85)', opacity: phase === 'closed' ? 1 : 0, transition: 'opacity .6s', lineHeight: 1.1 }}>
        {who ? `For ${who}` : 'A Christmas card for you'}
      </p>

      {/* ───────── back of the envelope: the inside, the flap ───────── */}
      <motion.div className="absolute pointer-events-none" style={{ ...envStyle, y: envY, opacity: envO, perspective: g.W * 1.6, perspectiveOrigin: '50% 0%', zIndex: 1 }}>
        <motion.img src={`${P}inside.webp`} alt="" draggable={false} className={FILL} style={{ opacity: insideO, filter: 'drop-shadow(0 22px 24px rgba(0,0,0,.55))' }} />
        <motion.img src={`${P}closed_body.webp`} alt="" draggable={false} className={FILL} style={{ opacity: bodyO, filter: opened ? 'none' : 'drop-shadow(0 22px 24px rgba(0,0,0,.55)) drop-shadow(0 3px 5px rgba(0,0,0,.35))' }} />
        <motion.div className="absolute left-0 top-0 w-full" style={{ height: (g.W * FLAP_H) / EW, rotateX: flap, transformOrigin: '50% 0%', transformStyle: 'preserve-3d' }}>
          <div className="absolute inset-0" style={{ ...face, clipPath: flapPoly }}><img src={`${P}closed_flap.webp`} alt="" draggable={false} className={FILL} /></div>
          <div className="absolute inset-0" style={{ ...face, transform: 'rotateY(180deg)' }}>
            <img src={`${P}lining.webp`} alt="" draggable={false} className={FILL} style={{ transform: 'rotate(180deg)' }} />
          </div>
        </motion.div>
      </motion.div>

      {/* ───────── the pop-up card ───────── */}
      <motion.div className="absolute inset-0 pointer-events-none" style={{ clipPath: clip, WebkitClipPath: clip, zIndex: 2 }}>
        <motion.div className="absolute" style={{ left: g.sceneL, top: g.sceneTop, width: g.sceneW, height: g.sceneH, transformOrigin: '50% 100%', scale: sceneScale, y: sceneDy, opacity: sceneO, perspective: g.persp }}>
          <div className="absolute pointer-events-none" style={{ left: '6%', right: '6%', bottom: '-1.4%', height: '5%', background: 'radial-gradient(ellipse at 50% 50%, rgba(0,0,0,.65), rgba(0,0,0,0) 70%)', filter: 'blur(5px)' }} />
          <div ref={tiltEl} className="absolute inset-0" style={{ transformStyle: 'preserve-3d', transformOrigin: '50% 70%' }}>
            <Plane unfold={unfold} start={0} z={zp('sky')} comp={comp(zp('sky'))} scale={1.02}>
              <img src={`${P}sky.webp`} alt="" draggable={false} className={FILL} style={{ borderRadius: g.sceneW * 0.025, boxShadow: '0 14px 40px rgba(0,0,0,.5)', animation: reduce ? undefined : 'xp-drift 26s ease-in-out infinite alternate' }} />
            </Plane>
            <Plane unfold={unfold} start={0.06} z={zp('sleigh')} comp={comp(zp('sleigh'))}>
              <div ref={sleighEl} className="absolute left-0 top-0" style={{ width: g.sceneW * 0.52, opacity: 0, willChange: 'transform' }}>
                <img src={`${P}sleigh.webp`} alt="" draggable={false} className="w-full h-auto block pointer-events-none" style={{ filter: 'drop-shadow(0 4px 8px rgba(0,0,0,.4))' }} />
              </div>
            </Plane>
            <Plane unfold={unfold} start={0.14} z={zp('hills')} comp={comp(zp('hills'))}>
              <img src={`${P}hills.webp`} alt="" draggable={false} className={FILL} />
            </Plane>
            <Plane unfold={unfold} start={0.22} z={zp('village')} comp={comp(zp('village'))}>
              <img src={`${P}village.webp`} alt="" draggable={false} className={FILL} />
              <img src={`${P}glow_v0.webp`} alt="" draggable={false} className={FILL} style={{ animation: reduce ? undefined : 'xp-glow 3.4s ease-in-out infinite' }} />
              <img src={`${P}glow_v1.webp`} alt="" draggable={false} className={FILL} style={{ animation: reduce ? undefined : 'xp-glow 4.3s ease-in-out -1.7s infinite' }} />
            </Plane>
            <Plane unfold={unfold} start={0.32} z={zp('firs')} comp={comp(zp('firs'))}>
              <img src={`${P}firs.webp`} alt="" draggable={false} className={FILL} />
              <img src={`${P}glow_f0.webp`} alt="" draggable={false} className={FILL} style={{ animation: reduce ? undefined : 'xp-twinkle 2.2s ease-in-out infinite' }} />
              <img src={`${P}glow_f1.webp`} alt="" draggable={false} className={FILL} style={{ animation: reduce ? undefined : 'xp-twinkle 2.2s ease-in-out -1.1s infinite' }} />
            </Plane>
          </div>
          <canvas ref={snowEl} className="absolute inset-0 w-full h-full pointer-events-none" />
        </motion.div>
      </motion.div>

      {/* ───────── front of the envelope: the pocket, the seal ───────── */}
      <motion.div className="absolute" style={{ ...envStyle, y: envY, opacity: envO, zIndex: 3, pointerEvents: 'none' }}>
        <motion.img src={`${P}pocket.webp`} alt="" draggable={false} className={FILL} style={{ opacity: pocketO }} />

        {[-1, 1].map((side) => (
          <motion.div key={side} aria-hidden className="absolute pointer-events-none"
            style={{ left: `${(SEAL.u - SEAL.w / 2) * 100}%`, top: `calc(${SEAL.v * 100}% - ${(sealW * SEAL.ar) / 2}px)`, width: `${SEAL.w * 100}%`, zIndex: 6,
              clipPath: side < 0 ? 'polygon(0 0,52% 0,48% 14%,54% 32%,47% 50%,53% 68%,48% 86%,51% 100%,0 100%)' : 'polygon(52% 0,100% 0,100% 100%,51% 100%,48% 86%,53% 68%,47% 50%,54% 32%,48% 14%)',
              filter: 'drop-shadow(0 5px 6px rgba(0,0,0,.5))', transformOrigin: side < 0 ? '50% 50%' : '50% 50%' }}
            initial={false}
            animate={split ? { x: side * g.W * 0.08, y: g.W * 0.9, rotate: side * 34, opacity: 0 } : cracked ? { x: side * 4, rotate: side * 2.5, opacity: 1 } : { x: 0, y: 0, rotate: 0, opacity: 1 }}
            transition={split ? { duration: 1.15, ease: [0.55, 0, 0.9, 0.55] } : { duration: 0.3, ease: 'easeOut' }}>
            <img src={`${P}seal.webp`} alt="" draggable={false} className="w-full h-auto block" />
          </motion.div>
        ))}
        <motion.svg viewBox="0 0 200 100" aria-hidden className="absolute pointer-events-none"
          style={{ left: `${(SEAL.u - SEAL.w / 2) * 100}%`, top: `calc(${SEAL.v * 100}% - ${(sealW * SEAL.ar) / 2}px)`, width: `${SEAL.w * 100}%`, zIndex: 7 }}
          initial={false} animate={{ opacity: cracked && !split ? 1 : 0 }} transition={{ duration: 0.12 }}>
          <motion.path d="M100 8 L96 24 L104 38 L95 52 L103 66 L98 80 L100 93" fill="none" stroke="#2a1604" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"
            initial={false} animate={{ pathLength: cracked ? 1 : 0 } as never} transition={{ duration: 0.3 }} />
        </motion.svg>

        {phase === 'closed' && (
          <motion.span aria-hidden className="absolute rounded-full pointer-events-none"
            style={{ left: `calc(${SEAL.u * 100}% - ${sealW * 0.42}px)`, top: `calc(${SEAL.v * 100}% - ${sealW * 0.42}px)`, width: sealW * 0.84, height: sealW * 0.84, zIndex: 5, background: 'radial-gradient(circle, rgba(255,222,150,.6), rgba(255,222,150,0) 66%)' }}
            animate={{ opacity: [0.25, 1, 0.25], scale: [0.9, 1.1, 0.9] }} transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }} />
        )}
        {phase === 'closed' && (
          <button type="button" aria-label="Open the envelope" onClick={open} className="absolute focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#FFD25E]"
            style={{ inset: 0, zIndex: 8, background: 'transparent', cursor: 'pointer', pointerEvents: 'auto' }} />
        )}
      </motion.div>

      <p className="absolute left-0 right-0 text-center font-['Cormorant_Garamond'] italic pointer-events-none px-4"
        style={{ top: g.envTop + g.H + Math.max(18, g.h * 0.04), fontSize: 22, color: '#FFF1D6', textShadow: '0 1px 3px rgba(0,0,0,.9), 0 2px 14px rgba(0,0,0,.9)', opacity: phase === 'closed' ? 1 : 0, transition: 'opacity .5s' }}>
        {content.sealHint || 'Tap the seal to open'}
      </p>

      {/* read the message */}
      <AnimatePresence>
        {phase === 'ready' && !letter && (
          <motion.div key="cta" className="absolute left-0 right-0 flex flex-col items-center" style={{ top: g.sceneTop + g.sceneH + Math.max(10, (g.h - g.sceneTop - g.sceneH) / 2 - 38), zIndex: 10 }}
            initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.7, delay: 0.2 }}>
            <button type="button" onClick={() => setLetter(true)} className="font-['Cormorant_Garamond'] font-bold focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#FFD25E]"
              style={{ fontSize: 21, color: '#5a1020', padding: '12px 30px', borderRadius: 999, background: 'linear-gradient(180deg,#F6DC8E,#C9972F)', boxShadow: '0 6px 20px rgba(0,0,0,.5), inset 0 1px 0 rgba(255,255,255,.55)', border: '1px solid #8b6420' }}>
              Read your message
            </button>
            <button type="button" onClick={replay} className="font-['Cormorant_Garamond'] italic underline-offset-4 hover:underline" style={{ fontSize: 17, color: '#FBE9C6', marginTop: 10, textShadow: '0 1px 6px rgba(0,0,0,.8)' }}>
              Watch it again
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {letter && <Letter key="letter" c={content} guest={who} w={g.w} h={g.h} onClose={() => setLetter(false)} />}
      </AnimatePresence>

      <AudioDock variant="gold" />

      <style>{`
        @keyframes xp-drift { from { transform: scale(1.0) translateX(-1%); } to { transform: scale(1.04) translateX(1%); } }
        @keyframes xp-glow { 0%,100% { opacity: .55; } 50% { opacity: 1; } }
        @keyframes xp-twinkle { 0%,100% { opacity: .25; } 50% { opacity: 1; } }
      `}</style>
    </div>
  );
}

/* ═════════ The Christmas letter ═════════ */

function xmasState(now: number) {
  const d = new Date(now), y = d.getFullYear();
  const xm = new Date(y, 11, 25).getTime(), start = new Date(y, 10, 1).getTime(), end = new Date(y, 11, 26).getTime();
  if (now >= xm && now < end) return { mode: 'today' as const, left: 0 };
  if (now >= start && now < xm) return { mode: 'count' as const, left: xm - now };
  return { mode: 'off' as const, left: 0 };
}

function Letter({ c, guest, w, h, onClose }: { c: Content; guest: string; w: number; h: number; onClose: () => void }) {
  const maxW = Math.min(w * 0.96, 640), H = Math.min(h * 0.96, maxW * 2.05), W = Math.min(maxW, H * 0.62);
  const u = Math.min(W / 390, H / 820), bw = W * 0.159, inner = W * 0.77;
  const photo = (c.photos || []).find((x) => isSafeUrl(x.url));
  const heading = (c.heading || 'Merry Christmas').trim();
  const headSize = clamp(inner / (heading.length * 0.4), 28 * u, 58 * u);
  const now = new Date();
  const year = now.getMonth() === 11 && now.getDate() > 25 ? now.getFullYear() + 1 : now.getFullYear();
  const wreathW = Math.min(inner * 0.76, 285 * u);
  const rise = (d: number) => ({ initial: { opacity: 0, y: 14 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.8, delay: 0.55 + d } });

  return (
    <motion.div className="absolute inset-0 flex items-center justify-center" style={{ zIndex: 30, background: 'rgba(18,8,4,.62)', backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)' }}
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.4 }}>
      <button type="button" onClick={onClose} aria-label="Close the letter" className="absolute w-11 h-11 rounded-full text-2xl leading-none flex items-center justify-center"
        style={{ top: 12, left: 12, zIndex: 40, background: 'rgba(251,233,198,.95)', color: RED, boxShadow: '0 4px 14px rgba(0,0,0,.45)' }}>×</button>

      <motion.div className="relative" style={{ width: W, height: H, filter: 'drop-shadow(0 24px 36px rgba(0,0,0,.55))' }}
        initial={{ y: H * 1.1, rotate: 2.5 }} animate={{ y: 0, rotate: 0 }} exit={{ y: H * 1.1, rotate: 2 }} transition={{ type: 'spring', stiffness: 90, damping: 18 }}>
        <div className="absolute inset-0" style={{ boxSizing: 'border-box', border: `${bw}px solid transparent`, borderImage: `url(${P}letter.webp) 143 fill / ${bw}px / 0 stretch` }} />
        <div className="absolute inset-0 overflow-y-auto overflow-x-hidden text-center" style={{ padding: `${W * 0.115}px ${W * 0.115}px ${W * 0.12}px`, overscrollBehavior: 'contain', scrollbarWidth: 'none' }}>
          {guest && <motion.p {...rise(0)} className="font-['Great_Vibes']" style={{ fontSize: 30 * u, color: GOLD, lineHeight: 1.1 }}>Dear {guest},</motion.p>}
          <motion.h2 {...rise(0.1)} className="font-['Great_Vibes']" style={{ fontSize: headSize, lineHeight: 1.02, color: RED, marginTop: guest ? 4 * u : 0 }}>{heading}</motion.h2>
          <motion.div {...rise(0.2)} aria-hidden className="mx-auto flex items-center justify-center gap-2" style={{ marginTop: 6 * u, width: '58%' }}>
            <span style={{ flex: 1, height: 1, background: `linear-gradient(90deg, transparent, ${GOLD})` }} />
            <svg width={14 * u} height={14 * u} viewBox="0 0 20 20"><path d="M10 0 L12 8 L20 10 L12 12 L10 20 L8 12 L0 10 L8 8 Z" fill={GOLD} /></svg>
            <span style={{ flex: 1, height: 1, background: `linear-gradient(270deg, transparent, ${GOLD})` }} />
          </motion.div>

          <motion.div {...rise(0.3)}><Wreath w={wreathW} photo={photo?.url} year={year} u={u} /></motion.div>

          {c.message && (
            <motion.p {...rise(0.4)} className="font-['Cormorant_Garamond']" style={{ fontSize: 19.5 * u, lineHeight: 1.48, marginTop: 4 * u, whiteSpace: 'pre-line' }}>
              <RichText text={c.message} strongClassName="font-bold" />
            </motion.p>
          )}

          {c.showCountdown !== false && <motion.div {...rise(0.5)}><Countdown u={u} /></motion.div>}

          <motion.div {...rise(0.6)} style={{ marginTop: 12 * u }}>
            {c.signoff && <p className="font-['Cormorant_Garamond'] italic" style={{ fontSize: 21 * u }}>{c.signoff}</p>}
            {c.sender && <p className="font-['Great_Vibes']" style={{ fontSize: 38 * u, color: RED, lineHeight: 1.1 }}>{c.sender}</p>}
            {c.postscript && <p className="font-['Cormorant_Garamond'] italic" style={{ fontSize: 17.5 * u, marginTop: 10 * u, color: '#6b4a3e' }}>P.S. {c.postscript}</p>}
          </motion.div>
        </div>
      </motion.div>
    </motion.div>
  );
}

function Wreath({ w, photo, year, u }: { w: number; photo?: string; year: number; u: number }) {
  const hgt = w / WREATH.ar, r = WREATH.r * w * 1.13;
  return (
    <div className="relative mx-auto" style={{ width: w, height: hgt, marginTop: 8 * u }}>
      <div className="absolute rounded-full overflow-hidden flex flex-col items-center justify-center"
        style={{ left: WREATH.cx * w - r, top: WREATH.cy * hgt - r, width: r * 2, height: r * 2, background: 'radial-gradient(circle at 50% 40%, #FFF6E2, #F0DFBC)', boxShadow: 'inset 0 0 14px rgba(60,30,10,.4)' }}>
        {photo
          ? <img src={photo} alt="" draggable={false} className="w-full h-full object-cover" style={{ objectPosition: '50% 32%' }} />
          : <>
              <span className="font-['Great_Vibes']" style={{ fontSize: r * 0.55, color: RED, lineHeight: 1 }}>Christmas</span>
              <span className="font-['Playfair_Display']" style={{ fontSize: r * 0.42, color: GOLD, letterSpacing: '.08em', marginTop: 2 }}>{year}</span>
            </>}
      </div>
      <img src={`${P}wreath.webp`} alt="" draggable={false} className="absolute inset-0 w-full h-full pointer-events-none" style={{ filter: 'drop-shadow(0 6px 8px rgba(60,30,14,.35))' }} />
    </div>
  );
}

function Countdown({ u }: { u: number }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const id = window.setInterval(() => setNow(Date.now()), 1000); return () => window.clearInterval(id); }, []);
  const s = xmasState(now);
  if (s.mode === 'off') return null;
  if (s.mode === 'today') return <p className="font-['Great_Vibes']" style={{ fontSize: 34 * u, color: RED, marginTop: 12 * u }}>Today is Christmas Day!</p>;
  const parts: [number, string][] = [[Math.floor(s.left / 864e5), 'days'], [Math.floor(s.left / 36e5) % 24, 'hours'], [Math.floor(s.left / 6e4) % 60, 'minutes'], [Math.floor(s.left / 1e3) % 60, 'seconds']];
  return (
    <div style={{ marginTop: 12 * u }} role="timer" aria-label="Time until Christmas Day">
      <p className="font-['Cormorant_Garamond'] italic" style={{ fontSize: 17 * u, color: '#6b4a3e' }}>until Christmas Day</p>
      <div className="flex justify-center" style={{ gap: 7 * u, marginTop: 6 * u }}>
        {parts.map(([n, label]) => (
          <div key={label} style={{ width: '22%', padding: `${6 * u}px 0 ${5 * u}px`, borderRadius: 6, border: `1px solid ${GOLD}`, background: 'rgba(255,250,236,.6)' }}>
            <div className="font-['Playfair_Display']" style={{ fontSize: 25 * u, color: RED, lineHeight: 1 }}>{String(n).padStart(2, '0')}</div>
            <div className="font-['Cormorant_Garamond'] italic" style={{ fontSize: 14.5 * u, marginTop: 3 * u }}>{label}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
