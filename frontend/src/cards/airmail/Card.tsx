import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { animate, motion, useMotionValue, useTransform, type MotionValue } from 'framer-motion';
import { AudioDock, useCardAudio } from '@/templates/shared/audio';
import { RichText } from '@/templates/shared/RichText';

/** Same names as the "key" of every field in card.json. */
interface Content {
  recipient: string; sender: string; sealHint: string; stamp: string;
  opening: string; paragraphs: string[]; closing: string; signature: string; ps: string;
}

// Pictures live in public/pack/airmail/. The envelope picture is 1200 x 695 and its tear strip is the top 56 rows.
const P = '/pack/airmail/';
const ENV_H = 695, STRIP = 56.4;
const PLANE_R = 431 / 700;
const INK = '#1d2f57';
const RED = '#b5352f';
const EASE = [0.45, 0.05, 0.2, 1] as const;
const sleep = (ms: number) => new Promise<void>((r) => window.setTimeout(r, ms));
const face = { backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden' } as const;
const STAMPS: Record<string, { img: string; pm: string; ratio: number }> = {
  bird: { img: 'stamp_bird', pm: 'pm_date', ratio: 319 / 360 },
  flower: { img: 'stamp_flower', pm: 'pm_maritime', ratio: 429 / 360 },
  lighthouse: { img: 'stamp_lighthouse', pm: 'pm_date', ratio: 430 / 360 },
  heart: { img: 'stamp_heart', pm: 'pm_maritime', ratio: 393 / 360 },
};

/** A picture with its drop shadow applied after it is clipped, so the cut edge still casts a shadow. */
function Clipped({ box, src, clip, shadow, z, mv }: { box: React.CSSProperties; src: string; clip: string | MotionValue<string>; shadow: string; z: number; mv: Record<string, MotionValue<number>> }) {
  return (
    <motion.div className="absolute pointer-events-none" style={{ ...(box as object), zIndex: z, filter: shadow, ...mv } as never}>
      <motion.img src={src} alt="" draggable={false} style={{ width: '100%', height: '100%', display: 'block', clipPath: clip } as never} />
    </motion.div>
  );
}

export default function AirmailLetter({ content }: { content: Content }) {
  const audio = useCardAudio();
  const root = useRef<HTMLDivElement>(null);
  const alive = useRef(true);
  const [size, setSize] = useState({ w: 390, h: 780 });
  const [phase, setPhase] = useState<'closed' | 'opening' | 'read'>('closed');
  const [lifted, setLifted] = useState(false);
  const [unfolded, setUnfolded] = useState(false);

  const p = useMotionValue(0);                 // how far the strip has been torn, 0 to 1
  const away = useMotionValue(0);              // the torn strip flying off
  const sx = useMotionValue(0), sy = useMotionValue(0), es = useMotionValue(1);
  const letterCy = useMotionValue(0), letterS = useMotionValue(1);
  const foldTop = useMotionValue(-180), foldBottom = useMotionValue(180);
  const dim = useMotionValue(0);
  const pt = useMotionValue(0), planeOp = useMotionValue(0);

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
    const W = Math.min(w * 0.92, 820, h * 1.25);
    const u = W / 1200, Hh = ENV_H * u, strip = STRIP * u;
    const cx = w / 2;
    const top0 = Math.round(h * 0.5 - Hh / 2);
    const dashY = top0 + strip;
    const Lw = Math.min(w * 0.94, 560), Lh = Math.min(h * 0.9, Lw * 1.45);
    const s0 = (W * 0.82) / Lw, h0 = (Lh / 3) * s0;
    const escale = Math.min(0.62, (cx - Lw / 2 - 40) / W);
    const aside = escale >= 0.42;
    const finalScale = aside ? escale : 0.9;
    const finalSx = aside ? 24 + (finalScale * W) / 2 - cx : 0;
    const finalSy = aside ? h * 0.52 - (top0 + Hh / 2) : (h / 2 + Lh / 2 - 36 + (finalScale * Hh) / 2) - (top0 + Hh / 2);
    return {
      w, h, W, u, Hh, strip, cx, top0, dashY, Lw, Lh, ph: Lh / 3, s0, h0, finalScale, finalSx, finalSy,
      seatedCy: dashY + 16 * u + h0 / 2, outCy: dashY - 0.05 * h0,
      fs: Math.max(19, Math.min(24, Lw / 22)),
    };
  }, [size]);
  const geo = useRef(g); geo.current = g;

  useEffect(() => {
    if (phase === 'closed') { letterCy.set(g.seatedCy); letterS.set(g.s0); }
    if (phase === 'read') { sx.set(g.finalSx); sy.set(g.finalSy); es.set(g.finalScale); letterCy.set(g.h / 2); letterS.set(1); }
  }, [g, phase, sx, sy, es, letterCy, letterS]);

  // The strip: left piece lifts and curls away, the rest stays until the tear reaches the end.
  const botInset = (ENV_H - STRIP) * g.u;
  const remainClip = useTransform(p, (v) => `inset(0px 0px ${botInset}px ${(v * 100).toFixed(2)}%)`);
  const tornClip = useTransform(p, (v) => `inset(0px ${((1 - v) * 100).toFixed(2)}% ${botInset}px 0px)`);
  const tornOrigin = useTransform(p, (v) => `${(v * 100).toFixed(1)}% 100%`);
  const tornRot = useTransform([p, away] as MotionValue<number>[], ([v, a]: number[]) => v * 9 + a * 70);
  const tornX = useTransform(away, (a) => a * geo.current.W * 0.55);
  const tornY = useTransform([p, away] as MotionValue<number>[], ([v, a]: number[]) => -v * 7 * geo.current.u - a * geo.current.Hh * 1.1);
  const tornOp = useTransform(away, [0, 0.75, 1], [1, 1, 0]);
  const hintOp = useTransform(p, [0, 0.06], [1, 0]);

  // The paper plane flies along a curve from the envelope up into the sky.
  const planeXY = useTransform(pt, (t) => {
    const { cx, W, top0, Hh, w, h } = geo.current;
    const a = { x: cx + W * 0.2, y: top0 + Hh * 0.1 }, c = { x: cx + W * 0.55, y: -h * 0.55 }, b = { x: w * 1.15, y: h * 0.18 };
    const o = 1 - t;
    return { x: o * o * a.x + 2 * o * t * c.x + t * t * b.x, y: o * o * a.y + 2 * o * t * c.y + t * t * b.y, dx: 2 * o * (c.x - a.x) + 2 * t * (b.x - c.x), dy: 2 * o * (c.y - a.y) + 2 * t * (b.y - c.y) };
  });
  const planeX = useTransform(planeXY, (v) => v.x);
  const planeY = useTransform(planeXY, (v) => v.y);
  const planeRot = useTransform(planeXY, (v) => (Math.atan2(v.dy, v.dx) * 180) / Math.PI - 19);
  const planeScale = useTransform(pt, (t) => 0.4 + 1.0 * Math.sin(Math.PI * Math.pow(t, 0.8)));

  const run = async () => {
    if (phase !== 'closed') return;
    setPhase('opening'); audio.start();
    animate(away, 1, { duration: 0.8, ease: 'easeIn' });
    planeOp.set(1); animate(pt, 1, { duration: 4.6, ease: 'easeInOut' }).then(() => planeOp.set(0));
    await sleep(520); if (!alive.current) return;
    await animate(letterCy, geo.current.outCy, { duration: 0.95, ease: [0.3, 0.7, 0.2, 1] }); if (!alive.current) return;
    setLifted(true);
    const q = geo.current, hh = root.current?.clientHeight || q.h;
    animate(dim, 0.2, { duration: 0.9 });
    animate(sx, q.finalSx, { duration: 0.95, ease: EASE });
    animate(sy, q.finalSy, { duration: 0.95, ease: EASE });
    animate(es, q.finalScale, { duration: 0.95, ease: EASE });
    animate(letterS, 1, { duration: 0.9, ease: EASE });
    await animate(letterCy, hh / 2, { duration: 0.9, ease: EASE }); if (!alive.current) return;
    animate(foldBottom, 0, { duration: 0.9, delay: 0.22, ease: 'easeInOut' });
    await animate(foldTop, 0, { duration: 0.95, ease: 'easeInOut' }); if (!alive.current) return;
    await sleep(250); if (!alive.current) return;
    setUnfolded(true); setPhase('read');
  };
  const finishTear = async () => {
    if (phase !== 'closed') return;
    await animate(p, 1, { duration: Math.max(0.25, (1 - p.get()) * 0.9), ease: 'easeOut' }); if (!alive.current) return;
    void run();
  };
  const drag = useRef<{ moved: number; x0: number } | null>(null);
  const setFrom = (e: React.PointerEvent<HTMLDivElement>) => { const r = e.currentTarget.getBoundingClientRect(); p.set(Math.min(1, Math.max(0, (e.clientX - r.left) / r.width))); };

  const { W, u, Hh, strip, cx, top0, Lw, Lh, ph, fs } = g;
  const envLeft = cx - W / 2;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const box: any = { left: envLeft, top: top0, width: W, height: Hh };
  const env = { x: sx, y: sy, scale: es } as Record<string, MotionValue<number>>;
  const paragraphs = (content.paragraphs || []).filter(Boolean);
  const stamp = STAMPS[content.stamp] || STAMPS.bird;
  const slice = (pos: string): React.CSSProperties => ({ backgroundImage: `url(${P}paper.webp)`, backgroundSize: '100% 300%', backgroundPosition: `0 ${pos}`, backgroundRepeat: 'no-repeat' });
  const cloud = (top: string, hgt: string, dur: number, op: number, file: string) => {
    const hpx = (size.h * parseFloat(hgt)) / 100, tw = Math.round((hpx * 2400) / 700);
    return <div aria-hidden className="absolute pointer-events-none" style={{ left: 0, top, height: hgt, width: tw * 2, opacity: op, backgroundImage: `url(${P}${file})`, backgroundRepeat: 'repeat-x', backgroundSize: `${tw}px 100%`, animation: `aml-drift ${dur}s linear infinite`, ['--tw' as never]: `${tw}px` }} />;
  };

  return (
    <div ref={root} className="relative w-full h-screen h-[100dvh] overflow-hidden select-none" style={{ background: 'linear-gradient(180deg,#5f9bd3 0%,#8fbde6 42%,#cfe2ee 72%,#f1e3c9 100%)' }}>
      <style>{`@keyframes aml-drift{from{transform:translateX(0)}to{transform:translateX(calc(var(--tw) * -1))}}
@keyframes aml-fly{0%{transform:translate(-18vw,0) rotate(-24deg) scaleX(-1)}100%{transform:translate(118vw,-7vh) rotate(-24deg) scaleX(-1)}}`}</style>
      <div className="absolute inset-0 pointer-events-none" style={{ background: 'radial-gradient(ellipse at 50% 108%, rgba(255,214,150,.55), rgba(255,214,150,0) 60%)' }} />
      {cloud('4%', '52%', 190, 0.9, 'clouds_far.webp')}
      {cloud('34%', '66%', 110, 0.95, 'clouds_near.webp')}
      <motion.div className="absolute inset-0 pointer-events-none" style={{ opacity: dim, background: '#15305e' }} />

      {phase === 'read' && <img aria-hidden src={`${P}plane.webp`} alt="" draggable={false} className="absolute pointer-events-none" style={{ left: 0, top: '11%', width: 78, opacity: 0.85, animation: 'aml-fly 17s linear 4s infinite', filter: 'drop-shadow(0 6px 8px rgba(20,50,100,.25))' }} />}

      <motion.p className="absolute left-0 right-0 text-center font-hand font-bold pointer-events-none" style={{ top: Math.max(14, top0 - 62), fontSize: Math.max(32, Math.min(48, W / 15)), color: '#fff', textShadow: '0 2px 10px rgba(20,50,100,.55)', opacity: hintOp, zIndex: 5 }}>
        by air, for {content.recipient}
      </motion.p>
      <motion.p className="absolute left-0 right-0 text-center font-hand pointer-events-none" style={{ top: top0 + Hh + 22, fontSize: 25, color: '#fff', textShadow: '0 2px 10px rgba(20,50,100,.6)', opacity: hintOp, zIndex: 5 }}>
        {content.sealHint}
      </motion.p>

      {/* The envelope: blue lining under the strip, the letter inside, the front of the envelope, then the strip itself */}
      <motion.div className="absolute pointer-events-none" style={{ ...box, zIndex: 1, x: sx, y: sy, scale: es }}>
        <div style={{ position: 'absolute', left: 0, top: 0, width: '100%', height: strip, backgroundImage: `url(${P}lining.webp)`, backgroundSize: '100% 100%', boxShadow: 'inset 0 6px 8px rgba(0,0,30,.45)' }} />
      </motion.div>
      <Clipped box={box} src={`${P}env.webp`} clip={`inset(${strip}px 0px 0px 0px)`} shadow="drop-shadow(0 18px 20px rgba(15,40,90,.4))" z={3} mv={env} />
      <Clipped box={box} src={`${P}env.webp`} clip={remainClip} shadow="drop-shadow(0 -2px 3px rgba(15,40,90,.25))" z={4} mv={env} />
      <motion.div className="absolute pointer-events-none" style={{ ...box, zIndex: 5, x: sx, y: sy, scale: es }}>
        <motion.div style={{ position: 'absolute', inset: 0, transformOrigin: tornOrigin, rotate: tornRot, x: tornX, y: tornY, opacity: tornOp, filter: 'drop-shadow(0 4px 5px rgba(15,40,90,.4))' }}>
          <motion.img src={`${P}env.webp`} alt="" draggable={false} style={{ width: '100%', height: '100%', display: 'block', clipPath: tornClip } as never} />
        </motion.div>
      </motion.div>

      {/* The paper plane */}
      <motion.div aria-hidden className="absolute pointer-events-none" style={{ left: 0, top: 0, width: W * 0.3, marginLeft: -W * 0.15, marginTop: -W * 0.15 * PLANE_R, x: planeX, y: planeY, rotate: planeRot, scale: planeScale, opacity: planeOp, zIndex: 8 }}>
        <img src={`${P}plane.webp`} alt="" draggable={false} style={{ width: '100%', display: 'block', transform: 'scaleX(-1)', filter: 'drop-shadow(0 12px 12px rgba(15,40,90,.3))' }} />
      </motion.div>

      {/* The folded letter: starts inside the envelope, ends unfolded in front of everything */}
      <motion.div className="absolute" style={{ left: cx - Lw / 2, top: -Lh / 2, width: Lw, height: Lh, y: letterCy, scale: letterS, zIndex: lifted ? 6 : 2, transformOrigin: '50% 50%', pointerEvents: phase === 'read' ? 'auto' : 'none' }}>
        <div style={{ width: Lw, height: Lh, position: 'relative', filter: 'drop-shadow(0 18px 24px rgba(10,30,70,.5))' }}>
          <div style={{ position: 'absolute', inset: 0, perspective: Lw * 3 }}>
            <div style={{ position: 'absolute', left: 0, right: 0, top: ph, height: ph + 1, ...slice('50%') }} />
            <motion.div style={{ position: 'absolute', left: 0, top: 0, width: '100%', height: ph + 1, transformOrigin: '50% 100%', transformStyle: 'preserve-3d', rotateX: foldTop }}>
              <div style={{ position: 'absolute', inset: 0, ...face, ...slice('0%') }} />
              <div style={{ position: 'absolute', inset: 0, transform: 'rotateX(180deg)', ...face, ...slice('100%'), filter: 'brightness(.94)' }}>
                <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(to top, rgba(20,50,100,.25), rgba(20,50,100,0) 40%)' }} />
              </div>
            </motion.div>
            <motion.div style={{ position: 'absolute', left: 0, top: 2 * ph, width: '100%', height: ph, transformOrigin: '50% 0%', transformStyle: 'preserve-3d', rotateX: foldBottom, z: 2 }}>
              <div style={{ position: 'absolute', inset: 0, ...face, ...slice('100%') }} />
              <div style={{ position: 'absolute', inset: 0, transform: 'rotateX(180deg)', ...face, ...slice('0%'), filter: 'brightness(.97)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 4 }}>
                <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(to bottom, rgba(20,50,100,.2), rgba(20,50,100,0) 40%)' }} />
                <span className="font-hand font-bold" style={{ position: 'relative', fontSize: Math.max(11, Lw / 30), letterSpacing: '.3em', color: RED }}>PAR AVION</span>
                <span className="font-hand font-bold" style={{ position: 'relative', fontSize: Math.max(32, Lw / 10), color: INK, transform: 'rotate(-2deg)', textAlign: 'center', lineHeight: 1.05, padding: '0 8%' }}>for {content.recipient}</span>
              </div>
            </motion.div>
          </div>

          <div className="absolute" style={{ inset: `${Lh * 0.07}px ${Lw * 0.1}px ${Lh * 0.08}px`, overflowY: 'auto', overscrollBehavior: 'contain', scrollbarWidth: 'none', opacity: unfolded ? 1 : 0, transition: 'opacity .4s', WebkitMaskImage: 'linear-gradient(to bottom, transparent 0, #000 12px, #000 calc(100% - 22px), transparent 100%)', maskImage: 'linear-gradient(to bottom, transparent 0, #000 12px, #000 calc(100% - 22px), transparent 100%)', color: INK }}>
            <div style={{ padding: '10px 0 22px' }}>
              <div style={{ float: 'right', position: 'relative', width: Math.max(74, Lw * 0.22), marginLeft: 12, marginBottom: 6 }}>
                <motion.img src={`${P}${stamp.img}.webp`} alt="" draggable={false} style={{ display: 'block', width: '100%', filter: 'drop-shadow(0 3px 4px rgba(10,30,70,.35))' }}
                  initial={false} animate={unfolded ? { scale: 1, opacity: 1, rotate: 3 } : { scale: 1.6, opacity: 0, rotate: -6 }} transition={{ type: 'spring', stiffness: 260, damping: 16, delay: unfolded ? 0.15 : 0 }} />
                <motion.img src={`${P}${stamp.pm}.webp`} alt="" draggable={false} style={{ position: 'absolute', width: '135%', left: '-52%', top: '6%', mixBlendMode: 'multiply' }}
                  initial={false} animate={unfolded ? { opacity: 0.85, scale: 1, rotate: -14 } : { opacity: 0, scale: 1.4, rotate: -24 }} transition={{ duration: 0.35, delay: unfolded ? 0.7 : 0 }} />
              </div>
              <Reveal on={unfolded} i={0}><p className="font-hand font-bold leading-tight" style={{ fontSize: fs * 1.7, color: INK }}>{content.opening}</p></Reveal>
              {paragraphs.map((t, i) => (
                <Reveal key={i} on={unfolded} i={i + 1}>
                  <p className="font-hand" style={{ fontSize: fs * 1.1, lineHeight: 1.32, fontWeight: 500, marginTop: fs * 0.55 }}><RichText text={t} strongClassName="font-bold" /></p>
                </Reveal>
              ))}
              <div style={{ clear: 'both' }} />
              <Reveal on={unfolded} i={paragraphs.length + 1}>
                <p className="font-hand" style={{ fontSize: fs * 1.1, marginTop: fs * 0.9, color: '#3d5380' }}>{content.closing}</p>
                <p className="font-hand font-bold leading-tight" style={{ fontSize: fs * 1.9, color: RED }}>{content.signature}</p>
              </Reveal>
              {content.ps && <Reveal on={unfolded} i={paragraphs.length + 2}><p className="font-hand" style={{ fontSize: fs * 1.05, marginTop: fs * 0.5, color: '#3d5380' }}>{content.ps}</p></Reveal>}
            </div>
          </div>
        </div>
      </motion.div>

      {/* The tear strip: drag along it, or tap it */}
      {phase === 'closed' && (
        <>
          <div role="button" tabIndex={0} aria-label="Tear the strip to open the letter" className="absolute touch-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#FFD25E]" style={{ left: envLeft, top: top0 - 14, width: W, height: strip + 30, zIndex: 9, cursor: 'ew-resize' }}
            onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); drag.current = { moved: 0, x0: e.clientX }; setFrom(e); }}
            onPointerMove={(e) => { const d = drag.current; if (!d) return; d.moved = Math.max(d.moved, Math.abs(e.clientX - d.x0)); setFrom(e); }}
            onPointerUp={() => { const d = drag.current; drag.current = null; if (!d) return; if (d.moved < 6 || p.get() > 0.4) void finishTear(); else animate(p, 0, { duration: 0.3 }); }}
            onPointerCancel={() => { drag.current = null; animate(p, 0, { duration: 0.3 }); }}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); void finishTear(); } }} />
          <motion.span aria-hidden className="absolute pointer-events-none flex items-center justify-center rounded-full font-hand font-bold" style={{ left: envLeft + 10 * u, top: top0 + strip / 2 - 17, width: 34, height: 34, zIndex: 10, background: '#fff', color: RED, fontSize: 22, boxShadow: '0 3px 8px rgba(15,40,90,.4)', opacity: hintOp }}
            animate={{ x: [0, 26, 0] }} transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}>›</motion.span>
        </>
      )}

      <AudioDock variant="pastel" />
    </div>
  );
}

function Reveal({ on, i, children }: { on: boolean; i: number; children: React.ReactNode }) {
  return (
    <motion.div initial={false} animate={on ? { opacity: 1, y: 0 } : { opacity: 0, y: 8 }} transition={{ duration: 0.55, delay: on ? 0.1 + i * 0.18 : 0 }}>
      {children}
    </motion.div>
  );
}
