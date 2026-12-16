import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, animate, motion, useMotionValue, useTransform } from 'framer-motion';
import { AudioDock, useCardAudio } from '@/templates/shared/audio';
import { RichText, isSafeUrl } from '@/templates/shared/RichText';

/** Same names as the "key" of every field in card.json. */
interface Content {
  recipient: string; hint: string; heading: string; message: string;
  photos: { url: string; caption: string }[]; signoff: string; sender: string; postscript: string;
}

// Pictures live in public/pack/christmas-airmail/.
const P = '/pack/christmas-airmail/';
const RED = '#9B1C2C';
const GOLD = '#B08A3A';
const INK = '#4A2B24';
const sleep = (ms: number) => new Promise<void>((r) => window.setTimeout(r, ms));
const clamp = (x: number, a: number, b: number) => Math.min(Math.max(x, a), b);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (t: number) => { const x = clamp(t, 0, 1); return x * x * (3 - 2 * x); };
const face = { backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden' } as const;
const FILL = 'absolute inset-0 w-full h-full pointer-events-none select-none';

// The envelope picture is 1555 x 1125. The flap hangs from the top edge and is 627 high; its star reaches down to 754.
const EW = 1555, EH = 1125, FLAP_H = 627, FRONT_H = 754;
const STAR = { u: 0.5, v: 0.71 };                 // the gold star sticker, as fractions of the envelope
const PLANE_AR = 535 / 900;                       // picture of the plane
const NOSE = { plain: 207, mirrored: -27 };       // direction the nose points in the picture, in degrees (screen angles)
// Strip pictures: height / width, and where the fire sits inside the fire strip.
const AR = { hills: 349 / 1800, pines: 397 / 1800, fire: 456 / 1800 };
const FIRE = { ground: 0.26, base: 0.62, flame: 0.3 };

/** A guest's name from the share link (?to=Name), so one card can greet each person. */
function guestFromLink() {
  try { return (new URLSearchParams(window.location.search).get('to') || '').trim().slice(0, 40); } catch { return ''; }
}

/** Catmull-Rom curve through the points; s runs from 0 to points.length - 1. */
function spline(pts: number[][], s: number) {
  const n = pts.length, i = clamp(Math.floor(s), 0, n - 2), t = s - i;
  const p0 = pts[Math.max(i - 1, 0)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(i + 2, n - 1)];
  return p1.map((_, k) => 0.5 * (2 * p1[k] + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t * t + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t * t * t));
}

// The plane's silhouette (nose up) and the full sheet: same 8 points, so the paper can open from one into the other.
const DART = [[47, 16], [50, 0], [53, 16], [97, 78], [58, 100], [50, 86], [42, 100], [3, 78]];
const SHEET = [[0, 0], [50, 0], [100, 0], [100, 50], [100, 100], [50, 100], [0, 100], [0, 50]];
const polyAt = (t: number) => `polygon(${DART.map((d, i) => `${lerp(d[0], SHEET[i][0], t).toFixed(2)}% ${lerp(d[1], SHEET[i][1], t).toFixed(2)}%`).join(',')})`;

type Phase = 'closed' | 'opening' | 'flying' | 'landed' | 'unfolding' | 'letter';

export default function ChristmasAirmail({ content }: { content: Content }) {
  const audio = useCardAudio();
  const root = useRef<HTMLDivElement>(null);
  const alive = useRef(true);
  const planeLayer = useRef<HTMLDivElement>(null), planeEl = useRef<HTMLDivElement>(null), shadowEl = useRef<HTMLDivElement>(null);
  const layerEls = useRef<(HTMLDivElement | null)[]>([]);
  const snowEl = useRef<HTMLCanvasElement>(null);
  const pose = useRef({ x: 0, y: 0, k: 0.3, rot: 0, sx: 1 });
  const [size, setSize] = useState({ w: 390, h: 780 });
  const [phase, setPhase] = useState<Phase>('closed');
  const [sheetOn, setSheetOn] = useState(false);
  const guest = useMemo(guestFromLink, []);
  const who = guest || (content.recipient || '').trim();
  const reduce = useMemo(() => { try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; } }, []);

  const flap = useMotionValue(0);
  const deskY = useMotionValue(0), deskO = useMotionValue(1);
  const sceneY = useMotionValue(0), sceneO = useMotionValue(0), sceneS = useMotionValue(1.12);
  const dim = useMotionValue(0), openP = useMotionValue(0), glow = useMotionValue(0);
  const pointer = useRef({ x: 0, y: 0 });

  useLayoutEffect(() => {
    const el = root.current; if (!el) return;
    const read = () => setSize({ w: el.clientWidth || window.innerWidth, h: el.clientHeight || window.innerHeight });
    read();
    const ro = new ResizeObserver(read); ro.observe(el);
    return () => ro.disconnect();
  }, []);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  useEffect(() => {
    ['sky', 'sky_p', 'hills', 'pines', 'fire', 'plane', 'body', 'flap_front', 'lining', 'desk', 'desk_p', 'paper'].forEach((n) => { const i = new Image(); i.src = `${P}${n}.webp`; });
  }, []);

  // Everything is laid out from the screen size, so nothing is ever cropped.
  const g = useMemo(() => {
    const { w, h } = size;
    const envW = Math.min(w * 0.88, (h * 0.4) / (EH / EW), 720), envH = envW * EH / EW;
    const envL = (w - envW) / 2, envTop = h * 0.56 - envH / 2;
    const base = Math.min(w, h * 0.62);
    const layer = (ar: number, targetH: number, bottom: number) => {
      let lw = targetH * h / ar, lh = targetH * h;
      if (lw < w * 1.14) { lw = w * 1.14; lh = lw * ar; }
      return { left: (w - lw) / 2, top: bottom * h - lh, w: lw, h: lh };
    };
    const hills = layer(AR.hills, 0.22, 0.66), pines = layer(AR.pines, 0.4, 0.8), fire = layer(AR.fire, 0.36, 1.0);
    const fx = w / 2, fy = fire.top + fire.h * FIRE.base;
    const sheetW = Math.min(w * 0.94, 640), sheetH = Math.min(h * 0.9, sheetW * 1.8);
    return { w, h, envW, envH, envL, envTop, base, hills, pines, fire, fx, fy, sheetW, sheetH, portrait: w / h < 1 };
  }, [size]);
  const gRef = useRef(g); gRef.current = g;

  /** Put the plane on screen: centre x,y in pixels, size k (fraction of the base), heading rot (degrees) and mirror sx. */
  const place = (x: number, y: number, k: number, rot: number, sx: number) => {
    pose.current = { x, y, k, rot, sx };
    const G = gRef.current, el = planeEl.current; if (!el) return;
    const pw = G.base * 0.5, s = k / 0.5;
    el.style.transform = `translate3d(${(x - pw / 2).toFixed(1)}px, ${(y - (pw * PLANE_AR) / 2).toFixed(1)}px, 0) rotate(${rot.toFixed(2)}deg) scale(${(s * sx).toFixed(3)}, ${s.toFixed(3)})`;
    const sh = shadowEl.current;
    if (sh) sh.style.transform = `translate3d(${(x - pw * k).toFixed(1)}px, ${(y + pw * k * 0.34).toFixed(1)}px, 0) scale(${(k * 2).toFixed(3)}, ${(k * 0.5).toFixed(3)})`;
  };

  // The way the plane flies: points are fractions of the screen, plus the size of the plane.
  const route = () => {
    const G = gRef.current, { w, h } = G, cx = w / 2;
    const pts: number[][] = [
      [cx, G.envTop + G.envH * 0.42, 0.3],
      [cx + w * 0.05, G.envTop - h * 0.1, 0.32],
      [w * 0.74, h * 0.24, 0.3],
      [w * 0.86, h * 0.12, 0.27],
      [w * 0.6, h * 0.08, 0.23],
      [w * 0.26, h * 0.16, 0.24],
      [w * 0.1, h * 0.32, 0.28],
      [w * 0.34, h * 0.5, 0.36],
      [w * 0.72, h * 0.58, 0.42],
      [w * 0.88, h * 0.72, 0.43],
      [w * 0.74, h * 0.86, 0.38],
      [w * 0.5, h * 0.935, 0.32],
    ];
    return pts;
  };
  const REST = { rot: -13, sx: 1 };

  const fly = (done: () => void) => {
    const pts = route(), n = pts.length - 1, dur = reduce ? 0.7 : 9.5;
    const step = (u: number) => {
      const G = gRef.current;
      const e = u * 0.55 + smooth(u) * 0.45, s = e * n;
      const [x, y, k] = spline(pts, s);
      const [x2, y2] = spline(pts, clamp(s + 0.02, 0, n)), [x1, y1] = spline(pts, clamp(s - 0.02, 0, n));
      const phi = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
      const sx = Math.tanh(-4 * Math.cos((phi * Math.PI) / 180));
      let rot = sx >= 0 ? phi - NOSE.plain : phi - NOSE.mirrored;
      rot = ((rot + 540) % 360) - 180;
      const wob = reduce ? 0 : Math.sin(u * 40) * 2.5;
      const land = smooth((u - 0.9) / 0.1);
      const rr = lerp(rot + wob, REST.rot, land);
      place(x, y, k, land > 0 ? lerp(rot + wob, REST.rot, land) : rr, land > 0 ? lerp(sx, REST.sx, land) : sx);
      // while it is still inside the envelope, only the part above the envelope's top edge shows
      const lay = planeLayer.current;
      if (lay) {
        const line = G.envTop + deskY.get() + 2;
        lay.style.clipPath = u < 0.2 ? `inset(0px 0px ${Math.max(0, G.h - line).toFixed(1)}px 0px)` : 'none';
      }
      const sh = shadowEl.current; if (sh) sh.style.opacity = String(land * 0.75);
    };
    step(0);
    if (planeEl.current) planeEl.current.style.opacity = '1';
    animate(0, 1, { duration: dur, ease: 'linear', onUpdate: step, onComplete: done });
  };

  const open = async () => {
    if (phase !== 'closed') return;
    setPhase('opening'); audio.start();
    animate(glow, 0, { duration: 0.2 });
    animate(flap, 180, { duration: 1.5, ease: [0.45, 0.05, 0.25, 1] });
    await sleep(1250); if (!alive.current) return;
    setPhase('flying');
    const G = gRef.current;
    sceneO.set(1); sceneY.set(-G.h * 0.28);
    animate(sceneY, 0, { duration: 3.4, delay: 0.6, ease: [0.3, 0.1, 0.2, 1] });
    animate(sceneS, 1, { duration: 3.8, delay: 0.6, ease: [0.3, 0.1, 0.2, 1] });
    animate(deskY, G.h * 1.05, { duration: 3.0, delay: 0.9, ease: [0.55, 0, 0.6, 0.85] });
    fly(() => { if (alive.current) setPhase('landed'); });
  };

  const unfoldIt = async () => {
    if (phase !== 'landed') return;
    setPhase('unfolding');
    const G = gRef.current, from = { ...pose.current };
    const to = { x: G.w / 2, y: G.h * 0.47, k: 0.52, rot: 63, sx: 1 };
    animate(dim, 1, { duration: 1.1 });
    animate(0, 1, { duration: 1.1, ease: [0.4, 0, 0.2, 1], onUpdate: (v) => place(lerp(from.x, to.x, v), lerp(from.y, to.y, v), lerp(from.k, to.k, v), lerp(from.rot, to.rot, v), 1) });
    const sh = shadowEl.current; if (sh) animate(0.75, 0, { duration: 0.6, onUpdate: (v) => { sh.style.opacity = String(v); } });
    await sleep(1000); if (!alive.current) return;
    setSheetOn(true);
    const pl = planeEl.current; if (pl) animate(1, 0, { duration: 0.5, delay: 0.15, onUpdate: (v) => { pl.style.opacity = String(v); } });
    animate(openP, 1, { duration: reduce ? 0.4 : 2.4, ease: [0.35, 0.05, 0.2, 1] });
    await sleep(reduce ? 500 : 2500); if (!alive.current) return;
    setPhase('letter');
  };

  const replay = () => {
    setPhase('closed'); setSheetOn(false);
    flap.set(0); deskY.set(0); deskO.set(1); sceneY.set(0); sceneO.set(0); sceneS.set(1.12); dim.set(0); openP.set(0);
    if (planeEl.current) planeEl.current.style.opacity = '0';
    if (shadowEl.current) shadowEl.current.style.opacity = '0';
    if (planeLayer.current) planeLayer.current.style.clipPath = 'none';
  };

  // The star on the envelope glows until you tap it.
  useEffect(() => { if (phase === 'closed') { const a = animate(glow, [0.25, 1, 0.25], { duration: 2.4, repeat: Infinity, ease: 'easeInOut' }); return () => a.stop(); } }, [phase, glow]);

  // One animation loop for the scene: a slow sideways drift of every layer (and the pointer), the fire embers and the snow.
  useEffect(() => {
    if (phase === 'closed' || phase === 'opening') return;
    let raf = 0, last = performance.now(); const t0 = last;
    const cur = { x: 0 };
    type Dot = { x: number; y: number; r: number; vy: number; sw: number; ph: number; a: number; ember?: boolean; life?: number };
    let dots: Dot[] = [], key = '';
    const depth = [0.012, 0.02, 0.034, 0.05];
    const loop = (now: number) => {
      const G = gRef.current, t = (now - t0) / 1000, dt = Math.min((now - last) / 1000, 0.05); last = now;
      const tx = clamp(pointer.current.x * 2, -1, 1) + (reduce ? 0 : Math.sin(t * 0.25) * 0.7);
      cur.x += (tx - cur.x) * 0.05;
      layerEls.current.forEach((el, i) => { if (el) el.style.transform = `translate3d(${(-cur.x * depth[i] * G.w).toFixed(2)}px,0,0)`; });
      const cv = snowEl.current;
      if (cv && !reduce) {
        const dpr = Math.min(window.devicePixelRatio || 1, 2), W = Math.round(G.w), H = Math.round(G.h);
        const k = `${W}x${H}x${dpr}`;
        if (k !== key) {
          key = k; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
          const n = clamp(Math.round((W * H) / 5200), 60, 170);
          dots = Array.from({ length: n }, () => ({ x: Math.random() * W, y: Math.random() * H, r: 0.8 + Math.random() * 2.4, vy: 16 + Math.random() * 36, sw: 6 + Math.random() * 14, ph: Math.random() * 6.28, a: 0.4 + Math.random() * 0.5 }));
          for (let i = 0; i < 26; i++) dots.push({ x: 0, y: 0, r: 0, vy: 0, sw: 0, ph: 0, a: 0, ember: true, life: -1 });
        }
        const c = cv.getContext('2d');
        if (c) {
          c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
          for (const f of dots) {
            if (f.ember) {
              if ((f.life ?? -1) <= 0) { f.life = 1.2 + Math.random() * 1.8; f.x = G.fx + (Math.random() - 0.5) * G.fire.w * 0.05; f.y = G.fy - G.fire.h * 0.08; f.vy = 40 + Math.random() * 70; f.sw = 8 + Math.random() * 22; f.ph = Math.random() * 6.28; f.r = 0.7 + Math.random() * 1.6; }
              f.life! -= dt; f.y -= f.vy * dt; f.x += Math.sin(t * 2 + f.ph) * f.sw * dt;
              const a = clamp(f.life!, 0, 1); c.globalAlpha = a; c.fillStyle = a > 0.5 ? '#ffd27a' : '#ff8a3a';
              c.beginPath(); c.arc(f.x, f.y, f.r, 0, 6.2832); c.fill(); continue;
            }
            f.y += f.vy * dt * (0.55 + f.r * 0.3); f.x += Math.sin(t * 0.9 + f.ph) * f.sw * dt;
            if (f.y > H + 6) { f.y = -6; f.x = Math.random() * W; }
            if (f.x < -6) f.x = W + 6; else if (f.x > W + 6) f.x = -6;
            c.globalAlpha = f.a; c.fillStyle = '#fff'; c.beginPath(); c.arc(f.x, f.y, f.r, 0, 6.2832); c.fill();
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

  const portrait = g.portrait;
  const flapH = (g.envW * FLAP_H) / EW;
  const dimBg = useTransform(dim, (v) => `rgba(6,10,24,${(v * 0.62).toFixed(3)})`);
  const glowO = useTransform(glow, (v) => v);
  const L = (i: number) => (el: HTMLDivElement | null) => { layerEls.current[i] = el; };

  return (
    <div ref={root} onPointerMove={onMove} className="relative w-full h-screen h-[100dvh] overflow-hidden select-none" style={{ background: '#0a1020', color: INK }}>
      {/* ───────── the snowy night ───────── */}
      <motion.div className="absolute inset-0 overflow-hidden pointer-events-none" style={{ opacity: sceneO, y: sceneY, scale: sceneS, transformOrigin: '50% 100%' }}>
        <div ref={L(0)} className="absolute inset-0" style={{ left: -g.w * 0.06, right: -g.w * 0.06 }}>
          <img src={`${P}${portrait ? 'sky_p' : 'sky'}.webp`} alt="" draggable={false} className="absolute inset-0 w-full h-full object-cover" />
        </div>
        <div ref={L(1)} className="absolute" style={{ left: g.hills.left, top: g.hills.top, width: g.hills.w, height: g.hills.h }}>
          <img src={`${P}hills.webp`} alt="" draggable={false} className={FILL} style={{ filter: 'brightness(.5) saturate(1.1) hue-rotate(8deg) contrast(1.05)' }} />
        </div>
        <div ref={L(2)} className="absolute" style={{ left: g.pines.left, top: g.pines.top, width: g.pines.w, height: g.pines.h }}>
          <img src={`${P}pines.webp`} alt="" draggable={false} className={FILL}
            style={{ WebkitMaskImage: 'linear-gradient(to bottom, transparent 0%, #000 34%)', maskImage: 'linear-gradient(to bottom, transparent 0%, #000 34%)' }} />
        </div>
        <div ref={L(3)} className="absolute" style={{ left: g.fire.left, top: g.fire.top, width: g.fire.w, height: g.fire.h }}>
          <img src={`${P}fire.webp`} alt="" draggable={false} className={FILL}
            style={{ filter: 'brightness(.82)', WebkitMaskImage: `radial-gradient(ellipse 22% 60% at 50% 58%, #000 60%, transparent 100%), linear-gradient(to bottom, #000 0%, #000 ${(FIRE.ground * 100 - 1).toFixed(1)}%, transparent ${(FIRE.ground * 100).toFixed(1)}%, #000 ${(FIRE.ground * 100 + 11).toFixed(1)}%)`, maskImage: `radial-gradient(ellipse 22% 60% at 50% 58%, #000 60%, transparent 100%), linear-gradient(to bottom, #000 0%, #000 ${(FIRE.ground * 100 - 1).toFixed(1)}%, transparent ${(FIRE.ground * 100).toFixed(1)}%, #000 ${(FIRE.ground * 100 + 11).toFixed(1)}%)` }} />
          {/* firelight on the snow */}
          <div className="absolute pointer-events-none" style={{ left: '24%', right: '24%', top: `${FIRE.ground * 100 + 2}%`, bottom: '-4%', mixBlendMode: 'screen', background: 'radial-gradient(ellipse at 50% 52%, rgba(255,150,50,.34), rgba(255,110,30,.1) 45%, rgba(255,90,20,0) 70%)', animation: reduce ? undefined : 'xa-flicker 1.7s ease-in-out infinite' }} />
        </div>
        <canvas ref={snowEl} className="absolute inset-0 w-full h-full pointer-events-none" />
      </motion.div>

      {/* ───────── the desk, the envelope ───────── */}
      <motion.div className="absolute inset-0 pointer-events-none" style={{ y: deskY, opacity: deskO }}>
        <div aria-hidden className="absolute left-0 right-0" style={{ top: -90, height: 90, background: 'linear-gradient(to bottom, rgba(0,0,0,0), rgba(0,0,0,.6))' }} />
        <img src={`${P}${portrait ? 'desk_p' : 'desk'}.webp`} alt="" draggable={false} className="absolute inset-0 w-full h-full object-cover" />
        <div className="absolute inset-0" style={{ background: 'radial-gradient(ellipse at 50% 55%, rgba(0,0,0,0) 40%, rgba(10,4,0,.6) 100%)' }} />

        <p className="absolute left-0 right-0 text-center font-['Great_Vibes'] px-4"
          style={{ top: Math.max(12, g.envTop - Math.max(34, Math.min(58, g.envW / 8)) * 1.8), fontSize: Math.max(34, Math.min(58, g.envW / 8)), color: '#FBE9C6', textShadow: '0 2px 14px rgba(0,0,0,.85)', opacity: phase === 'closed' ? 1 : 0, transition: 'opacity .6s', lineHeight: 1.1 }}>
          {who ? `For ${who}` : 'A Christmas card for you'}
        </p>

        <div className="absolute" style={{ left: g.envL, top: g.envTop, width: g.envW, height: g.envH, perspective: g.envW * 1.7, perspectiveOrigin: '50% 0%' }}>
          <img src={`${P}body.webp`} alt="" draggable={false} className={FILL} style={{ filter: 'drop-shadow(0 22px 24px rgba(0,0,0,.55)) drop-shadow(0 3px 5px rgba(0,0,0,.35))' }} />
          <motion.div className="absolute left-0 top-0 w-full" style={{ height: flapH, rotateX: flap, transformOrigin: '50% 0%', transformStyle: 'preserve-3d' }}>
            <div className="absolute left-0 top-0 w-full" style={{ ...face, height: (g.envW * FRONT_H) / EW }}>
              <img src={`${P}flap_front.webp`} alt="" draggable={false} className="w-full h-full block pointer-events-none" style={{ filter: 'drop-shadow(0 4px 5px rgba(0,0,0,.3))' }} />
            </div>
            <div className="absolute inset-0" style={{ ...face, transform: 'rotateY(180deg)' }}>
              <img src={`${P}lining.webp`} alt="" draggable={false} className={FILL} style={{ transform: 'rotate(180deg)' }} />
            </div>
          </motion.div>

          {phase === 'closed' && (
            <>
              <motion.span aria-hidden className="absolute rounded-full pointer-events-none"
                style={{ left: `calc(${STAR.u * 100}% - ${g.envW * 0.1}px)`, top: `calc(${STAR.v * 100}% - ${g.envW * 0.1}px)`, width: g.envW * 0.2, height: g.envW * 0.2, background: 'radial-gradient(circle, rgba(255,224,150,.75), rgba(255,224,150,0) 66%)', opacity: glowO }} />
              <button type="button" aria-label="Open the envelope" onClick={open} className="absolute focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#FFD25E]"
                style={{ inset: 0, background: 'transparent', cursor: 'pointer', pointerEvents: 'auto' }} />
            </>
          )}
        </div>

        <p className="absolute left-0 right-0 text-center font-['Cormorant_Garamond'] italic px-4"
          style={{ top: g.envTop + g.envH + Math.max(20, g.h * 0.045), fontSize: 22, color: '#FFF1D6', textShadow: '0 1px 3px rgba(0,0,0,.9), 0 2px 14px rgba(0,0,0,.9)', opacity: phase === 'closed' ? 1 : 0, transition: 'opacity .5s' }}>
          {content.hint || 'Tap the envelope to open'}
        </p>
      </motion.div>

      <motion.div className="absolute inset-0 pointer-events-none" style={{ background: dimBg, zIndex: 8 }} />

      {/* ───────── the paper plane ───────── */}
      <div ref={planeLayer} className="absolute inset-0 pointer-events-none" style={{ zIndex: 9 }}>
        <div ref={shadowEl} className="absolute left-0 top-0 rounded-full" style={{ width: g.base * 0.5, height: g.base * 0.5 * PLANE_AR * 0.5, opacity: 0, background: 'radial-gradient(ellipse, rgba(0,0,0,.55), rgba(0,0,0,0) 70%)', transformOrigin: '0 0', willChange: 'transform' }} />
        <div ref={planeEl} className="absolute left-0 top-0" style={{ width: g.base * 0.5, opacity: 0, willChange: 'transform, opacity' }}>
          <img src={`${P}plane.webp`} alt="" draggable={false} className="w-full h-auto block pointer-events-none" style={{ filter: 'drop-shadow(0 6px 8px rgba(0,0,0,.45))' }} />
        </div>
      </div>

      {phase === 'landed' && (
        <>
          <button type="button" aria-label="Unfold the paper plane" onClick={unfoldIt} className="absolute rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#FFD25E]"
            style={{ left: pose.current.x - g.base * 0.3, top: pose.current.y - g.base * 0.22, width: g.base * 0.6, height: g.base * 0.44, zIndex: 12, background: 'transparent', cursor: 'pointer' }} />
          <motion.p className="absolute left-0 right-0 text-center font-['Cormorant_Garamond'] italic pointer-events-none px-4" style={{ top: Math.max(14, g.h * 0.045), fontSize: 24, color: '#FFF1D6', textShadow: '0 1px 4px rgba(0,0,0,.9), 0 2px 16px rgba(0,0,0,.9)', zIndex: 12 }}
            initial={{ opacity: 0 }} animate={{ opacity: [0, 1, 0.55, 1] }} transition={{ duration: 2.4, delay: 0.4, repeat: Infinity, repeatType: 'mirror' }}>
            Tap the paper plane to unfold it
          </motion.p>
        </>
      )}

      {/* ───────── the paper opens ───────── */}
      {sheetOn && <OpenSheet g={g} openP={openP} hidden={phase === 'letter'} />}
      <AnimatePresence>
        {phase === 'letter' && <Letter key="letter" c={content} guest={who} g={g} onReplay={replay} />}
      </AnimatePresence>

      <AudioDock variant="gold" />

      <svg width="0" height="0" aria-hidden style={{ position: 'absolute' }}>
        <filter id="xa-deckle" x="-2%" y="-2%" width="104%" height="104%">
          <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="3" seed="7" result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="5" xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </svg>
      <style>{`
        @keyframes xa-flicker { 0%,100% { opacity: .85; transform: scale(1); } 22% { opacity: 1; transform: scale(1.03); } 47% { opacity: .72; transform: scale(.98); } 70% { opacity: 1; transform: scale(1.02); } }
      `}</style>
    </div>
  );
}

/* ═════════ The plane opens into a sheet of paper ═════════ */

type Geo = { w: number; h: number; sheetW: number; sheetH: number; base: number };

const paperBg = (w: number): React.CSSProperties => ({
  backgroundImage: `url(${P}paper.webp)`, backgroundSize: `${w * 2.2}px auto`, backgroundColor: '#efe4cc', backgroundPosition: '0 0',
});

/** The fold lines of the plane, kept on the open sheet as faint creases. */
function Creases({ opacity = 1 }: { opacity?: number }) {
  const lines = [
    [50, 0, 50, 100], [50, 0, 3, 56], [50, 0, 97, 56], [3, 56, 50, 40], [97, 56, 50, 40], [3, 78, 50, 62], [97, 78, 50, 62],
  ];
  return (
    <svg className="absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 100 100" preserveAspectRatio="none" style={{ opacity, mixBlendMode: 'multiply' }} aria-hidden>
      {lines.map(([a, b, c, d], i) => (
        <g key={i}>
          <line x1={a} y1={b} x2={c} y2={d} stroke="rgba(90,60,30,.34)" strokeWidth="0.35" vectorEffect="non-scaling-stroke" />
          <line x1={a + 0.25} y1={b} x2={c + 0.25} y2={d} stroke="rgba(255,255,255,.6)" strokeWidth="0.35" vectorEffect="non-scaling-stroke" />
        </g>
      ))}
    </svg>
  );
}

function OpenSheet({ g, openP, hidden }: { g: Geo; openP: ReturnType<typeof useMotionValue<number>>; hidden: boolean }) {
  const e = useTransform(openP, (v) => v);
  const clip = useTransform(e, (v) => polyAt(smooth(v * 1.25)));
  const tf = useTransform(e, (v) => `scale(${lerp(0.34, 1, smooth(v)).toFixed(4)}) rotateX(${lerp(58, 0, smooth(v * 1.1)).toFixed(2)}deg) rotateZ(${lerp(-4, 0, smooth(v)).toFixed(2)}deg)`);
  const bright = useTransform(e, (v) => `brightness(${lerp(0.78, 1, smooth(v)).toFixed(3)})`);
  const crease = useTransform(e, (v) => (v < 0.5 ? 1 : 1 - (v - 0.5) * 0.72));
  const fade = useTransform(e, (v) => clamp(v * 8, 0, 1));
  return (
    <motion.div aria-hidden className="absolute pointer-events-none" style={{ left: (g.w - g.sheetW) / 2, top: (g.h - g.sheetH) / 2, width: g.sheetW, height: g.sheetH, zIndex: 10, perspective: g.sheetW * 2.4, opacity: hidden ? 0 : fade }}>
      <motion.div className="absolute inset-0" style={{ transform: tf, filter: 'drop-shadow(0 18px 26px rgba(0,0,0,.55))' }}>
        <motion.div className="absolute inset-0" style={{ clipPath: clip, WebkitClipPath: clip, filter: bright }}>
          <div className="absolute inset-0" style={{ ...paperBg(g.sheetW), filter: 'url(#xa-deckle)' }} />
          <div className="absolute inset-0" style={{ background: 'radial-gradient(ellipse at 50% 45%, rgba(255,255,255,.18), rgba(120,80,30,.16) 100%)' }} />
          <motion.div className="absolute inset-0" style={{ opacity: crease }}><Creases /></motion.div>
        </motion.div>
      </motion.div>
    </motion.div>
  );
}

/* ═════════ The card itself ═════════ */

function Letter({ c, guest, g, onReplay }: { c: Content; guest: string; g: Geo; onReplay: () => void }) {
  const W = g.sheetW, H = g.sheetH, u = clamp(Math.min(W / 370, H / 760), 0.8, 1.4);
  const photo = (c.photos || []).find((x) => isSafeUrl(x.url));
  const heading = (c.heading || 'Merry Christmas').trim();
  const inner = W * 0.78;
  const headSize = clamp(inner / (heading.length * 0.4), 30 * u, 60 * u);
  const rise = (d: number) => ({ initial: { opacity: 0, y: 12 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.8, delay: 0.25 + d } });

  return (
    <motion.div className="absolute" style={{ left: (g.w - W) / 2, top: (g.h - H) / 2, width: W, height: H, zIndex: 10, filter: 'drop-shadow(0 18px 26px rgba(0,0,0,.55))' }}
      initial={{ opacity: 1 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <div className="absolute inset-0" style={{ ...paperBg(W), filter: 'url(#xa-deckle)' }} />
      <div className="absolute inset-0 pointer-events-none" style={{ background: 'radial-gradient(ellipse at 50% 45%, rgba(255,255,255,.18), rgba(120,80,30,.16) 100%)' }} />
      <Creases opacity={0.46} />
      <div className="absolute overflow-y-auto overflow-x-hidden text-center" style={{ inset: `${W * 0.06}px ${W * 0.06}px`, padding: `${W * 0.05}px ${W * 0.04}px ${W * 0.06}px`, overscrollBehavior: 'contain', scrollbarWidth: 'none', WebkitMaskImage: 'linear-gradient(to bottom, #000 94%, transparent)', maskImage: 'linear-gradient(to bottom, #000 94%, transparent)' }}>
        {guest && <motion.p {...rise(0)} className="font-['Great_Vibes']" style={{ fontSize: 30 * u, color: GOLD, lineHeight: 1.1 }}>Dear {guest},</motion.p>}
        <motion.h2 {...rise(0.1)} className="font-['Great_Vibes']" style={{ fontSize: headSize, lineHeight: 1.02, color: RED, marginTop: guest ? 4 * u : 0 }}>{heading}</motion.h2>
        <motion.div {...rise(0.2)} aria-hidden className="mx-auto flex items-center justify-center gap-2" style={{ marginTop: 6 * u, width: '58%' }}>
          <span style={{ flex: 1, height: 1, background: `linear-gradient(90deg, transparent, ${GOLD})` }} />
          <svg width={14 * u} height={14 * u} viewBox="0 0 20 20"><path d="M10 0 L12 8 L20 10 L12 12 L10 20 L8 12 L0 10 L8 8 Z" fill={GOLD} /></svg>
          <span style={{ flex: 1, height: 1, background: `linear-gradient(270deg, transparent, ${GOLD})` }} />
        </motion.div>

        {photo && (
          <motion.div {...rise(0.3)} className="relative mx-auto" style={{ width: Math.min(inner * 0.54, 205 * u), marginTop: 16 * u, transform: 'rotate(-2deg)' }}>
            <div style={{ background: '#fffdf8', padding: `${7 * u}px ${7 * u}px ${22 * u}px`, boxShadow: '0 5px 12px rgba(60,30,10,.35), 0 1px 2px rgba(60,30,10,.4)' }}>
              <img src={photo.url} alt={photo.caption || ''} draggable={false} className="block w-full select-none" style={{ aspectRatio: '4 / 5', objectFit: 'cover' }} />
            </div>
            {[-1, 1].map((s) => (
              <span key={s} aria-hidden className="absolute" style={{ top: -9 * u, left: s < 0 ? -12 * u : undefined, right: s > 0 ? -12 * u : undefined, width: 54 * u, height: 20 * u, transform: `rotate(${s * 36}deg)`, background: 'rgba(238,224,160,.72)', boxShadow: '0 1px 2px rgba(60,30,10,.25)' }} />
            ))}
          </motion.div>
        )}

        {c.message && (
          <motion.p {...rise(0.4)} className="font-['Cormorant_Garamond']" style={{ fontSize: 20 * u, lineHeight: 1.48, marginTop: 20 * u, whiteSpace: 'pre-line' }}>
            <RichText text={c.message} strongClassName="font-bold" />
          </motion.p>
        )}

        <motion.div {...rise(0.55)} style={{ marginTop: 14 * u }}>
          {c.signoff && <p className="font-['Cormorant_Garamond'] italic" style={{ fontSize: 21 * u }}>{c.signoff}</p>}
          {c.sender && <p className="font-['Great_Vibes']" style={{ fontSize: 38 * u, color: RED, lineHeight: 1.1 }}>{c.sender}</p>}
          {c.postscript && <p className="font-['Cormorant_Garamond'] italic" style={{ fontSize: 17.5 * u, marginTop: 10 * u, color: '#6b4a3e' }}>P.S. {c.postscript}</p>}
        </motion.div>

        <motion.div {...rise(0.7)} style={{ marginTop: 22 * u }}>
          <button type="button" onClick={onReplay} className="font-['Cormorant_Garamond'] italic underline underline-offset-4" style={{ fontSize: 17 * u, color: '#7a5a48' }}>Watch it again</button>
        </motion.div>
      </div>
    </motion.div>
  );
}
