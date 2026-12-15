import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { animate, motion, motionValue, useMotionValue, useTransform, type MotionValue } from 'framer-motion';
import { AudioDock, useCardAudio } from '@/templates/shared/audio';
import { RichText } from '@/templates/shared/RichText';

/** Same names as the "key" of every field in card.json. */
interface Content {
  recipient: string; sealHint: string;
  opening: string; paragraphs: string[]; closing: string; signature: string; ps: string;
}

// Pictures live in public/pack/paper-theatre/. The envelope is drawn in a 1200 unit wide box.
const P = '/pack/paper-theatre/';
const ENV_W = 1200, ENV_H = 834, SEAM = 354, HINGE = 5;
const STAGE = 1000;            // the stage is a 1000 x 1000 box; its floor sits 30 units below the pocket's top edge
const INK = '#4A3426';
const RED = '#B4372E';
const sleep = (ms: number) => new Promise<void>((r) => window.setTimeout(r, ms));
const face = { backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden' } as const;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

// Back to front. k = how far the layer slides sideways while the stage sways; z = depth.
const LAYERS: { file: string; k: number; z: number; extra?: 'swing' | 'twinkle' | 'drift' }[] = [
  { file: 'sky', k: 0, z: -90 },
  { file: 'moon', k: 3, z: -80, extra: 'swing' },
  { file: 'stars', k: 4, z: -76, extra: 'twinkle' },
  { file: 'clouds', k: 8, z: -60, extra: 'drift' },
  { file: 'hills_far', k: 9, z: -44 },
  { file: 'hills_mid', k: 13, z: -28 },
  { file: 'hills_front', k: 18, z: -14 },
  { file: 'ground', k: 24, z: -5 },
  { file: 'frame', k: 0, z: 0 },
];

function Layer({ file, lift, pan, k, z, extra, live }: { file: string; lift: MotionValue<number>; pan: MotionValue<number>; k: number; z: number; extra?: 'swing' | 'twinkle' | 'drift'; live: boolean }) {
  const rot = useTransform(lift, (v) => (1 - v) * 88);
  const op = useTransform(lift, [0, 0.03], [0, 1]);
  const px = useTransform(pan, (v) => v * k);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let anim: any, tr: any, origin: string | undefined;
  if (live && extra === 'swing') { anim = { rotate: [-2.6, 2.6] }; tr = { duration: 3.4, repeat: Infinity, repeatType: 'mirror', ease: 'easeInOut' }; origin = '69% 0%'; }
  if (live && extra === 'twinkle') { anim = { opacity: [1, 0.5, 1] }; tr = { duration: 2.8, repeat: Infinity, ease: 'easeInOut' }; }
  if (live && extra === 'drift') { anim = { x: [-26, 26] }; tr = { duration: 16, repeat: Infinity, repeatType: 'mirror', ease: 'easeInOut' }; }
  return (
    <motion.div aria-hidden className="absolute inset-0 pointer-events-none" style={{ transformOrigin: '50% 100%', rotateX: rot, opacity: op, x: px, z } as never}>
      <motion.img src={`${P}${file}.webp`} alt="" draggable={false} animate={anim} transition={tr}
        style={{ width: '100%', height: '100%', display: 'block', transformOrigin: origin } as never} />
    </motion.div>
  );
}

export default function PaperTheatre({ content }: { content: Content }) {
  const audio = useCardAudio();
  const root = useRef<HTMLDivElement>(null);
  const alive = useRef(true);
  const [size, setSize] = useState({ w: 390, h: 780 });
  const [phase, setPhase] = useState<'closed' | 'opening' | 'read'>('closed');
  const [flapOpen, setFlapOpen] = useState(false);
  const [stageOn, setStageOn] = useState(false);
  const [live, setLive] = useState(false);

  const p = useMotionValue(0);                 // twine pulled, 0 to 1
  const fl = useMotionValue(0);                // flap angle
  const bs = useMotionValue(1);                // envelope scale
  const by = useMotionValue(0);                // envelope vertical shift
  const ex = useMotionValue(0);                // envelope leaving the screen
  const rd = useMotionValue(0);                // 0 = stage rising out of the envelope, 1 = stage in its reading place
  const pan = useMotionValue(0);
  const lifts = useRef(LAYERS.map(() => motionValue(0))).current;

  useLayoutEffect(() => {
    const el = root.current; if (!el) return;
    const read = () => setSize({ w: el.clientWidth || window.innerWidth, h: el.clientHeight || window.innerHeight });
    read();
    const ro = new ResizeObserver(read); ro.observe(el);
    return () => ro.disconnect();
  }, []);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);

  const g = useMemo(() => {
    const { w, h } = size;
    const portrait = w / h < 1.1;
    const kc = Math.min((w * 0.9) / ENV_W, (h * 0.58) / ENV_H);
    const ko = Math.min((w * 0.9) / ENV_W, (h * 0.9) / 1450);
    let Ss: number, cxR: number, cyR: number, note: { x: number; y: number; w: number; h: number };
    if (portrait) {
      Ss = Math.min(w * 0.96, h * 0.46); cxR = w / 2; cyR = 4 + Ss / 2;
      const ny = 4 + Ss * 0.9;
      note = { x: w * 0.04, y: ny, w: w * 0.92, h: h - ny - 8 };
    } else {
      Ss = Math.min(h * 0.9, w * 0.5);
      const Nw = Math.min(w * 0.4, 560), total = Ss + 28 + Nw, left = (w - total) / 2;
      cxR = left + Ss / 2; cyR = h / 2;
      note = { x: left + Ss + 28, y: h * 0.07, w: Nw, h: h * 0.86 };
    }
    return { w, h, cx: w / 2, kc, ko, shift: 308 * ko, tsR: Ss / STAGE, cxR, cyR, note, fs: clamp(note.w / (portrait ? 19 : 22), 17, 23) };
  }, [size]);
  const geo = useRef(g); geo.current = g;

  useEffect(() => {
    if (phase === 'closed') { bs.set(g.kc); by.set(0); ex.set(0); rd.set(0); }
    if (phase === 'read') { bs.set(g.ko); by.set(g.shift); ex.set(g.h); rd.set(1); }
  }, [g, phase, bs, by, ex, rd]);

  const envY = useTransform([by, ex] as MotionValue<number>[], ([a, b]: number[]) => a + b);
  const stS = useTransform([bs, rd] as MotionValue<number>[], ([s, r]: number[]) => lerp(s, geo.current.tsR, r));
  const stX = useTransform(rd, (r) => (geo.current.cxR - geo.current.cx) * r);
  const stY = useTransform([bs, by, rd] as MotionValue<number>[], ([s, y, r]: number[]) => {
    const q = geo.current, rise = q.h / 2 + y - 533 * s;
    return lerp(rise, q.cyR, r) - STAGE / 2;
  });

  // The twine slides out through the button as it is pulled.
  const twX = useTransform(p, (v) => v * 46);
  const twY = useTransform(p, (v) => v * 92);
  const twClip = useTransform(p, (v) => `inset(${(v * 62).toFixed(1)}% 0% 0% 0%)`);
  const twOp = useTransform(p, [0.6, 1], [1, 0]);
  const hintOp = useTransform(p, [0, 0.06], [1, 0]);

  const run = async () => {
    if (phase !== 'closed') return;
    setPhase('opening'); audio.start();
    await animate(p, 1, { duration: Math.max(0.3, (1 - p.get()) * 0.95), ease: 'easeOut' }); if (!alive.current) return;
    await sleep(120);
    let swapped = false;
    const flap = animate(fl, -180, { duration: 1.05, ease: [0.5, 0.05, 0.3, 1], onUpdate: (v) => { if (!swapped && v < -92) { swapped = true; setFlapOpen(true); } } });
    await sleep(520); if (!alive.current) return;
    setStageOn(true);
    const q = geo.current;
    animate(bs, q.ko, { duration: 1.1, ease: 'easeInOut' });
    animate(by, q.shift, { duration: 1.1, ease: 'easeInOut' });
    lifts.forEach((m, i) => { animate(m, 1, { type: 'spring', stiffness: 70, damping: 10, mass: 0.9, delay: 0.15 + i * 0.13 }); });
    await flap; if (!alive.current) return;
    await sleep(1900); if (!alive.current) return;
    setLive(true);
    animate(pan, [-1, 1], { duration: 10, repeat: Infinity, repeatType: 'mirror', ease: 'easeInOut' });
    await sleep(900); if (!alive.current) return;
    animate(ex, geo.current.h, { duration: 1.0, ease: [0.5, 0, 0.25, 1] });
    await animate(rd, 1, { duration: 1.1, ease: [0.4, 0, 0.2, 1] }); if (!alive.current) return;
    setPhase('read');
  };
  const drag = useRef<{ x0: number; y0: number; moved: number } | null>(null);

  const { cx, h, note, fs } = g;
  const envLeft = cx - ENV_W / 2, envTop = h / 2 - ENV_H / 2;
  const envBox: React.CSSProperties = { left: envLeft, top: envTop, width: ENV_W, height: ENV_H };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const envMv: any = { y: envY, scale: bs, transformOrigin: '50% 50%' };
  const paragraphs = (content.paragraphs || []).filter(Boolean);
  const nm = content.recipient || '';
  const tapeFont = Math.max(34, 66 - Math.max(0, nm.length - 8) * 3);

  return (
    <div ref={root} className="relative w-full h-screen h-[100dvh] overflow-hidden select-none" style={{ background: '#e4d8c3', backgroundImage: `url(${P}desk.webp)`, backgroundSize: 'cover', backgroundPosition: 'center' }}>
      <div className="absolute inset-0 pointer-events-none" style={{ background: 'radial-gradient(ellipse at 50% 45%, rgba(255,246,228,.35), rgba(60,40,20,.28) 100%)' }} />

      {/* The back of the envelope. The flap folds up from its top edge. */}
      <motion.div className="absolute pointer-events-none" style={{ ...envBox, zIndex: 1, ...envMv }}>
        <img src={`${P}body_back.webp`} alt="" draggable={false} style={{ position: 'absolute', left: 0, top: 0, width: ENV_W, height: SEAM, display: 'block', filter: 'drop-shadow(0 20px 18px rgba(60,40,20,.32))' }} />
      </motion.div>

      <motion.div className="absolute pointer-events-none" style={{ ...envBox, zIndex: flapOpen ? 1 : 6, ...envMv }}>
        <div style={{ position: 'absolute', left: 0, top: 0, width: ENV_W, height: 320, perspective: 2600, perspectiveOrigin: '50% 0%' }}>
          <motion.div style={{ position: 'absolute', inset: 0, transformOrigin: `50% ${HINGE}px`, transformStyle: 'preserve-3d', rotateX: fl } as never}>
            <div style={{ position: 'absolute', inset: 0, ...face }}>
              <img src={`${P}flap_front.webp`} alt="" draggable={false} style={{ width: '100%', height: '100%', display: 'block', filter: 'drop-shadow(0 7px 7px rgba(50,30,10,.38))' }} />
              <div style={{ position: 'absolute', left: 64, top: 52, width: 430, height: 143, transform: 'rotate(-3deg)', filter: 'drop-shadow(0 3px 3px rgba(50,30,10,.3))' }}>
                <img src={`${P}tape.webp`} alt="" draggable={false} style={{ width: '100%', height: '100%', display: 'block' }} />
                <span className="font-hand font-bold absolute inset-0 flex items-center justify-center" style={{ fontSize: tapeFont, color: INK, paddingBottom: 6 }}>for {nm}</span>
              </div>
            </div>
            <div style={{ position: 'absolute', left: 0, top: 0, width: ENV_W, height: 283, transform: 'rotateX(180deg)', ...face }}>
              <img src={`${P}flap_back.webp`} alt="" draggable={false} style={{ width: '100%', height: '100%', display: 'block', filter: 'drop-shadow(0 -4px 8px rgba(50,30,10,.25))' }} />
            </div>
          </motion.div>
        </div>
      </motion.div>

      {/* The paper stage: it stands up out of the envelope, layer by layer */}
      <motion.div className="absolute pointer-events-none" aria-hidden
        style={{ left: cx - STAGE / 2, top: 0, width: STAGE, height: STAGE, zIndex: 2, x: stX, y: stY, scale: stS, perspective: 1700, perspectiveOrigin: '50% 55%', visibility: stageOn ? 'visible' : 'hidden', transformOrigin: '50% 50%', overflow: 'hidden' } as never}>
        {LAYERS.map((l, i) => <Layer key={l.file} file={l.file} lift={lifts[i]} pan={pan} k={l.k} z={l.z} extra={l.extra} live={live} />)}
      </motion.div>

      {/* The front of the envelope, in front of the stage */}
      <motion.div className="absolute pointer-events-none" style={{ ...envBox, zIndex: 3, ...envMv }}>
        <div style={{ position: 'absolute', left: 8, top: SEAM - 30, width: ENV_W - 16, height: 30, background: 'linear-gradient(to bottom, rgba(40,22,8,0), rgba(40,22,8,.34))' }} />
        <img src={`${P}body_front.webp`} alt="" draggable={false} style={{ position: 'absolute', left: 0, top: SEAM, width: ENV_W, height: ENV_H - SEAM, display: 'block', filter: 'drop-shadow(0 22px 20px rgba(60,40,20,.38))' }} />
      </motion.div>

      {/* The twine, the pull handle and the hint */}
      {phase !== 'read' && (
        <motion.div className="absolute" style={{ ...envBox, zIndex: 7, pointerEvents: 'none', ...envMv }}>
          <motion.div style={{ position: 'absolute', left: 535, top: 244, width: 252, height: 401, x: twX, y: twY, opacity: twOp, clipPath: twClip, filter: 'drop-shadow(0 3px 3px rgba(40,20,5,.35))' } as never}>
            <img src={`${P}twine.webp`} alt="" draggable={false} style={{ width: '100%', height: '100%', display: 'block' }} />
          </motion.div>
          {phase === 'closed' && (
            <>
              <div role="button" tabIndex={0} aria-label="Pull the twine to open the envelope" className="absolute touch-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#C4443B]"
                style={{ left: 500, top: 230, width: 340, height: 480, pointerEvents: 'auto', cursor: 'grab' }}
                onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); drag.current = { x0: e.clientX, y0: e.clientY, moved: 0 }; }}
                onPointerMove={(e) => { const d = drag.current; if (!d) return; const dist = Math.hypot(e.clientX - d.x0, e.clientY - d.y0); d.moved = Math.max(d.moved, dist); p.set(clamp(dist / (ENV_W * bs.get() * 0.16), 0, 1)); }}
                onPointerUp={() => { const d = drag.current; drag.current = null; if (!d) return; if (d.moved < 6 || p.get() > 0.4) void run(); else animate(p, 0, { duration: 0.3 }); }}
                onPointerCancel={() => { drag.current = null; animate(p, 0, { duration: 0.3 }); }}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); void run(); } }} />
              <motion.span aria-hidden className="absolute pointer-events-none flex items-center justify-center rounded-full font-hand font-bold" style={{ left: 744, top: 618, width: 74, height: 74, background: '#FBF4E6', color: RED, fontSize: 46, boxShadow: '0 6px 14px rgba(50,30,10,.4)', opacity: hintOp }}
                animate={{ y: [0, 26, 0] }} transition={{ duration: 1.7, repeat: Infinity, ease: 'easeInOut' }}>↓</motion.span>
            </>
          )}
        </motion.div>
      )}
      {phase === 'closed' && (
        <motion.p className="absolute left-0 right-0 text-center font-hand font-bold pointer-events-none" style={{ top: envTop + (ENV_H * g.kc) + (ENV_H * (1 - g.kc)) / 2 + 22, fontSize: 27, color: INK, opacity: hintOp, zIndex: 8, textShadow: '0 1px 0 rgba(255,246,228,.7)' }}>
          {content.sealHint}
        </motion.p>
      )}

      {/* The note on handmade paper */}
      <motion.div className="absolute" initial={false}
        style={{ left: note.x, top: note.y, width: note.w, height: note.h, zIndex: 9, pointerEvents: phase === 'read' ? 'auto' : 'none' }}
        animate={phase === 'read' ? { y: 0, rotate: -0.8, opacity: 1 } : { y: g.h, rotate: 3, opacity: 0 }}
        transition={{ type: 'spring', stiffness: 90, damping: 16, mass: 0.9 }}>
        <div className="absolute inset-0" style={{ backgroundImage: `url(${P}note.webp)`, backgroundSize: '100% 100%', filter: 'drop-shadow(0 10px 14px rgba(50,30,10,.3))' }} />
        <img aria-hidden src={`${P}tape.webp`} alt="" draggable={false} className="absolute pointer-events-none" style={{ left: '34%', top: '-3.2%', width: '32%', transform: 'rotate(2deg)', filter: 'drop-shadow(0 2px 3px rgba(50,30,10,.3))' }} />
        <div className="absolute" style={{ inset: `9% 9.5% ${g.w / g.h < 1.1 ? '12%' : '7%'} 10%`, overflowY: 'auto', overscrollBehavior: 'contain', scrollbarWidth: 'none', color: INK, WebkitMaskImage: 'linear-gradient(to bottom, transparent 0, #000 12px, #000 calc(100% - 24px), transparent 100%)', maskImage: 'linear-gradient(to bottom, transparent 0, #000 12px, #000 calc(100% - 24px), transparent 100%)' }}>
          <div style={{ padding: '8px 0 26px' }}>
            <Reveal on={phase === 'read'} i={0}><p className="font-hand font-bold leading-tight" style={{ fontSize: fs * 1.7 }}>{content.opening}</p></Reveal>
            {paragraphs.map((t, i) => (
              <Reveal key={i} on={phase === 'read'} i={i + 1}>
                <p className="font-hand" style={{ fontSize: fs * 1.1, lineHeight: 1.32, fontWeight: 500, marginTop: fs * 0.55 }}><RichText text={t} strongClassName="font-bold" /></p>
              </Reveal>
            ))}
            <Reveal on={phase === 'read'} i={paragraphs.length + 1}>
              <p className="font-hand" style={{ fontSize: fs * 1.1, marginTop: fs * 0.9, color: '#6b5240' }}>{content.closing}</p>
              <p className="font-hand font-bold leading-tight" style={{ fontSize: fs * 1.9, color: RED }}>{content.signature}</p>
            </Reveal>
            {content.ps && <Reveal on={phase === 'read'} i={paragraphs.length + 2}><p className="font-hand" style={{ fontSize: fs * 1.05, marginTop: fs * 0.5, color: '#6b5240' }}>{content.ps}</p></Reveal>}
          </div>
        </div>
      </motion.div>

      <AudioDock variant="pastel" />
    </div>
  );
}

function Reveal({ on, i, children }: { on: boolean; i: number; children: React.ReactNode }) {
  return (
    <motion.div initial={false} animate={on ? { opacity: 1, y: 0 } : { opacity: 0, y: 8 }} transition={{ duration: 0.55, delay: on ? 0.5 + i * 0.18 : 0 }}>
      {children}
    </motion.div>
  );
}
