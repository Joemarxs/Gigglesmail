import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { animate, motion, useMotionValue } from 'framer-motion';
import { AudioDock, useCardAudio } from '@/templates/shared/audio';
import { RichText } from '@/templates/shared/RichText';

/** Same names as the "key" of every field in card.json. */
interface Content {
  recipient: string;
  sender: string;
  sealHint: string;
  opening: string;
  paragraphs: string[];
  closing: string;
  signature: string;
  ps: string;
}

const P = '/pack/gingerbread-house/';
const EASE = [0.45, 0.05, 0.2, 1] as const;
const sleep = (ms: number) => new Promise<void>((r) => window.setTimeout(r, ms));

/* ---- picture units (house.webp is 1151 x 1301) ---- */
const HOUSE_W = 1151;
const HOUSE_H = 1301;
/** the door piece sits exactly over the glowing doorway */
const DOOR = { x: 471, y: 917, w: 218, h: 362 };
/** top of the chimney, where the smoke starts */
const CHIMNEY = { x: 839, y: 50 };
/** man.webp is 414 x 735 */
const MAN_RATIO = 414 / 735;

/* ---- ambient snow: fixed numbers so the first paint is always the same ---- */
const FLAKES = Array.from({ length: 26 }, (_, i) => ({
  left: (i * 37 + 11) % 100,
  size: 3 + ((i * 7) % 5),
  dur: 9 + ((i * 5) % 8),
  delay: -((i * 3.1) % 14),
  dx: ((i % 2 ? 1 : -1) * (14 + ((i * 11) % 30))),
  op: 0.55 + ((i * 13) % 40) / 100,
}));

/* ---- sparkles that fly out of the doorway ---- */
const SPARKS = Array.from({ length: 18 }, (_, i) => {
  const a = (i / 18) * Math.PI * 2 + (i % 3) * 0.2;
  const far = 0.32 + ((i * 17) % 30) / 100;
  return {
    dx: Math.cos(a) * far,
    dy: Math.sin(a) * far - 0.12,
    s: 10 + ((i * 5) % 12),
    c: ['#FFE08A', '#FFFFFF', '#FFB84D'][i % 3],
    d: (i % 6) * 0.03,
  };
});

const STAR = 'polygon(50% 0%, 62% 38%, 100% 50%, 62% 62%, 50% 100%, 38% 62%, 0% 50%, 38% 38%)';

