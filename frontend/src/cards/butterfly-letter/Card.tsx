import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, animate, motion, useMotionValue, useTransform } from 'framer-motion';
import { AudioDock, useCardAudio } from '@/templates/shared/audio';
import { RichText, isSafeUrl } from '@/templates/shared/RichText';

/** Same names as the "key" of every field in card.json. */
interface Content {
  partner1: string; partner2: string; photos: { url: string; caption: string }[];
  recipient: string; sealHint: string;
  intro: string; welcome: string; dateText: string; timeText: string; dateISO: string;
  venue: string; address: string; mapLink: string;
  programme: { time: string; what: string }[]; dressCode: string; rsvpPhone: string; rsvpBy: string;
}

// Pictures live in public/pack/butterfly-letter/.
const P = '/pack/butterfly-letter/';
const INK = '#4a3526';
const BURGUNDY = '#7a2433';
const GOLD = '#A8863C';
const sleep = (ms: number) => new Promise<void>((r) => window.setTimeout(r, ms));
const face = { backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden' } as const;

// The envelope picture is 1600 x 1051. The flap is the triangle below, measured in those units.
const EW = 1600, EH = 1051, HINGE = 30;
const FLAP: [number, number][] = [[8, HINGE], [490, 500], [730, 740], [770, 792], [830, 792], [900, 735], [1130, 490], [1598, HINGE]];
const LINING: [number, number][] = FLAP.map(([x, y]) => [800 + (x - 800) * 0.92, HINGE + (y - HINGE) * 0.92]);
const poly = (pts: [number, number][]) => `polygon(${pts.map(([x, y]) => `${((x / EW) * 100).toFixed(2)}% ${((y / EH) * 100).toFixed(2)}%`).join(',')})`;
const FLAP_CLIP = poly(FLAP), LINING_CLIP = poly(LINING);
const SEAL_AT = { x: 50, y: 69, w: 21 };   // centre of the seal and its width, in % of the envelope

// Butterfly picture proportions
const BF = { w: 900, h: 699 }, REST = { w: 600, h: 621 }, VASE = { w: 979, h: 1325 }, STAGE_AR = 1449 / 2576;
const BLOOM = { x: 0.79, y: 0.31 }, SCROLL = { x: 0.5, y: 0.27 };   // spots on the vase picture (0 to 1)

type Pt = [number, number];
function spline(p: Pt[], u: number): Pt {
  const n = p.length - 1, f = Math.min(Math.max(u, 0) * n, n - 1e-6), i = Math.floor(f), t = f - i;
  const a = p[Math.max(i - 1, 0)], b = p[i], c = p[i + 1], d = p[Math.min(i + 2, n)];
  const k = (q0: number, q1: number, q2: number, q3: number) => 0.5 * (2 * q1 + (-q0 + q2) * t + (2 * q0 - 5 * q1 + 4 * q2 - q3) * t * t + (-q0 + 3 * q1 - 3 * q2 + q3) * t * t * t);
  return [k(a[0], b[0], c[0], d[0]), k(a[1], b[1], c[1], d[1])];
}
const smooth = (x: number) => { const t = Math.min(Math.max(x, 0), 1); return t * t * (3 - 2 * t); };

/** A guest's name from the share link (?to=Name), so one card can greet each guest. */
function guestFromLink() {
  try { return (new URLSearchParams(window.location.search).get('to') || '').trim().slice(0, 40); } catch { return ''; }
}

export default function ButterflyLetter({ content }: { content: Content }) {
  const audio = useCardAudio();
  const root = useRef<HTMLDivElement>(null);
  const alive = useRef(true);
  const flyEl = useRef<HTMLDivElement>(null), wingL = useRef<HTMLDivElement>(null), wingR = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 390, h: 780 });
  const [phase, setPhase] = useState<'closed' | 'opening' | 'flying' | 'garden'>('closed');
  const [cracked, setCracked] = useState(false);
  const [split, setSplit] = useState(false);
  const [sceneGone, setSceneGone] = useState(false);
  const [gardenOn, setGardenOn] = useState(false);
  const [flying, setFlying] = useState(false);
  const [landed, setLanded] = useState(false);
  const [letter, setLetter] = useState(false);
  const flap = useMotionValue(0);
  const guest = useMemo(guestFromLink, []);
  const who = guest || (content.recipient || '').trim();

  useLayoutEffect(() => {
    const el = root.current; if (!el) return;
    const read = () => setSize({ w: el.clientWidth || window.innerWidth, h: el.clientHeight || window.innerHeight });
    read();
    const ro = new ResizeObserver(read); ro.observe(el);
    return () => ro.disconnect();
  }, []);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);

  // Everything is laid out from the screen size, so nothing is ever cropped or off-screen.
  const g = useMemo(() => {
    const { w, h } = size;
    const W = Math.min(w * 0.9, (h * 0.56 - 12) / 0.77, 760);
    const Hh = (W * EH) / EW, envL = (w - W) / 2, envTop = h * 0.56 - Hh / 2, hingeY = envTop + (Hh * HINGE) / EH;
    const tall = w / h < 0.8;                       // phones: the garden fills the screen; wide screens: it sits in the middle with soft sides
    // phones: the tall garden fills the screen. Wider screens: the wide garden fills the whole screen (never stretched or letterboxed)
    const sH = tall ? Math.max(h, w / STAGE_AR) : Math.max(h, (w * 9) / 16), sW = tall ? sH * STAGE_AR : (sH * 16) / 9;
    const sL = (w - sW) / 2, sT = tall ? (h - sH) / 2 : (h - sH) * 0.85;
    const vH = tall ? Math.min(sH * 0.42, h * 0.5) : Math.min(sH * 0.5, h * 0.64), vW = (vH * VASE.w) / VASE.h;
    const vL = sL + sW * (tall ? 0.5 : 0.499) - vW / 2, vT = sT + sH * (tall ? 0.728 : 0.825) - vH;
    const rW = vW * 0.34, rH = (rW * REST.h) / REST.w;
    const bloom = { x: vL + BLOOM.x * vW, y: vT + BLOOM.y * vH };
    const rest = { l: bloom.x - rW * 0.55, t: bloom.y - rH * 0.86, w: rW, h: rH };
    const bw = Math.min(w * 0.46, h * 0.32, 300), bh = (bw * BF.h) / BF.w;
    return { w, h, W, Hh, envL, envTop, hingeY, tall, sH, sW, sL, sT, vH, vW, vL, vT, rest, bloom, bw, bh };
  }, [size]);
  const gRef = useRef(g); gRef.current = g;

  /** The butterfly: a 3D wing beat, a curved flight out of the envelope and over the garden, then it settles on a bloom. */
  const fly = () => new Promise<void>((done) => {
    const G = gRef.current;
    const cx = G.w / 2;
    const rise: Pt = [cx, Math.max(G.h * 0.1, G.hingeY - G.h * 0.12)], land: Pt = [G.rest.l + G.rest.w * 0.5, G.rest.t + G.rest.h * 0.4];
    // up out of the envelope, then one soft arc to the bloom
    const path: Pt[] = [[cx, G.envTop + G.Hh * 0.5], rise, [rise[0] + (land[0] - rise[0]) * 0.45, Math.min(rise[1], land[1]) - G.h * 0.04], [land[0] - (land[0] - rise[0]) * 0.1, land[1] - G.h * 0.12], land];
    const finalScale = (G.rest.w * 1.5) / G.bw, D = 7500, t0 = performance.now();
    let rot = 0;
    setFlying(true);
    const frame = (now: number) => {
      if (!alive.current) return done();
      const raw = Math.min((now - t0) / D, 1), u = 0.3 * raw + 0.7 * smooth(raw);
      const [x, y] = spline(path, u), [x2, y2] = spline(path, Math.min(u + 0.012, 1));
      const calm = 1 - Math.pow(raw, 5);
      const wx = Math.sin(now / 520) * 4 * calm, wy = Math.sin(now / 340) * 3 * calm;
      const target = (Math.atan2(x2 - x, -(y2 - y)) * 180) / Math.PI;
      let dr = target - rot; while (dr > 180) dr -= 360; while (dr < -180) dr += 360;
      rot += dr * (raw > 0.93 ? 0.02 : 0.045);
      const sc = u < 0.14 ? 0.4 + 0.6 * smooth(u / 0.14) : 1 + (finalScale - 1) * smooth((u - 0.14) / 0.86);
      const ramp = Math.min(raw / 0.08, 1), settle = raw > 0.9 ? (raw - 0.9) / 0.1 : 0;
      const beat = 0.5 + 0.5 * Math.sin(now * 0.0145);
      const theta = (70 * (1 - ramp) + ramp * (6 + 58 * beat)) * (1 - settle) + 62 * settle;
      const el = flyEl.current;
      if (el) el.style.transform = `translate(${x + wx - G.bw / 2}px, ${y + wy - G.bh / 2}px) rotate(${rot}deg) scale(${sc})`;
      if (wingL.current) wingL.current.style.transform = `rotateY(${theta}deg)`;
      if (wingR.current) wingR.current.style.transform = `rotateY(${-theta}deg)`;
      if (raw < 1) requestAnimationFrame(frame); else done();
    };
    requestAnimationFrame(frame);
  });

  const open = async () => {
    if (phase !== 'closed') return;
    setPhase('opening'); audio.start(); setCracked(true);
    await sleep(380); if (!alive.current) return;
    setSplit(true);
    await sleep(520); if (!alive.current) return;
    animate(flap, 180, { duration: 1.5, ease: [0.45, 0.05, 0.25, 1] });
    await sleep(1150); if (!alive.current) return;
    setPhase('flying');
    window.setTimeout(() => { if (alive.current) { setSceneGone(true); setGardenOn(true); } }, 1800);
    await fly(); if (!alive.current) return;
    setFlying(false); setLanded(true); setPhase('garden');
  };

  const replay = () => {
    setLetter(false); setLanded(false); setFlying(false); setGardenOn(false); setSceneGone(false);
    setSplit(false); setCracked(false); flap.set(0); setPhase('closed');
  };

  const portrait = size.w / size.h < 1;
  const sealD = (g.W * SEAL_AT.w) / 100;

  return (
    <div ref={root} className="relative w-full h-screen h-[100dvh] overflow-hidden select-none" style={{ background: '#1a0f0a', color: INK }}>
      {/* ───────── the desk and the envelope ───────── */}
      <div className="absolute inset-0" style={{ opacity: sceneGone ? 0 : 1, transition: 'opacity 6s ease-in-out', pointerEvents: sceneGone ? 'none' : 'auto' }}>
        <img src={`${P}${portrait ? 'desk_portrait' : 'desk'}.webp`} alt="" draggable={false} className="absolute inset-0 w-full h-full object-cover pointer-events-none" />
        <div className="absolute inset-0 pointer-events-none" style={{ background: 'radial-gradient(ellipse at 50% 55%, rgba(0,0,0,0) 38%, rgba(12,6,2,.6) 100%)' }} />

        <p className="absolute left-0 right-0 text-center font-['Great_Vibes'] pointer-events-none px-4"
          style={{ top: Math.max(10, g.envTop - Math.max(30, Math.min(54, g.W / 9)) * 1.5), fontSize: Math.max(30, Math.min(54, g.W / 9)), color: '#F6E7C8', textShadow: '0 2px 14px rgba(0,0,0,.8)', opacity: phase === 'closed' ? 1 : 0, transition: 'opacity .6s', lineHeight: 1.1 }}>
          {who ? `For ${who}` : 'You are invited'}
        </p>

        {/* envelope */}
        <div className="absolute" style={{ left: g.envL, top: g.envTop, width: g.W, height: g.Hh, perspective: g.W * 1.6, perspectiveOrigin: `50% ${(HINGE / EH) * 100}%` }}>
          <img src={`${P}envelope.webp`} alt="" draggable={false} className="absolute inset-0 w-full h-full pointer-events-none" style={{ filter: 'drop-shadow(0 26px 28px rgba(0,0,0,.6)) drop-shadow(0 4px 6px rgba(0,0,0,.35))' }} />
          {/* inside the envelope: shadow and the edge of a cream card */}
          <div className="absolute inset-0 pointer-events-none" style={{ clipPath: FLAP_CLIP, background: 'linear-gradient(180deg,#1d120a 0%,#3a2819 55%,#4c3822 100%)' }}>
            <div className="absolute left-0 right-0" style={{ top: '44%', bottom: 0, background: 'linear-gradient(180deg,#d8c9a4,#efe3c8 22%,#f3e9d1)', boxShadow: '0 -6px 14px rgba(0,0,0,.45)' }} />
            <div className="absolute inset-0" style={{ boxShadow: 'inset 0 18px 30px rgba(0,0,0,.55)' }} />
          </div>

          {/* the flap, hinged along the top edge */}
          <motion.div className="absolute inset-0 pointer-events-none" style={{ rotateX: flap, transformOrigin: `50% ${(HINGE / EH) * 100}%`, transformStyle: 'preserve-3d' }}>
            <div className="absolute inset-0" style={{ ...face, clipPath: FLAP_CLIP, backgroundImage: `url(${P}envelope.webp)`, backgroundSize: '100% 100%' }} />
            <div className="absolute inset-0" style={{ ...face, transform: 'rotateY(180deg)', clipPath: FLAP_CLIP, background: 'linear-gradient(180deg,#e2d4b4,#d3c29c)' }}>
              <div className="absolute inset-0" style={{ clipPath: LINING_CLIP, overflow: 'hidden' }}>
                <div className="absolute inset-0" style={{ transform: 'rotate(180deg)', backgroundImage: `url(${P}lining.webp)`, backgroundSize: 'cover', backgroundPosition: 'center' }} />
              </div>
            </div>
          </motion.div>

          {/* the wax seal, cracking in two */}
          {[-1, 1].map((side) => (
            <motion.img key={side} src={`${P}seal.webp`} alt="" draggable={false} aria-hidden className="absolute pointer-events-none"
              style={{ left: `${SEAL_AT.x - SEAL_AT.w / 2}%`, top: `calc(${SEAL_AT.y}% - ${sealD * 0.53}px)`, width: `${SEAL_AT.w}%`, zIndex: 6,
                clipPath: side < 0 ? 'polygon(0 0,53% 0,47% 13%,56% 30%,46% 48%,55% 66%,47% 84%,53% 100%,0 100%)' : 'polygon(53% 0,100% 0,100% 100%,53% 100%,47% 84%,55% 66%,46% 48%,56% 30%,47% 13%)',
                filter: 'drop-shadow(0 5px 6px rgba(0,0,0,.5))', transformOrigin: side < 0 ? '100% 0%' : '0% 0%' }}
              initial={false}
              animate={split ? { x: side * g.W * 0.07, y: g.W * 0.9, rotate: side * 38, opacity: 0 } : cracked ? { x: side * 5, rotate: side * 3, opacity: 1 } : { x: 0, y: 0, rotate: 0, opacity: 1 }}
              transition={split ? { duration: 1.15, ease: [0.55, 0, 0.9, 0.55] } : { duration: 0.3, ease: 'easeOut' }} />
          ))}
          <motion.svg viewBox="0 0 100 100" aria-hidden className="absolute pointer-events-none" style={{ left: `${SEAL_AT.x - SEAL_AT.w / 2}%`, top: `calc(${SEAL_AT.y}% - ${sealD * 0.53}px)`, width: `${SEAL_AT.w}%`, zIndex: 7 }}
            initial={false} animate={{ opacity: cracked && !split ? 1 : 0 }} transition={{ duration: 0.12 }}>
            <motion.path d="M50 22 L46 34 L54 44 L45 55 L53 66 L48 78" fill="none" stroke="#1a0206" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"
              initial={false} animate={{ pathLength: cracked ? 1 : 0 } as never} transition={{ duration: 0.3 }} />
          </motion.svg>

          {/* a glow that says "tap here" */}
          {phase === 'closed' && (
            <motion.span aria-hidden className="absolute rounded-full pointer-events-none" style={{ left: `calc(${SEAL_AT.x}% - ${sealD * 0.7}px)`, top: `calc(${SEAL_AT.y}% - ${sealD * 0.7}px)`, width: sealD * 1.4, height: sealD * 1.4, zIndex: 5, background: 'radial-gradient(circle, rgba(255,214,140,.55), rgba(255,214,140,0) 66%)' }}
              animate={{ opacity: [0.3, 1, 0.3], scale: [0.9, 1.08, 0.9] }} transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }} />
          )}
          {phase === 'closed' && (
            <button type="button" aria-label="Open the envelope" onClick={open} className="absolute focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#FFD25E]"
              style={{ inset: 0, zIndex: 8, background: 'transparent', cursor: 'pointer' }} />
          )}
        </div>

        <p className="absolute left-0 right-0 text-center font-['Cormorant_Garamond'] italic pointer-events-none px-4"
          style={{ top: g.envTop + g.Hh + Math.max(18, g.h * 0.04), fontSize: 22, color: '#FFF1D6', textShadow: '0 1px 3px rgba(0,0,0,.9), 0 2px 14px rgba(0,0,0,.9)', opacity: phase === 'closed' ? 1 : 0, transition: 'opacity .5s' }}>
          {content.sealHint || 'Tap the seal to open'}
        </p>
      </div>

      {/* ───────── the garden ───────── */}
      <div className="absolute inset-0" style={{ opacity: gardenOn ? 1 : 0, transition: 'opacity 6s ease-in-out', pointerEvents: gardenOn ? 'auto' : 'none' }}>
        <div className="absolute inset-0" style={{ transformOrigin: `${g.vL + g.vW * SCROLL.x}px ${g.vT + g.vH * SCROLL.y}px`, transform: landed ? 'scale(1.4)' : 'scale(1)', transition: landed ? 'transform 7s cubic-bezier(.3,.1,.2,1)' : 'none' }}>
        <img src={`${P}${g.tall ? 'garden' : 'garden_wide'}.webp`} alt="" draggable={false} className="absolute pointer-events-none"
          style={{ left: g.sL, top: g.sT, width: g.sW, height: g.sH, maxWidth: 'none', transform: gardenOn ? 'scale(1)' : 'scale(1.07)', transition: 'transform 9s cubic-bezier(.2,.6,.2,1)' }} />
        <div className="absolute inset-0 pointer-events-none" style={{ background: 'radial-gradient(ellipse at 50% 60%, rgba(255,236,190,.14), rgba(0,0,0,0) 55%), radial-gradient(ellipse at 50% 50%, rgba(0,0,0,0) 55%, rgba(10,16,6,.35) 100%)' }} />

        {/* the vase, standing on the stone table */}
        <div className="absolute pointer-events-none" style={{ left: g.vL + g.vW * 0.08, top: g.vT + g.vH * 0.985, width: g.vW * 0.84, height: g.vH * 0.06, background: 'radial-gradient(ellipse at 50% 50%, rgba(40,24,10,.55), rgba(40,24,10,0) 68%)', filter: 'blur(3px)' }} />
        <motion.img src={`${P}vase.webp`} alt="" draggable={false} className="absolute pointer-events-none" style={{ left: g.vL, top: g.vT, width: g.vW, height: g.vH, maxWidth: 'none', filter: 'drop-shadow(0 6px 10px rgba(30,20,8,.35))' }}
          initial={false} animate={{ opacity: gardenOn ? 1 : 0, y: gardenOn ? 0 : 16 }} transition={{ duration: 3, delay: 2.5 }} />

        {landed && !letter && (
          <motion.span aria-hidden className="absolute rounded-full pointer-events-none" style={{ left: g.vL + g.vW * SCROLL.x - g.vW * 0.32, top: g.vT + g.vH * SCROLL.y - g.vW * 0.32, width: g.vW * 0.64, height: g.vW * 0.64, background: 'radial-gradient(circle, rgba(255,226,150,.8), rgba(255,226,150,0) 64%)', mixBlendMode: 'screen' }}
            initial={{ opacity: 0 }} animate={{ opacity: [0.15, 0.85, 0.15], scale: [0.9, 1.1, 0.9] }} transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }} />
        )}
        {landed && !letter && [0, 0.9, 1.8].map((d) => (
          <motion.span key={d} aria-hidden className="absolute rounded-full pointer-events-none"
            style={{ left: g.vL + g.vW * SCROLL.x - g.vW * 0.09, top: g.vT + g.vH * SCROLL.y - g.vW * 0.09, width: g.vW * 0.18, height: g.vW * 0.18, border: '2.5px solid rgba(255,232,170,.95)', boxShadow: '0 0 14px rgba(255,220,140,.8), inset 0 0 12px rgba(255,220,140,.5)' }}
            initial={{ opacity: 0, scale: 0.4 }} animate={{ opacity: [0, 0.95, 0], scale: [0.4, 1.5, 2.6] }} transition={{ duration: 2.7, repeat: Infinity, ease: 'easeOut', delay: d }} />
        ))}
        {landed && (
          <button type="button" aria-label="Unroll the invitation" onClick={() => setLetter(true)} className="absolute focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#FFD25E]"
            style={{ left: g.vL + g.vW * 0.34, top: g.vT - g.vH * 0.02, width: g.vW * 0.32, height: g.vH * 0.5, background: 'transparent', cursor: 'pointer', zIndex: 5 }} />
        )}

        {/* the butterfly, resting on a bloom */}
        <motion.img src={`${P}resting.webp`} alt="" draggable={false} className="absolute pointer-events-none" style={{ left: g.rest.l, top: g.rest.t, width: g.rest.w, height: g.rest.h, maxWidth: 'none', transformOrigin: '30% 90%', filter: 'drop-shadow(0 3px 4px rgba(0,0,0,.35))' }}
          initial={false} animate={landed ? { opacity: 1, rotate: [0, 2.5, -1, 0] } : { opacity: 0 }} transition={landed ? { opacity: { duration: 0.35 }, rotate: { duration: 3.4, repeat: Infinity, ease: 'easeInOut', delay: 0.6 } } : { duration: 0.1 }} />

        </div>

        <p className="absolute left-0 right-0 text-center font-['Cormorant_Garamond'] italic pointer-events-none px-4"
          style={{ bottom: Math.max(26, g.h * 0.055), fontSize: 24, color: '#FFFBEF', textShadow: '0 1px 3px rgba(0,0,0,.85), 0 2px 16px rgba(0,0,0,.8)', opacity: landed && !letter ? 1 : 0, transition: 'opacity .8s .8s' }}>
          {who ? `${who}, tap the scroll` : 'Tap the scroll to read'}
        </p>
        {landed && !letter && (
          <button type="button" onClick={replay} className="absolute left-1/2 -translate-x-1/2 font-['Cormorant_Garamond'] text-[#FFFBEF]/85 underline underline-offset-4 text-base" style={{ bottom: Math.max(8, g.h * 0.02), textShadow: '0 1px 6px rgba(0,0,0,.9)' }}>Watch it again</button>
        )}
      </div>

      {/* ───────── the butterfly in flight ───────── */}
      <div ref={flyEl} aria-hidden className="absolute left-0 top-0 pointer-events-none" style={{ width: g.bw, height: g.bh, zIndex: 20, opacity: flying ? 1 : 0, perspective: g.bw * 2.2, willChange: 'transform', filter: 'drop-shadow(0 10px 10px rgba(0,0,0,.35))' }}>
        <div ref={wingL} className="absolute top-0 left-0 h-full" style={{ width: '50%', transformOrigin: '100% 50%', backgroundImage: `url(${P}morpho.webp)`, backgroundSize: '200% 100%', backgroundPosition: '0 0', backgroundRepeat: 'no-repeat', transform: 'rotateY(70deg)' }} />
        <div ref={wingR} className="absolute top-0 right-0 h-full" style={{ width: '50%', transformOrigin: '0% 50%', backgroundImage: `url(${P}morpho.webp)`, backgroundSize: '200% 100%', backgroundPosition: '100% 0', backgroundRepeat: 'no-repeat', transform: 'rotateY(-70deg)' }} />
      </div>

      {/* ───────── the invitation ───────── */}
      <AnimatePresence>
        {letter && <Letter key="letter" c={content} guest={who} onClose={() => setLetter(false)} />}
      </AnimatePresence>

      <AudioDock variant="gold" />
    </div>
  );
}

