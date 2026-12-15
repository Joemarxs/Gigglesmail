import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { animate, motion, useMotionValue } from 'framer-motion';
import { AudioDock, useCardAudio } from '@/templates/shared/audio';
import { RichText } from '@/templates/shared/RichText';

/** Same names as the "key" of every field in card.json. */
interface Content {
  recipient: string; sender: string; sealHint: string;
  opening: string; paragraphs: string[]; closing: string; signature: string; ps: string;
}

// Pictures live in public/pack/wax-letter/. Sizes below are in the pictures' own units (the envelope is 1100 wide).
const P = '/pack/wax-letter/';
const BODY_H = 778, FRONT_H = 604, BACK_H = 605;
const FRONT_SEAL = { x: 550, y: 494, d: 221 };
const BACK_SEAL = { x: 547, y: 143, d: 266 };
const INK = '#3a2a1f';
const EASE = [0.45, 0.05, 0.2, 1] as const;
const sleep = (ms: number) => new Promise<void>((r) => window.setTimeout(r, ms));
const face = { backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden' } as const;

/** A jagged line that draws itself across the wax. */
function Crack({ d, x, y, show }: { d: number; x: number; y: number; show: boolean }) {
  const path = 'M6 60 L24 46 L35 64 L51 41 L66 59 L80 43 L95 53';
  return (
    <svg viewBox="0 0 100 100" width={d} height={d} aria-hidden style={{ position: 'absolute', left: x - d / 2, top: y - d / 2, pointerEvents: 'none', overflow: 'visible' }}>
      <motion.path d={path} fill="none" stroke="rgba(255,196,176,.6)" strokeWidth="1" strokeLinecap="round" transform="translate(1.1 1.6)" initial={false} animate={{ pathLength: show ? 1 : 0, opacity: show ? 1 : 0 } as any} transition={{ duration: 0.22, ease: 'easeOut' }} />
      <motion.path d={path} fill="none" stroke="#25040a" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" initial={false} animate={{ pathLength: show ? 1 : 0, opacity: show ? 1 : 0 } as any} transition={{ duration: 0.22, ease: 'easeOut' }} />
    </svg>
  );
}

const SHARDS = Array.from({ length: 12 }, (_, i) => {
  const a = (i / 12) * Math.PI * 2 + (i % 3) * 0.3;
  const r = 0.9 + ((i * 37) % 10) / 10;
  return { dx: Math.cos(a) * r, dy: Math.sin(a) * r, s: 0.5 + ((i * 53) % 10) / 14, rot: ((i * 71) % 40) * 9 - 180, clip: i % 2 ? 'polygon(10% 0,100% 30%,70% 100%,0 70%)' : 'polygon(0 20%,80% 0,100% 80%,30% 100%)' };
});

export default function WaxLetter({ content }: { content: Content }) {
  const audio = useCardAudio();
  const root = useRef<HTMLDivElement>(null);
  const alive = useRef(true);
  const [size, setSize] = useState({ w: 390, h: 780 });
  const [phase, setPhase] = useState<'closed' | 'opening' | 'read'>('closed');
  const [cracked, setCracked] = useState(false);
  const [lifted, setLifted] = useState(false);
  const [flapOpen, setFlapOpen] = useState(false);
  const [unfolded, setUnfolded] = useState(false);

  // Motion values: envelope slide, flap angle, letter position / size / folds, backdrop dimming.
  const sx = useMotionValue(0), sy = useMotionValue(0);
  const flapRot = useMotionValue(0);
  const letterOp = useMotionValue(0), letterCy = useMotionValue(0), letterS = useMotionValue(1);
  const foldTop = useMotionValue(-180), foldBottom = useMotionValue(180);
  const dim = useMotionValue(0);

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
    const W = Math.min(w * 0.9, h * 0.64, 780);
    const u = W / 1100, Hb = BODY_H * u, flapUp = BACK_H * u;
    const cx = w / 2;
    const top0 = Math.round(h * 0.53 - Hb / 2);
    const top1 = Math.min(Math.max(top0, flapUp + 18), h - Hb - 12);
    const Lw = Math.min(w * 0.94, 560), Lh = Math.min(h * 0.9, Lw * 1.5);
    const s0 = (W * 0.8) / Lw, h0 = (Lh / 3) * s0;
    const aside = w - Lw >= W * 1.25;                       // wide screens: the envelope rests beside the letter
    const finalSx = aside ? -(Lw / 2 + W / 2 + 28) : 0;
    const finalSy = aside ? top1 - top0 : Math.max(top1 - top0 + Hb * 0.3, h / 2 + Lh / 2 - 40 - top0);
    return {
      W, u, Hb, cx, top0, top1, Lw, Lh, s0, h0, finalSx, finalSy,
      shiftOpen: top1 - top0, seatedCy: top1 + 0.2 * Hb + h0 / 2, outCy: top1 + 0.05 * h0, ph: Lh / 3,
      fs: Math.max(15.5, Math.min(18.5, Lw / 24)),
    };
  }, [size]);
  const geo = useRef(g); geo.current = g;

  // Keep the letter and the envelope in the right place when the window changes.
  useEffect(() => {
    if (phase === 'closed') { letterCy.set(g.seatedCy); letterS.set(g.s0); }
    if (phase === 'read') { sx.set(g.finalSx); sy.set(g.finalSy); letterCy.set(size.h / 2); letterS.set(1); }
  }, [g, phase, size.h, sx, sy, letterCy, letterS]);

  const open = async () => {
    if (phase !== 'closed') return;
    setPhase('opening'); setCracked(true); audio.start();
    const { shiftOpen } = geo.current;
    animate(sy, shiftOpen, { duration: 0.8, ease: EASE });
    await sleep(340); if (!alive.current) return;
    animate(flapRot, 180, { duration: 1.05, ease: EASE });
    await sleep(520); if (!alive.current) return;
    setFlapOpen(true);
    animate(letterOp, 1, { duration: 0.25 });
    await sleep(640); if (!alive.current) return;
    await animate(letterCy, geo.current.outCy, { duration: 0.85, ease: [0.3, 0.7, 0.2, 1] }); if (!alive.current) return;
    setLifted(true);
    const q = geo.current, hh = root.current?.clientHeight || size.h;
    animate(dim, 0.38, { duration: 0.9 });
    animate(sx, q.finalSx, { duration: 0.95, ease: EASE });
    animate(sy, q.finalSy, { duration: 0.95, ease: EASE });
    animate(letterS, 1, { duration: 0.9, ease: EASE });
    await animate(letterCy, hh / 2, { duration: 0.9, ease: EASE }); if (!alive.current) return;
    animate(foldBottom, 0, { duration: 0.9, delay: 0.22, ease: 'easeInOut' });
    await animate(foldTop, 0, { duration: 0.95, ease: 'easeInOut' }); if (!alive.current) return;
    await sleep(250); if (!alive.current) return;
    setUnfolded(true); setPhase('read');
  };

  const { W, u, Hb, cx, top0, Lw, Lh, ph, fs } = g;
  const portrait = size.w < size.h;
  const envLeft = cx - W / 2;
  const paragraphs = (content.paragraphs || []).filter(Boolean);
  const slice = (pos: string): React.CSSProperties => ({ backgroundImage: `url(${P}paper.webp)`, backgroundSize: '100% 300%', backgroundPosition: `0 ${pos}`, backgroundRepeat: 'no-repeat' });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const envStyle = (z: number): any => ({ left: envLeft, top: top0, width: W, zIndex: z });

  return (
    <div ref={root} className="relative w-full h-screen h-[100dvh] overflow-hidden select-none" style={{ background: '#1a0f0a' }}>
      <img src={`${P}${portrait ? 'desk_portrait' : 'desk'}.webp`} alt="" draggable={false} className="absolute inset-0 w-full h-full object-cover pointer-events-none" style={{ objectPosition: portrait ? '50% 50%' : '50% 72%' }} />
      <motion.div className="absolute inset-0 bg-black pointer-events-none" style={{ opacity: dim, zIndex: 0 }} />
      <div className="absolute inset-0 pointer-events-none" style={{ background: 'radial-gradient(ellipse at 50% 55%, rgba(0,0,0,0) 40%, rgba(10,5,2,.55) 100%)' }} />

      {/* Words above and below the closed envelope */}
      <motion.p className="absolute left-0 right-0 text-center font-['Great_Vibes'] pointer-events-none" style={{ top: Math.max(14, top0 - 66), fontSize: Math.max(30, Math.min(46, W / 11)), color: '#F6E7C8', textShadow: '0 2px 12px rgba(0,0,0,.7)', zIndex: 5 }}
        initial={false} animate={{ opacity: phase === 'closed' ? 1 : 0, y: phase === 'closed' ? 0 : -10 }} transition={{ duration: 0.5 }}>
        a letter for {content.recipient}
      </motion.p>
      <motion.p className="absolute left-0 right-0 text-center font-['Cormorant_Garamond'] italic pointer-events-none" style={{ top: top0 + Hb + 26, fontSize: 22, color: '#FFF1D6', textShadow: '0 1px 3px rgba(0,0,0,.9), 0 2px 14px rgba(0,0,0,.9)', zIndex: 5 }}
        initial={false} animate={{ opacity: phase === 'closed' ? [0.55, 1, 0.55] : 0 }} transition={phase === 'closed' ? { duration: 2.4, repeat: Infinity } : { duration: 0.4 }}>
        {content.sealHint}
      </motion.p>

      {/* The envelope: back and front pocket, the flap that turns over, and the pocket again over the letter */}
      <motion.img src={`${P}body.webp`} alt="" draggable={false} className="absolute pointer-events-none" style={{ ...envStyle(1), x: sx, y: sy, filter: 'drop-shadow(0 22px 26px rgba(0,0,0,.6))' }} />
      <motion.div className="absolute pointer-events-none" style={{ ...envStyle(flapOpen ? 2 : 5), height: FRONT_H * u, x: sx, y: sy, perspective: W * 2.4, perspectiveOrigin: '50% 0%' }}>
        <motion.div style={{ position: 'absolute', inset: 0, transformOrigin: '50% 0%', transformStyle: 'preserve-3d', rotateX: flapRot }}>
          <div style={{ position: 'absolute', left: 0, top: 0, width: '100%', height: FRONT_H * u, ...face }}>
            <img src={`${P}flap_front.webp`} alt="" draggable={false} style={{ width: '100%', display: 'block', filter: 'drop-shadow(0 5px 7px rgba(0,0,0,.28))' }} />
            <Crack d={FRONT_SEAL.d * u} x={FRONT_SEAL.x * u} y={FRONT_SEAL.y * u} show={cracked} />
          </div>
          <div style={{ position: 'absolute', left: 0, top: 0, width: '100%', height: BACK_H * u, transform: 'rotateX(180deg)', ...face }}>
            <img src={`${P}flap_back.webp`} alt="" draggable={false} style={{ width: '100%', display: 'block', filter: 'drop-shadow(0 -4px 8px rgba(0,0,0,.3))' }} />
            <Crack d={BACK_SEAL.d * u} x={BACK_SEAL.x * u} y={BACK_SEAL.y * u} show={cracked} />
          </div>
        </motion.div>
      </motion.div>
      <motion.img src={`${P}pocket.webp`} alt="" draggable={false} className="absolute pointer-events-none" style={{ ...envStyle(4), x: sx, y: sy }} />

      {/* Wax chips when the seal breaks */}
      {cracked && SHARDS.map((s, i) => (
        <motion.span key={i} aria-hidden className="absolute pointer-events-none" style={{ left: cx - 7 * s.s * u * 3, top: top0 + FRONT_SEAL.y * u - 7 * s.s * u * 3, width: 14 * s.s * u * 3.2, height: 14 * s.s * u * 3.2, background: 'linear-gradient(135deg,#b3283a,#5e0b18)', clipPath: s.clip, zIndex: 8, boxShadow: '0 0 4px rgba(0,0,0,.4)' }}
          initial={{ x: 0, y: 0, opacity: 0, rotate: 0, scale: 0.6 }}
          animate={{ x: s.dx * 120 * Math.max(0.55, u * 2), y: [0, s.dy * 70 - 40, s.dy * 70 + 170], opacity: [0, 1, 1, 0], rotate: s.rot, scale: 1 }}
          transition={{ duration: 1.05, ease: 'easeOut', delay: 0.06 }} />
      ))}

      {/* The folded letter. It starts inside the pocket and ends up unfolded in front of everything. */}
      <motion.div className="absolute" style={{ left: cx - Lw / 2, top: -Lh / 2, width: Lw, height: Lh, y: letterCy, scale: letterS, opacity: letterOp, zIndex: lifted ? 6 : 3, transformOrigin: '50% 50%', pointerEvents: phase === 'read' ? 'auto' : 'none' }}>
        <div style={{ width: Lw, height: Lh, position: 'relative', filter: 'drop-shadow(0 18px 24px rgba(0,0,0,.55))' }}>
          <div style={{ position: 'absolute', inset: 0, perspective: Lw * 3 }}>
            <div style={{ position: 'absolute', left: 0, right: 0, top: ph, height: ph + 1, ...slice('50%') }} />
            <motion.div style={{ position: 'absolute', left: 0, top: 0, width: '100%', height: ph + 1, transformOrigin: '50% 100%', transformStyle: 'preserve-3d', rotateX: foldTop }}>
              <div style={{ position: 'absolute', inset: 0, ...face, ...slice('0%') }} />
              <div style={{ position: 'absolute', inset: 0, transform: 'rotateX(180deg)', ...face, ...slice('100%'), filter: 'brightness(.93)' }}>
                <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(to top, rgba(70,45,20,.28), rgba(70,45,20,0) 40%)' }} />
              </div>
            </motion.div>
            <motion.div style={{ position: 'absolute', left: 0, top: 2 * ph, width: '100%', height: ph, transformOrigin: '50% 0%', transformStyle: 'preserve-3d', rotateX: foldBottom, z: 2 }}>
              <div style={{ position: 'absolute', inset: 0, ...face, ...slice('100%') }} />
              <div style={{ position: 'absolute', inset: 0, transform: 'rotateX(180deg)', ...face, ...slice('0%'), filter: 'brightness(.96)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(to bottom, rgba(70,45,20,.22), rgba(70,45,20,0) 40%)' }} />
                <span className="font-['Great_Vibes']" style={{ position: 'relative', fontSize: Math.max(34, Lw / 9), color: '#5a2a1c', transform: 'rotate(-2deg)', textAlign: 'center', lineHeight: 1.1, padding: '0 8%' }}>for {content.recipient}</span>
              </div>
            </motion.div>
          </div>

          {/* The words */}
          <div className="absolute" style={{ inset: `${Lh * 0.1}px ${Lw * 0.11}px ${Lh * 0.09}px`, overflowY: 'auto', overscrollBehavior: 'contain', scrollbarWidth: 'none', opacity: unfolded ? 1 : 0, transition: 'opacity .4s', WebkitMaskImage: 'linear-gradient(to bottom, transparent 0, #000 14px, #000 calc(100% - 22px), transparent 100%)', maskImage: 'linear-gradient(to bottom, transparent 0, #000 14px, #000 calc(100% - 22px), transparent 100%)', color: INK }}>
            <div style={{ padding: '10px 0 22px' }}>
              <Reveal on={unfolded} i={0}><p className="font-['Great_Vibes'] leading-tight" style={{ fontSize: fs * 2.25, color: '#6b1a24' }}>{content.opening}</p></Reveal>
              {paragraphs.map((p, i) => (
                <Reveal key={i} on={unfolded} i={i + 1}>
                  <p className="font-['Cormorant_Garamond'] font-medium" style={{ fontSize: fs * 1.12, lineHeight: 1.5, marginTop: i === 0 ? fs * 0.7 : fs * 0.75 }}><RichText text={p} strongClassName="font-bold" /></p>
                </Reveal>
              ))}
              <Reveal on={unfolded} i={paragraphs.length + 1}>
                <p className="font-['Cormorant_Garamond'] italic" style={{ fontSize: fs * 1.12, marginTop: fs * 1.1, color: '#6b4a38' }}>{content.closing}</p>
                <p className="font-['Great_Vibes'] leading-tight" style={{ fontSize: fs * 2.3, color: '#6b1a24' }}>{content.signature}</p>
              </Reveal>
              {content.ps && <Reveal on={unfolded} i={paragraphs.length + 2}><p className="font-hand" style={{ fontSize: fs * 1.2, marginTop: fs * 0.6, color: '#5a463a' }}>{content.ps}</p></Reveal>}
              <motion.img src={`${P}seal.webp`} alt="" draggable={false} style={{ display: 'block', marginLeft: 'auto', width: Math.max(58, Lw * 0.15), marginTop: fs * 0.4, filter: 'drop-shadow(0 4px 5px rgba(60,20,10,.4))' }}
                initial={false} animate={unfolded ? { scale: 1, opacity: 1, rotate: -9 } : { scale: 1.9, opacity: 0, rotate: -22 }} transition={{ type: 'spring', stiffness: 220, damping: 15, delay: unfolded ? 0.5 + 0.18 * (paragraphs.length + 2) : 0 }} />
            </div>
          </div>
        </div>
      </motion.div>

      {/* Tap target over the wax seal (the whole envelope also answers to a tap) */}
      {phase === 'closed' && (
        <>
          <button type="button" aria-label="Open the envelope" onClick={open} className="absolute focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#FFD25E]" style={{ left: envLeft, top: top0, width: W, height: Hb, zIndex: 7, background: 'transparent', cursor: 'pointer' }} />
          <motion.span aria-hidden className="absolute rounded-full pointer-events-none" style={{ left: cx - FRONT_SEAL.d * u * 0.6, top: top0 + FRONT_SEAL.y * u - FRONT_SEAL.d * u * 0.6, width: FRONT_SEAL.d * u * 1.2, height: FRONT_SEAL.d * u * 1.2, zIndex: 6 }}
            animate={{ boxShadow: ['0 0 0 0 rgba(255,214,150,.55)', '0 0 0 22px rgba(255,214,150,0)'] }} transition={{ duration: 1.8, repeat: Infinity, ease: 'easeOut' }} />
        </>
      )}

      <AudioDock variant="velvet" />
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
