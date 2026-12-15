import { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ButtonLink, buttonClass } from '../../components/ui';
import { useAuth } from '../../lib/auth';
import { useSite } from '../../lib/site';
import { Sprite, usePetalSprites } from './petals';

const SLOT = { x: 49.5, y: 26.5 }; // % of the postbox picture

function rng(seed: number) { let t = seed; return () => { t = (t * 1664525 + 1013904223) % 4294967296; return t / 4294967296; }; }

/** The finale: post the letter into the box, then the call to action. */
export function Postbox() {
  const { user } = useAuth();
  const site = useSite();
  const reduce = useReducedMotion();
  const box = useRef<HTMLDivElement>(null);
  const [posted, setPosted] = useState(false);
  const sprites = usePetalSprites();
  const burst = useMemo(() => {
    const r = rng(5); const pool = sprites.filter((s) => s.kind !== 'stem'); if (!pool.length) return [];
    return Array.from({ length: 16 }, (_, i) => ({ i, s: pool[Math.floor(r() * pool.length)], dx: (r() - 0.5) * 520, up: 120 + r() * 220, fall: 120 + r() * 260, size: 22 + r() * 30, rot: (r() - 0.5) * 540, dur: 3.2 + r() * 2 }));
  }, [sprites]);

  const nearSlot = (point: { x: number; y: number }) => {
    const b = box.current?.getBoundingClientRect(); if (!b) return false;
    const sx = b.left + (b.width * SLOT.x) / 100; const sy = b.top + (b.height * SLOT.y) / 100;
    return Math.hypot(point.x - sx, point.y - sy) < Math.max(110, b.width * 0.5);
  };

  return (
    <section className="relative overflow-hidden bg-[#0A0F1E] text-white pt-20 pb-24 sm:pt-28 border-t border-white/10">
      <div aria-hidden className="absolute left-1/2 top-[40%] -translate-x-1/2 -translate-y-1/2 w-[80vmin] h-[80vmin] rounded-full bg-[#C8102E] opacity-[.14] blur-[110px]" />
      <div className="relative max-w-6xl mx-auto px-4 sm:px-6 grid lg:grid-cols-[1fr_1fr] gap-10 lg:gap-6 items-center">
        <div className="order-2 lg:order-1 text-center lg:text-left">
          <h2 className="font-serif-elegant italic font-semibold text-[clamp(44px,7vw,84px)] leading-[0.95]">Your turn.</h2>
          <p className="text-white/75 text-lg leading-relaxed mt-4 max-w-md mx-auto lg:mx-0">
            Pick a design, write a few lines and post it to someone you love. {site.free_cards_per_account > 0 ? 'Your first card is free.' : 'Pay once per card, only when you send it.'}
          </p>
          <div className="flex flex-wrap justify-center lg:justify-start gap-3 mt-8">
            <ButtonLink to="/designs" size="lg">Make a card</ButtonLink>
            {!user && <Link to="/register" className={buttonClass('outline', 'lg', '!text-white !border-white/40 hover:!bg-white/10')}>Create an account</Link>}
          </div>
        </div>

        <div className="order-1 lg:order-2 flex flex-col items-center">
          <div ref={box} className="relative" style={{ width: 'min(58vw, 250px)' }}>
            <img src="/landing/postbox.webp" alt="" className="w-full select-none" draggable={false} style={{ filter: 'drop-shadow(0 34px 34px rgba(0,0,0,.7))' }} />
            <AnimatePresence>
              {posted && (
                <motion.div key="postmark" initial={{ opacity: 0, scale: 1.8, rotate: -30 }} animate={{ opacity: 1, scale: 1, rotate: -14 }} transition={{ delay: 0.5, type: 'spring', stiffness: 160, damping: 12 }}
                  className="absolute left-1/2 -translate-x-1/2 top-[64%] pointer-events-none">
                  <svg viewBox="0 0 120 120" className="w-[112px] sm:w-[128px]" role="img" aria-label="Postmark: delivered with love">
                    <defs><path id="pm" d="M60 60 m-44 0 a44 44 0 1 1 88 0 a44 44 0 1 1 -88 0" /></defs>
                    <circle cx="60" cy="60" r="55" fill="none" stroke="#F4C77E" strokeWidth="3" /><circle cx="60" cy="60" r="33" fill="none" stroke="#F4C77E" strokeWidth="1.5" />
                    <text fontSize="10" fontWeight="700" letterSpacing="1.2" fill="#F4C77E" fontFamily="Bricolage Grotesque Variable, sans-serif"><textPath href="#pm">DELIVERED WITH LOVE · GIGGLESMAIL ·</textPath></text>
                    <path d="M60 78c-14-9-18-15-18-21a9 9 0 0 1 18-3 9 9 0 0 1 18 3c0 6-4 12-18 21z" fill="#F4C77E" />
                  </svg>
                </motion.div>
              )}
            </AnimatePresence>
            {posted && !reduce && burst.map((p) => (
              <motion.span key={p.i} aria-hidden className="absolute pointer-events-none" style={{ left: `${SLOT.x}%`, top: `${SLOT.y}%` }}
                initial={{ x: 0, y: 0, opacity: 0, scale: 0.2 }} animate={{ x: [0, p.dx * 0.7, p.dx], y: [0, -p.up, p.fall], opacity: [0, 1, 1, 0], scale: [0.2, 1, 1], rotate: p.rot }}
                transition={{ duration: p.dur, delay: 0.25, ease: 'easeOut', times: [0, 0.35, 1] }}>
                <Sprite s={p.s} size={p.size} />
              </motion.span>
            ))}
            {/* the letter you post */}
            <AnimatePresence>
              {!posted && (
                <motion.button key="letter" type="button" aria-label="Post the letter" onClick={() => setPosted(true)}
                  drag dragSnapToOrigin dragElastic={0.18} whileDrag={{ scale: 1.06, rotate: -4, cursor: 'grabbing' }}
                  onDragEnd={(_, info) => { if (nearSlot(info.point)) setPosted(true); }}
                  exit={{ x: 0, y: -90, scale: 0.35, opacity: 0, transition: { duration: 0.55, ease: 'easeIn' } }}
                  className="absolute -left-[22%] min-[480px]:-left-[70%] top-[58%] w-[62%] cursor-grab touch-none" style={{ rotate: -7 }}
                  initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
                  <img src="/landing/env-closed.webp" alt="" draggable={false} className="w-full pointer-events-none" style={{ filter: 'drop-shadow(0 14px 14px rgba(0,0,0,.6))' }} />
                </motion.button>
              )}
            </AnimatePresence>
          </div>
          <p className="font-hand text-3xl text-[#F4C77E] mt-6 text-center">{posted ? 'posted. they will open it soon' : 'drag the letter into the box'}</p>
        </div>
      </div>
    </section>
  );
}