/* ═════════ The unrolled letter ═════════ */

function Letter({ c, guest, onClose }: { c: Content; guest: string; onClose: () => void }) {
  const p = useMotionValue(0);
  const clip = useTransform(p, (v) => `inset(0 0 ${(1 - v) * 100}% 0)`);
  const rollTop = useTransform(p, (v) => `${v * 100}%`);
  const [map, setMap] = useState<number | null>(null);   // y of the "Show on the map" button inside the scrolling letter
  const boxRef = useRef<HTMLDivElement>(null);
  const openMap = (btn: HTMLElement) => {
    const box = boxRef.current; if (!box) return;
    const y = btn.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop;
    setMap(y);
    // make room above the button so the whole popup is on screen
    box.scrollTo({ top: Math.max(0, y - Math.min(box.clientHeight * 0.78, 470)), behavior: 'auto' });
  };
  useEffect(() => { const a = animate(p, 1, { duration: 2.1, ease: [0.4, 0.1, 0.25, 1], delay: 0.25 }); return () => a.stop(); }, [p]);

  const rise = { initial: { opacity: 0, y: 18 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true, margin: '-6%' }, transition: { duration: 0.8 } } as const;
  const photos = (c.photos || []).filter((x) => isSafeUrl(x.url));
  const rows = (c.programme || []).filter((r) => r.what || r.time);
  const roll = { height: 24, left: -10, right: -10, borderRadius: 12, background: 'linear-gradient(180deg,#5a4318,#d9b765 30%,#f6e2a6 50%,#a98733 78%,#4f3a12)', boxShadow: '0 6px 12px rgba(0,0,0,.45)' } as const;

  return (
    <motion.div ref={boxRef} className="absolute inset-0 overflow-y-auto overflow-x-hidden" style={{ zIndex: 30, background: 'rgba(24,16,8,.55)', backdropFilter: 'blur(10px)', WebkitBackdropFilter: 'blur(10px)', overscrollBehavior: 'contain' }}
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.5 }}>
      {/* top left, because the music button sits top right */}
      <div className="sticky top-0 h-0 flex justify-start pl-3 pt-3" style={{ zIndex: 40 }}>
        <button type="button" onClick={onClose} aria-label="Close the invitation" className="w-11 h-11 rounded-full text-2xl leading-none flex items-center justify-center" style={{ background: 'rgba(246,231,200,.94)', color: BURGUNDY, boxShadow: '0 4px 14px rgba(0,0,0,.4)' }}>×</button>
      </div>

      <div className="relative mx-auto" style={{ width: 'min(92%, 540px)', marginTop: 34, marginBottom: 56 }}>
        <motion.div style={{ clipPath: clip, WebkitClipPath: clip }}>
          <div style={{ backgroundImage: `url(${P}parchment.webp)`, backgroundSize: 'cover', backgroundColor: '#e8d8b4', boxShadow: '0 30px 60px rgba(0,0,0,.5)', padding: '56px 9% 64px', textAlign: 'center' }}>
            {guest && <motion.p {...rise} className="font-['Great_Vibes']" style={{ fontSize: 34, color: BURGUNDY, lineHeight: 1.1 }}>Dear {guest},</motion.p>}
            <motion.p {...rise} className="font-['Cormorant_Garamond'] italic" style={{ fontSize: 21, marginTop: guest ? 10 : 0 }}>{c.intro}</motion.p>
            <motion.h2 {...rise} className="font-['Great_Vibes']" style={{ fontSize: 'clamp(52px, 15vw, 76px)', lineHeight: 0.95, color: BURGUNDY, marginTop: 14 }}>
              {c.partner1}<span className="block" style={{ fontSize: '0.5em', color: GOLD, margin: '2px 0' }}>&amp;</span>{c.partner2}
            </motion.h2>
            <Rule />

            <motion.div {...rise} className="grid grid-cols-2 gap-3" style={{ marginTop: 6 }}>
              {[c.partner1, c.partner2].map((n, i) => <Portrait key={i} url={photos[i]?.url} name={n} />)}
            </motion.div>

            {c.welcome && <motion.p {...rise} className="font-['Cormorant_Garamond']" style={{ fontSize: 22, lineHeight: 1.45, marginTop: 22 }}><RichText text={c.welcome} strongClassName="font-bold" /></motion.p>}
            <Rule />

            <motion.div {...rise}>
              <p className="font-['Playfair_Display']" style={{ fontSize: 26, color: BURGUNDY, lineHeight: 1.2 }}>{c.dateText}</p>
              {c.timeText && <p className="font-['Cormorant_Garamond'] italic" style={{ fontSize: 23, marginTop: 4 }}>at {c.timeText}</p>}
            </motion.div>
            <Countdown iso={c.dateISO} />

            <Rule />
            <motion.div {...rise}>
              <p className="font-['Playfair_Display']" style={{ fontSize: 23, lineHeight: 1.25 }}>{c.venue}</p>
              {c.address && <p className="font-['Cormorant_Garamond'] italic" style={{ fontSize: 20, marginTop: 4, opacity: 0.85 }}>{c.address}</p>}
              <button type="button" onClick={(e) => openMap(e.currentTarget)} className="font-['Cormorant_Garamond'] font-semibold" style={{ marginTop: 16, padding: '11px 26px', fontSize: 20, borderRadius: 999, color: '#FFF6DD', background: `linear-gradient(180deg,#9a2e40,${BURGUNDY})`, boxShadow: '0 6px 14px rgba(90,20,30,.35), inset 0 1px 0 rgba(255,255,255,.25)' }}>Show on the map</button>
            </motion.div>

            {rows.length > 0 && (<>
              <Rule />
              <motion.ul {...rise} className="list-none p-0 m-0" style={{ textAlign: 'left' }}>
                {rows.map((r, i) => (
                  <li key={i} className="flex items-baseline gap-3 font-['Cormorant_Garamond']" style={{ fontSize: 21, padding: '5px 0' }}>
                    <span className="font-bold shrink-0" style={{ color: BURGUNDY, minWidth: '4.6em' }}>{r.time}</span>
                    <span className="flex-1" style={{ borderBottom: `1px dotted ${GOLD}`, transform: 'translateY(-4px)' }} />
                    <span className="text-right" style={{ maxWidth: '58%' }}>{r.what}</span>
                  </li>
                ))}
              </motion.ul>
            </>)}

            {c.dressCode && <motion.p {...rise} className="font-['Cormorant_Garamond']" style={{ fontSize: 21, marginTop: 22 }}><span className="font-bold" style={{ color: BURGUNDY }}>Dress code.</span> {c.dressCode}</motion.p>}

            <Rule />
            <Reply c={c} guest={guest} />
            <motion.p {...rise} className="font-['Great_Vibes']" style={{ fontSize: 38, color: BURGUNDY, marginTop: 30, lineHeight: 1.1 }}>{c.partner1} &amp; {c.partner2}</motion.p>
          </div>
        </motion.div>
        <div className="absolute" style={{ ...roll, top: -12, zIndex: 3 }} aria-hidden />
        <motion.div className="absolute" style={{ ...roll, top: rollTop, y: -12, zIndex: 3 }} aria-hidden />
      </div>

      <AnimatePresence>{map !== null && <MapPopup c={c} y={map} height={boxRef.current?.scrollHeight || 0} onClose={() => setMap(null)} />}</AnimatePresence>
    </motion.div>
  );
}