export default function GingerbreadHouse({ content }: { content: Content }) {
  const audio = useCardAudio();
  const root = useRef<HTMLDivElement>(null);
  const alive = useRef(true);
  const [size, setSize] = useState({ w: 390, h: 780 });
  const [phase, setPhase] = useState<'closed' | 'opening' | 'read'>('closed');
  const [burst, setBurst] = useState(false);

  const doorRot = useMotionValue(0);
  const glow = useMotionValue(0);
  const manOpacity = useMotionValue(0);
  const manScale = useMotionValue(0.3);
  const manY = useMotionValue(0);
  const manTilt = useMotionValue(0);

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
    return () => {
      alive.current = false;
    };
  }, []);

  /** Everything is placed from one unit: u = screen width of the house / 1151 */
  const g = useMemo(() => {
    const { w, h } = size;
    const portrait = w < h;
    const W = Math.min(w * 0.84, h * 0.56, 620);
    const u = W / HOUSE_W;
    const HH = HOUSE_H * u;
    const left = (w - W) / 2;
    const bottom = h * (portrait ? 0.7 : 0.8);
    const top = bottom - HH;
    const doorW = DOOR.w * u;
    const doorH = DOOR.h * u;
    const doorLeft = left + DOOR.x * u;
    const doorTop = top + DOOR.y * u;
    const doorCx = doorLeft + doorW / 2;
    const manH = HH * 0.42;
    const manW = manH * MAN_RATIO;
    const manBottom = bottom + HH * 0.1;
    return {
      portrait, W, u, HH, left, top, bottom,
      doorW, doorH, doorLeft, doorTop, doorCx,
      manH, manW, manLeft: doorCx - manW / 2, manTop: manBottom - manH, manBottom,
      smokeX: left + CHIMNEY.x * u, smokeY: top + CHIMNEY.y * u,
    };
  }, [size]);
  const gRef = useRef(g);
  gRef.current = g;

  const open = async () => {
    if (phase !== 'closed') return;
    setPhase('opening');
    audio.start();
    const G = gRef.current;

    // knock, knock
    await animate(doorRot, [0, -5, 0, -5, 0], { duration: 0.6, ease: 'easeInOut' });
    if (!alive.current) return;

    // the door swings open, light spills out, sparkles fly
    setBurst(true);
    animate(glow, 1, { duration: 1.3, ease: EASE });
    await animate(doorRot, -82, { duration: 1.1, ease: EASE });
    if (!alive.current) return;
    await sleep(250);
    if (!alive.current) return;

    // the gingerbread man walks out of the doorway towards you
    manY.set(-G.HH * 0.14);
    manScale.set(0.3);
    manOpacity.set(0);
    animate(manOpacity, 1, { duration: 0.5, ease: 'easeOut' });
    animate(manY, 0, { duration: 1.5, ease: EASE });
    await animate(manScale, 1, { duration: 1.5, ease: EASE });
    if (!alive.current) return;

    // a little bow
    await animate(manTilt, [0, -5, 5, -3, 0], { duration: 1.0, ease: 'easeInOut' });
    if (!alive.current) return;
    await sleep(350);
    if (!alive.current) return;
    setPhase('read');
  };

  const paragraphs = (content.paragraphs || []).filter(Boolean);
  const recipient = (content.recipient || '').trim();
  const hint = (content.sealHint || '').trim();
  const sender = (content.sender || '').trim();
  const ps = (content.ps || '').trim();
  const signature = (content.signature || sender || '').trim();
  const opening = (content.opening || '').trim();
  const closing = (content.closing || '').trim();
  const reading = phase === 'read';
  const ambient = phase !== 'read';

  const panelW = Math.min(size.w - 28, 640);

  return (
    <div
      ref={root}
      className="relative w-full h-screen h-[100dvh] overflow-hidden select-none"
      style={{ background: '#101a2e', ['--gh-h' as string]: `${size.h + 24}px`, ['--gh-rise' as string]: `${-g.HH * 0.3}px` }}
    >
      <style>{`
        @keyframes gh-fall { from { transform: translate3d(0,-14px,0); } to { transform: translate3d(var(--gh-dx,0px), var(--gh-h,800px), 0); } }
        @keyframes gh-smoke { 0% { transform: translate3d(0,0,0) scale(.5); opacity: 0; } 18% { opacity: .5; } 100% { transform: translate3d(var(--gh-sx,10px), var(--gh-rise,-90px), 0) scale(1.7); opacity: 0; } }
        @media (prefers-reduced-motion: reduce) { .gh-flake, .gh-smoke { animation: none !important; opacity: 0 !important; } }
      `}</style>

      {/* night forest */}
      <img
        src={`${P}${g.portrait ? 'bg_portrait' : 'bg_landscape'}.webp`}
        alt=""
        draggable={false}
        className="absolute inset-0 w-full h-full object-cover pointer-events-none"
      />

      {/* soft shadow where the house sits in the snow */}
      <div
        className="absolute pointer-events-none"
        style={{
          left: g.left - g.W * 0.04,
          width: g.W * 1.08,
          top: g.bottom - g.HH * 0.035,
          height: g.HH * 0.1,
          background: 'radial-gradient(ellipse at center, rgba(28,40,86,.55) 0%, rgba(28,40,86,0) 70%)',
        }}
      />

      {/* warm light spilling over the snow */}
      <motion.div
        className="absolute pointer-events-none"
        style={{
          left: g.doorCx - g.W * 0.45,
          width: g.W * 0.9,
          top: g.bottom - g.HH * 0.07,
          height: g.HH * 0.26,
          opacity: glow,
          background: 'radial-gradient(ellipse at 50% 22%, rgba(255,208,112,.85) 0%, rgba(255,190,90,.35) 42%, rgba(255,190,90,0) 72%)',
          mixBlendMode: 'screen',
        }}
      />

      {/* the house */}
      <img
        src={`${P}house.webp`}
        alt=""
        draggable={false}
        className="absolute pointer-events-none"
        style={{ left: g.left, top: g.top, width: g.W, height: g.HH }}
      />

      {/* the door, hinged on its left edge */}
      <motion.img
        src={`${P}door.webp`}
        alt=""
        draggable={false}
        className="absolute pointer-events-none"
        style={{
          left: g.doorLeft,
          top: g.doorTop,
          width: g.doorW,
          height: g.doorH,
          transformOrigin: '0% 50%',
          transformPerspective: 900,
          rotateY: doorRot,
          backfaceVisibility: 'hidden',
        }}
      />

      {/* chimney smoke */}
      {ambient &&
        [0, 1, 2].map((i) => (
          <span
            key={i}
            className="gh-smoke absolute pointer-events-none rounded-full"
            style={{
              left: g.smokeX - g.W * 0.03,
              top: g.smokeY - g.W * 0.03,
              width: g.W * 0.06,
              height: g.W * 0.06,
              background: 'radial-gradient(circle, rgba(236,240,255,.75), rgba(236,240,255,0) 70%)',
              animation: `gh-smoke 5.4s ease-out ${i * 1.8}s infinite`,
              ['--gh-sx' as string]: `${8 + i * 7}px`,
              opacity: 0,
            }}
          />
        ))}

      {/* sparkles out of the doorway */}
      {burst &&
        SPARKS.map((s, i) => (
          <motion.span
            key={i}
            className="absolute pointer-events-none"
            style={{
              left: g.doorCx - s.s / 2,
              top: g.doorTop + g.doorH * 0.45 - s.s / 2,
              width: s.s,
              height: s.s,
              background: s.c,
              clipPath: STAR,
              boxShadow: '0 0 8px rgba(255,224,138,.9)',
            }}
            initial={{ x: 0, y: 0, scale: 0, opacity: 1, rotate: 0 }}
            animate={{ x: s.dx * g.W, y: s.dy * g.W, scale: [0, 1.2, 0], opacity: [1, 1, 0], rotate: 120 }}
            transition={{ duration: 1.5, delay: s.d, ease: 'easeOut' }}
          />
        ))}

      {/* the gingerbread man */}
      <motion.img
        src={`${P}man.webp`}
        alt=""
        draggable={false}
        className="absolute pointer-events-none"
        style={{
          left: g.manLeft,
          top: g.manTop,
          width: g.manW,
          height: g.manH,
          transformOrigin: '50% 100%',
          opacity: manOpacity,
          scale: manScale,
          y: manY,
          rotate: manTilt,
          filter: 'drop-shadow(0 6px 8px rgba(10,18,40,.45))',
        }}
      />

      {/* falling snow */}
      {ambient &&
        FLAKES.map((f, i) => (
          <span
            key={i}
            className="gh-flake absolute rounded-full pointer-events-none"
            style={{
              left: `${f.left}%`,
              top: 0,
              width: f.size,
              height: f.size,
              background: '#fff',
              opacity: f.op,
              boxShadow: '0 0 4px rgba(255,255,255,.8)',
              animation: `gh-fall ${f.dur}s linear ${f.delay}s infinite`,
              ['--gh-dx' as string]: `${f.dx}px`,
            }}
          />
        ))}

      {/* closed: name, hint and the tap target */}
      {phase === 'closed' && (
        <>
          {recipient && (
            <p
              className="absolute left-0 right-0 px-6 text-center font-['Great_Vibes'] text-[38px] leading-tight text-[#FFF3DC] break-words"
              style={{ top: 'calc(env(safe-area-inset-top, 0px) + 4%)', textShadow: '0 2px 14px rgba(8,14,36,.85)' }}
            >
              for {recipient}
            </p>
          )}
          <motion.div
            className="absolute pointer-events-none"
            style={{
              left: g.doorLeft - g.doorW * 0.06,
              top: g.doorTop - g.doorH * 0.03,
              width: g.doorW * 1.12,
              height: g.doorH * 1.04,
              border: '3px solid rgba(255,222,140,.95)',
              borderTopLeftRadius: 999,
              borderTopRightRadius: 999,
              borderBottomLeftRadius: 10,
              borderBottomRightRadius: 10,
              boxShadow: '0 0 18px rgba(255,214,120,.7)',
            }}
            animate={{ scale: [1, 1.12], opacity: [0.95, 0] }}
            transition={{ duration: 1.8, repeat: Infinity, ease: 'easeOut' }}
          />
          {hint && (
            <motion.p
              className="absolute left-1/2 -translate-x-1/2 max-w-[88%] text-center font-hand text-2xl text-[#FFF3DC] px-5 py-1.5 rounded-full"
              style={{
                bottom: 'calc(env(safe-area-inset-bottom, 0px) + 6%)',
                background: 'rgba(16,26,46,.6)',
                textShadow: '0 1px 6px rgba(0,0,0,.6)',
              }}
              animate={{ opacity: [0.65, 1, 0.65] }}
              transition={{ duration: 2.4, repeat: Infinity }}
            >
              {hint}
            </motion.p>
          )}
          <button type="button" aria-label="Open the card" onClick={open} className="absolute inset-0 bg-transparent cursor-pointer" />
        </>
      )}

      {/* the message */}
      {reading && (
        <>
          <motion.div
            className="absolute inset-0 pointer-events-none"
            style={{ background: 'rgba(10,18,40,.62)' }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.8 }}
          />
          <div className="absolute inset-0 flex items-center justify-center p-3">
            <motion.div
              className="relative flex flex-col"
              style={{ width: panelW, maxHeight: size.h * 0.9 }}
              initial={{ clipPath: 'inset(48% 0% 48% 0% round 14px)', opacity: 0.4 }}
              animate={{ clipPath: 'inset(0% 0% 0% 0% round 14px)', opacity: 1 }}
              transition={{ duration: 0.95, ease: EASE }}
            >
              {/* top rod */}
              <div
                className="relative z-10 shrink-0 mx-[-6px] h-[18px] rounded-full"
                style={{
                  background: 'linear-gradient(180deg,#8A4B22 0%,#D49A5C 45%,#7A3F1B 100%)',
                  boxShadow: '0 3px 6px rgba(0,0,0,.35)',
                }}
              />
              {/* parchment */}
              <div
                className="relative min-h-0 flex-1 flex flex-col mx-[6px]"
                style={{
                  background: 'linear-gradient(180deg,#F9F0DA 0%,#F2E4C4 100%)',
                  boxShadow: 'inset 0 0 40px rgba(150,100,50,.22)',
                  borderLeft: '1px solid rgba(120,80,40,.25)',
                  borderRight: '1px solid rgba(120,80,40,.25)',
                }}
              >
                <div
                  className="min-h-0 flex-1 overflow-y-auto px-6 py-6"
                  style={{
                    scrollbarWidth: 'none',
                    overscrollBehavior: 'contain',
                    WebkitMaskImage: 'linear-gradient(to bottom, transparent 0, #000 16px, #000 calc(100% - 16px), transparent 100%)',
                    maskImage: 'linear-gradient(to bottom, transparent 0, #000 16px, #000 calc(100% - 16px), transparent 100%)',
                  }}
                >
                  {opening && (
                    <motion.p
                      className="font-['Great_Vibes'] text-[34px] leading-tight text-[#8E1B2B] mb-3 break-words"
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.6, delay: 0.7 }}
                    >
                      {opening}
                    </motion.p>
                  )}
                  {paragraphs.map((p, i) => (
                    <motion.p
                      key={i}
                      className="font-['Cormorant_Garamond'] text-[20px] leading-[1.5] text-[#4A2C1A] mb-4"
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.6, delay: 1.0 + i * 0.35 }}
                    >
                      <RichText text={p} strongClassName="font-bold" />
                    </motion.p>
                  ))}
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.6, delay: 1.0 + paragraphs.length * 0.35 }}
                  >
                    {closing && <p className="font-['Cormorant_Garamond'] italic text-[21px] text-[#6B3B1E] mt-2">{closing}</p>}
                    {signature && <p className="font-['Great_Vibes'] text-[38px] leading-tight text-[#8E1B2B] break-words">{signature}</p>}
                    {ps && <p className="font-hand text-[22px] leading-snug text-[#4A2C1A] mt-3">{ps}</p>}
                  </motion.div>
                </div>
              </div>
              {/* bottom rod */}
              <div
                className="relative z-10 shrink-0 mx-[-6px] h-[18px] rounded-full"
                style={{
                  background: 'linear-gradient(180deg,#8A4B22 0%,#D49A5C 45%,#7A3F1B 100%)',
                  boxShadow: '0 3px 6px rgba(0,0,0,.35)',
                }}
              />
            </motion.div>
          </div>
        </>
      )}

      <AudioDock variant="gold" />
    </div>
  );
}
