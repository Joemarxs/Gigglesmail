import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import { animate, motion, useMotionValue, useTransform } from 'framer-motion';
import { Heart } from 'lucide-react';
import { AudioDock, useCardAudio } from '@/templates/shared/audio';
import { RichText } from '@/templates/shared/RichText';

interface Content {
  recipient: string; sender: string; sealHint: string; candleHint: string;
  opening: string; paragraphs: string[]; closing: string; signature: string; ps: string;
}

const P = '/pack/secret-ink/';
const EASE = [0.45, 0.05, 0.2, 1] as const;
const sleep = (ms: number) => new Promise<void>((r) => window.setTimeout(r, ms));

/* envelope picture units */
const ENV = { w: 1283, h: 781, flap: 510, openFlap: 518, seal: 230 };
/* warmth grid over the page */
const COLS = 4, ROWS = 6, NEEDED = 0.6;

export default function SecretInk({ content }: { content: Content }) {
  const audio = useCardAudio();
  const root = useRef<HTMLDivElement>(null);
  const page = useRef<HTMLDivElement>(null);
  const alive = useRef(true);
  const [size, setSize] = useState({ w: 390, h: 780 });
  const [phase, setPhase] = useState<'closed' | 'opening' | 'candle' | 'read'>('closed');
  const [warm, setWarm] = useState<number[]>([]);
  const [candle, setCandle] = useState<{ x: number; y: number } | null>(null);

  const sealGone = useMotionValue(1);
  const flapShut = useMotionValue(1);
  const flapOpen = useMotionValue(0);
  const slide = useMotionValue(0);
  const envFade = useMotionValue(1);

  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const read = () => setSize({ w: el.clientWidth || window.innerWidth, h: el.clientHeight || window.innerHeight });
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; };
  }, []);

  const { w, h } = size;
  const W = Math.min(w * 0.88, h * 0.6, 560);
  const u = W / ENV.w;
  const envLeft = (w - W) / 2;
  const envTop = h * 0.56 - (ENV.h * u) / 2;
  const pageW = Math.min(w * 0.94, 560);
  const pageH = Math.min(h * 0.76, pageW * 1.55);
  const pageLeft = (w - pageW) / 2;
  const pageTop = (h - pageH) * 0.35;
  const candleW = Math.min(96, w * 0.22, h * 0.17);
  /* flame-to-finger distance: the whole holder sits just above the pointer */
  const lift = candleW * 1.03 + 4;
  const flameW = candleW * 0.23, flameH = flameW * 2.37;
  /* wide screens: the candle waits beside the letter, otherwise at the bottom */
  const beside = pageLeft > 240;
  const rest = candle ?? (beside ? { x: pageLeft + pageW + 20 + candleW * 0.56, y: h * 0.62 } : { x: w / 2, y: h - 28 });

  const letterY = useTransform(slide, (v) => v * -420 * u);
  const sealScale = useTransform(sealGone, (v) => 1.35 - v * 0.35);

  const open = async () => {
    if (phase !== 'closed') return;
    setPhase('opening');
    audio.start();
    await animate(sealGone, 0, { duration: 0.6, ease: EASE });
    if (!alive.current) return;
    await animate(flapShut, 0, { duration: 0.35, ease: 'easeIn' });
    if (!alive.current) return;
    await animate(flapOpen, 1, { duration: 0.45, ease: 'easeOut' });
    if (!alive.current) return;
    await animate(slide, 1, { duration: 1.1, ease: EASE });
    if (!alive.current) return;
    await sleep(200);
    if (!alive.current) return;
    animate(envFade, 0, { duration: 0.6 });
    setPhase('candle');
  };

  /** Warm every grid cell near the flame. */
  const heat = (cx: number, cy: number) => {
    const box = page.current?.getBoundingClientRect();
    const base = root.current?.getBoundingClientRect();
    if (!box || !base) return;
    const x = cx - (box.left - base.left), y = cy - (box.top - base.top);
    const cw = box.width / COLS, ch = box.height / ROWS;
    const reach = Math.max(cw, ch) * 0.8;
    setWarm((old) => {
      const next = new Set(old);
      for (let i = 0; i < COLS * ROWS; i++) {
        if (Math.hypot(((i % COLS) + 0.5) * cw - x, (Math.floor(i / COLS) + 0.5) * ch - y) < reach) next.add(i);
      }
      return next.size === old.length ? old : [...next];
    });
  };

  useEffect(() => {
    if (phase === 'candle' && warm.length >= COLS * ROWS * NEEDED) setPhase('read');
  }, [warm, phase]);

  const move = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - r.left, y = Math.min(e.clientY - r.top, r.height - 28);
    setCandle({ x, y });
    heat(x, y - lift);
  };

  const reading = phase === 'read';
  const mask = reading ? 'none'
    : warm.length === 0 ? 'linear-gradient(transparent, transparent)'
    : warm.map((i) => `radial-gradient(ellipse ${100 / COLS}% ${100 / ROWS}% at ${((i % COLS) + 0.5) * (100 / COLS)}% ${(Math.floor(i / COLS) + 0.5) * (100 / ROWS)}%, #000 55%, transparent 100%)`).join(',');

  const paragraphs = (content.paragraphs || []).filter(Boolean);
  const layer = (name: string, style: CSSProperties) => (
    <img src={`${P}${name}.webp`} alt="" draggable={false} className="absolute pointer-events-none max-w-none" style={style} />
  );
  const full: CSSProperties = { left: 0, top: 0, width: W, height: ENV.h * u };
  const script = "font-['Great_Vibes'] leading-tight break-words";

  return (
    <div ref={root} className="relative w-full h-screen h-[100dvh] overflow-hidden select-none" style={{ background: '#1a0f0a' }}>
      <img src={`${P}${w < h ? 'desk_portrait' : 'desk_landscape'}.webp`} alt="" draggable={false} className="absolute inset-0 w-full h-full object-cover pointer-events-none" />

      {(phase === 'closed' || phase === 'opening' || phase === 'candle') && (
        <motion.div className="absolute pointer-events-none" style={{ left: envLeft, top: envTop, width: W, height: ENV.h * u, opacity: envFade }}>
          {layer('env_back', full)}
          <motion.img src={`${P}flap_open.webp`} alt="" draggable={false} className="absolute max-w-none" style={{ left: 0, top: -(ENV.openFlap - 2) * u, width: W, height: ENV.openFlap * u, scaleY: flapOpen, transformOrigin: '50% 100%' }} />
          <motion.div className="absolute" style={{ left: W * 0.09, width: W * 0.82, top: 40 * u, y: letterY }}>
            <img src={`${P}letter.webp`} alt="" draggable={false} className="w-full" style={{ height: 700 * u }} />
          </motion.div>
          {layer('env_pocket', full)}
          <motion.img src={`${P}flap_front.webp`} alt="" draggable={false} className="absolute max-w-none" style={{ left: 0, top: 0, width: W, height: ENV.flap * u, scaleY: flapShut, transformOrigin: '50% 0%' }} />
          <motion.img src={`${P}seal.webp`} alt="" draggable={false} className="absolute max-w-none" style={{ left: (W - ENV.seal * u) / 2, top: (490 - ENV.seal / 2) * u, width: ENV.seal * u, opacity: sealGone, scale: sealScale }} />
        </motion.div>
      )}

      {phase === 'closed' && (
        <>
          {content.recipient && (
            <p className={`absolute inset-x-0 px-6 text-center text-[38px] text-[#F6E7C8] ${script}`} style={{ top: '12%', textShadow: '0 2px 12px #000' }}>for {content.recipient}</p>
          )}
          <motion.p className="absolute inset-x-0 px-6 text-center font-hand text-2xl text-[#F6E7C8]" style={{ bottom: '9%', textShadow: '0 2px 8px #000' }} animate={{ opacity: [0.55, 1, 0.55] }} transition={{ duration: 2.4, repeat: Infinity }}>{content.sealHint}</motion.p>
          <button type="button" aria-label="Open the card" onClick={open} className="absolute inset-0 cursor-pointer" />
        </>
      )}

      {(phase === 'candle' || reading) && (
        <motion.div ref={page} className="absolute" style={{ left: pageLeft, top: pageTop, width: pageW, height: pageH, backgroundImage: `url(${P}letter.webp)`, backgroundSize: '100% 100%' }} initial={{ opacity: 0, scale: 0.75 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.7, ease: EASE }}>
          <div className="absolute inset-0" style={{ WebkitMaskImage: mask, maskImage: mask }}>
            <div className="absolute inset-x-[8%] inset-y-[6%] text-[#4A2A14]" style={{ overflowY: reading ? 'auto' : 'hidden', overscrollBehavior: 'contain', scrollbarWidth: 'none' }}>
              {content.opening && <p className={`text-[34px] mb-3 ${script}`}>{content.opening}</p>}
              {paragraphs.map((p, i) => (
                <p key={i} className="font-['Cormorant_Garamond'] font-semibold text-[20px] leading-[1.5] mb-4 break-words"><RichText text={p} strongClassName="font-bold" /></p>
              ))}
              {content.closing && <p className="font-['Cormorant_Garamond'] italic text-[21px]">{content.closing}</p>}
              <p className={`text-[38px] ${script}`}>{content.signature || content.sender}</p>
              {content.ps && <p className="font-hand text-[22px] mt-3 break-words">{content.ps}</p>}
              <Heart className="mx-auto my-3" size={26} fill="#7A2E2E" stroke="none" aria-hidden />
            </div>
          </div>
        </motion.div>
      )}

      {phase === 'candle' && (
        <>
          <div className="absolute inset-0 cursor-grab active:cursor-grabbing" style={{ touchAction: 'none' }}
            onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); move(e); }}
            onPointerMove={(e) => { if (e.buttons > 0) move(e); }} />
          <div className="absolute left-0 top-0 pointer-events-none" style={{ transform: `translate3d(${rest.x}px, ${rest.y}px, 0)` }}>
            <div className="absolute rounded-full" style={{ left: -110, top: -lift - 110, width: 220, height: 220, background: 'radial-gradient(circle, rgba(255,176,70,.45), transparent 68%)' }} />
            {layer('candle', { left: -candleW * 0.56, top: -lift + 24, width: candleW })}
            <motion.img src={`${P}flame.webp`} alt="" draggable={false} className="absolute max-w-none" style={{ left: -flameW / 2, top: -lift + 24 - flameH * 0.82, width: flameW, height: flameH, transformOrigin: '50% 85%' }} animate={{ scaleY: [1, 1.08, 0.96, 1], rotate: [0, 2, -2, 0] }} transition={{ duration: 0.9, repeat: Infinity }} />
            {!candle && (
              <p className="absolute w-28 -translate-y-1/2 rounded-2xl bg-black/70 px-3 py-1.5 text-center font-hand text-xl leading-tight text-[#F6E7C8]" style={{ left: candleW * 0.44 + 10, top: -lift / 2 }}>
                {content.candleHint || 'Drag me onto the paper to reveal'}
              </p>
            )}
          </div>
          <button type="button" onClick={() => setPhase('read')} className="absolute right-3 bottom-20 rounded-full bg-black/60 px-4 py-2 text-sm text-[#F6E7C8]">Reveal for me</button>
        </>
      )}

      <AudioDock variant="velvet" />
    </div>
  );
}