function Rule() {
  return (
    <div aria-hidden className="flex items-center justify-center gap-3" style={{ margin: '26px 0' }}>
      <span style={{ height: 1, width: '28%', background: `linear-gradient(90deg,transparent,${GOLD})` }} />
      <span style={{ width: 8, height: 8, transform: 'rotate(45deg)', background: GOLD }} />
      <span style={{ height: 1, width: '28%', background: `linear-gradient(270deg,transparent,${GOLD})` }} />
    </div>
  );
}

/** A portrait in an antique gold oval, or the first letter of the name when there is no photo. */
function Portrait({ url, name }: { url?: string; name: string }) {
  return (
    <div className="relative w-full" style={{ aspectRatio: '720 / 860', filter: 'drop-shadow(0 8px 10px rgba(60,40,10,.35))' }}>
      <div className="absolute overflow-hidden" style={{ left: '16.6%', right: '16.6%', top: '14.4%', bottom: '14.4%', borderRadius: '50%', background: 'radial-gradient(circle at 40% 30%, #f3e3e0, #d8bfa0)' }}>
        {url ? <img src={url} alt={name} draggable={false} className="w-full h-full object-cover" />
          : <span className="w-full h-full flex items-center justify-center font-['Great_Vibes']" style={{ fontSize: 'clamp(54px, 16vw, 84px)', color: BURGUNDY }}>{(name || '?').trim().charAt(0).toUpperCase()}</span>}
      </div>
      <img src={`${P}frame.webp`} alt="" draggable={false} className="absolute inset-0 w-full h-full pointer-events-none" />
    </div>
  );
}

function parseWhen(s: string) {
  const t = Date.parse((s || '').trim().replace(' ', 'T'));
  return Number.isNaN(t) ? null : t;
}

function Countdown({ iso }: { iso: string }) {
  const at = parseWhen(iso);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { if (at === null) return; const id = window.setInterval(() => setNow(Date.now()), 1000); return () => window.clearInterval(id); }, [at]);
  if (at === null) return null;
  const left = Math.max(0, at - now);
  if (left === 0) return <p className="font-['Great_Vibes']" style={{ fontSize: 34, color: BURGUNDY, marginTop: 14 }}>Today is the day</p>;
  const parts: [number, string][] = [[Math.floor(left / 864e5), 'days'], [Math.floor(left / 36e5) % 24, 'hours'], [Math.floor(left / 6e4) % 60, 'minutes'], [Math.floor(left / 1e3) % 60, 'seconds']];
  return (
    <div className="flex justify-center gap-2" style={{ marginTop: 18 }} role="timer" aria-label="Time until the wedding">
      {parts.map(([n, label]) => (
        <div key={label} style={{ width: 'min(21%, 90px)', padding: '10px 0 8px', borderRadius: 6, border: `1px solid ${GOLD}`, background: 'rgba(255,250,235,.55)' }}>
          <div className="font-['Playfair_Display']" style={{ fontSize: 28, color: BURGUNDY, lineHeight: 1 }}>{String(n).padStart(2, '0')}</div>
          <div className="font-['Cormorant_Garamond'] italic" style={{ fontSize: 16, marginTop: 4 }}>{label}</div>
        </div>
      ))}
    </div>
  );
}

function Reply({ c, guest }: { c: Content; guest: string }) {
  const raw = (c.rsvpPhone || '').replace(/\D/g, '');
  const phone = /^0\d{9}$/.test(raw) ? `254${raw.slice(1)}` : raw;
  const link = (yes: boolean) => {
    const me = guest ? `This is ${guest}. ` : '';
    const text = yes ? `${me}Thank you for the invitation. I will be there!` : `${me}Thank you for the invitation. Sadly I cannot make it.`;
    return `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;
  };
  const btn = (yes: boolean) => ({ padding: '12px 22px', fontSize: 20, borderRadius: 999, color: yes ? '#FFF6DD' : BURGUNDY, background: yes ? `linear-gradient(180deg,#9a2e40,${BURGUNDY})` : 'rgba(255,250,235,.6)', border: yes ? 'none' : `1px solid ${BURGUNDY}`, boxShadow: yes ? '0 6px 14px rgba(90,20,30,.35)' : 'none' });
  return (
    <motion.div initial={{ opacity: 0, y: 18 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-6%' }} transition={{ duration: 0.8 }}>
      <p className="font-['Great_Vibes']" style={{ fontSize: 40, color: BURGUNDY, lineHeight: 1.1 }}>Will you join us?</p>
      {c.rsvpBy && <p className="font-['Cormorant_Garamond'] italic" style={{ fontSize: 21, marginTop: 4 }}>{c.rsvpBy}</p>}
      {phone && (
        <div className="flex flex-wrap justify-center gap-3" style={{ marginTop: 16 }}>
          <a href={link(true)} target="_blank" rel="noopener noreferrer" className="font-['Cormorant_Garamond'] font-semibold" style={btn(true)}>I will be there</a>
          <a href={link(false)} target="_blank" rel="noopener noreferrer" className="font-['Cormorant_Garamond'] font-semibold" style={btn(false)}>I cannot make it</a>
        </div>
      )}
    </motion.div>
  );
}

function MapPopup({ c, y, height, onClose }: { c: Content; y: number; height: number; onClose: () => void }) {
  const q = encodeURIComponent([c.venue, c.address].filter(Boolean).join(', '));
  const open = isSafeUrl(c.mapLink) && /^https?:\/\//i.test(c.mapLink) ? c.mapLink : `https://www.google.com/maps/search/?api=1&query=${q}`;
  useEffect(() => { const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose(); window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [onClose]);
  return (
    <>
      {/* tap anywhere outside the popup to close it */}
      <div className="absolute left-0 right-0 top-0" style={{ height: Math.max(height, 1), zIndex: 49 }} onClick={onClose} aria-hidden />
      <motion.div className="absolute overflow-hidden" style={{ zIndex: 50, left: '50%', width: 'min(92%, 540px)', x: '-50%', top: y - 12, marginTop: 0, translateY: '-100%', borderRadius: 14, background: '#F6EEDC', boxShadow: '0 24px 60px rgba(0,0,0,.6)' }}
        initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.96 }} transition={{ duration: 0.25 }}>
        <div className="flex items-center justify-between px-4 py-2">
          <p className="font-['Playfair_Display']" style={{ fontSize: 18, color: BURGUNDY }}>{c.venue}</p>
          <button type="button" onClick={onClose} aria-label="Close the map" className="text-2xl leading-none px-2" style={{ color: BURGUNDY }}>×</button>
        </div>
        <iframe title={`Map of ${c.venue}`} src={`https://www.google.com/maps?q=${q}&output=embed`} loading="lazy" referrerPolicy="no-referrer-when-downgrade" style={{ width: '100%', height: 'min(40vh, 300px)', border: 0, display: 'block' }} />
        <div className="p-3 text-center">
          <a href={open} target="_blank" rel="noopener noreferrer" className="inline-block font-['Cormorant_Garamond'] font-semibold" style={{ padding: '9px 26px', fontSize: 20, borderRadius: 999, color: '#FFF6DD', background: `linear-gradient(180deg,#9a2e40,${BURGUNDY})` }}>Open in Maps</a>
        </div>
      </motion.div>
    </>
  );
}
