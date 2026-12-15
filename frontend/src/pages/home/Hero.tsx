import { GigglesLogo } from '../../components/GigglesMark';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ChevronDown } from 'lucide-react';
import { ButtonLink } from '../../components/ui';
import { useSite } from '../../lib/site';
import { PetalRain, Sprite, usePetalSprites } from './petals';

type Phase = 'sealed' | 'opening' | 'open';
const SEAL = { x: 50.5, y: 55.6, size: 18 }; // % of the envelope picture
const ENV_W = 'min(84vw, 620px, 70svh)';

function rng(seed: number) { let t = seed; return () => { t = (t * 1664525 + 1013904223) % 4294967296; return t / 4294967296; }; }

/** A line that is "written" left to right, like ink arriving on the page. */
function Ink({ children, delay, className = '', as: Tag = 'span' }: { children: React.ReactNode; delay: number; className?: string; as?: 'span' | 'h1' | 'p' }) {
  const M = motion[Tag];
  return (
    <M className={`block ${className}`} initial={{ clipPath: 'inset(0 100% 0 0)' }} animate={{ clipPath: 'inset(0 0% 0 0)' }}
      transition={{ delay, duration: 0.9, ease: [0.4, 0, 0.2, 1] }}>{children}</M>
  );
}

export function Hero({ onOpened }: { onOpened?: () => void }) {
  const site = useSite();
  const reduce = useReducedMotion();
  const [phase, setPhase] = useState<Phase>(reduce ? 'open' : 'sealed');
  const sprites = usePetalSprites();
  const root = useRef<HTMLElement>(null);

  /* The lamp: a pool of warm light that follows the pointer and settles on the envelope when idle. */
  useEffect(() => {
    const el = root.current; if (!el) return;
    const target = { x: 0, y: 0, t: 0 }; const cur = { x: 0, y: 0 };
    const home = () => ({ x: el.clientWidth * 0.5, y: el.clientHeight * 0.56 });
    const h = home(); target.x = cur.x = h.x; target.y = cur.y = h.y;
    let raf = 0; let lastMove = 0;
    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect(); target.x = e.clientX - r.left; target.y = e.clientY - r.top; lastMove = performance.now();
    };
    const tick = (now: number) => {
      if (now - lastMove > 3500) { const hh = home(); target.x = hh.x + Math.sin(now / 1700) * 26; target.y = hh.y + Math.cos(now / 2100) * 18; }
      cur.x += (target.x - cur.x) * 0.09; cur.y += (target.y - cur.y) * 0.09;
      el.style.setProperty('--lx', `${cur.x.toFixed(1)}px`); el.style.setProperty('--ly', `${cur.y.toFixed(1)}px`);
      raf = requestAnimationFrame(tick);
    };
    el.addEventListener('pointermove', move); raf = requestAnimationFrame(tick);
    return () => { el.removeEventListener('pointermove', move); cancelAnimationFrame(raf); };
  }, []);

  const open = () => {
    if (phase !== 'sealed') return;
    setPhase('opening');
    window.setTimeout(() => { setPhase('open'); onOpened?.(); }, 650);
  };

  const crumbs = useMemo(() => { const r = rng(11); return Array.from({ length: 11 }, () => ({ a: r() * Math.PI * 2, d: 40 + r() * 90, s: 4 + r() * 7, rot: r() * 360 })); }, []);
  const burst = useMemo(() => {
    const r = rng(23); const pool = sprites.filter((s) => s.kind !== 'stem'); if (!pool.length) return [];
    return Array.from({ length: 26 }, (_, i) => ({
      i, s: pool[Math.floor(r() * pool.length)], dx: (r() - 0.5) * 900, up: 160 + r() * 330, fall: 180 + r() * 380, size: 26 + r() * 40, rot: (r() - 0.5) * 720, delay: r() * 0.35, dur: 4.5 + r() * 3,
    }));
  }, [sprites]);

  const isOpen = phase === 'open';

  return (
    <section ref={root} aria-label="Giggles Mail" className="relative h-[calc(100svh-4rem)] min-h-[560px] overflow-hidden bg-[#070b16] text-white"
      style={{ ['--lx' as string]: '50%', ['--ly' as string]: '56%' }}>
      <h1 className="sr-only">Giggles Mail: cards that open like real envelopes</h1>
      {!isOpen && (
        <motion.div className="absolute left-1/2 top-2 -translate-x-1/2 sm:left-auto sm:right-[5%] sm:translate-x-0 sm:top-5 z-20 pointer-events-none" initial={{ opacity: 0, y: -10 }} animate={{ opacity: phase === 'sealed' ? 1 : 0, y: 0 }} transition={{ duration: 0.5 }}
          style={{ filter: 'drop-shadow(0 10px 18px rgba(0,0,0,.55))' }}>
          <GigglesLogo dark className="w-[86px] sm:w-[136px]" />
        </motion.div>
      )}
      <img src="/landing/desk.webp" alt="" className="absolute inset-0 w-full h-full object-cover object-[38%_62%]" {...{ fetchpriority: "high" }} />
      {/* lamp light and the dark around it */}
      <div aria-hidden className="absolute inset-0 pointer-events-none"
        style={{ background: 'radial-gradient(circle at var(--lx) var(--ly), rgba(255,190,100,.20) 0, rgba(255,160,70,.07) 20vmax, transparent 38vmax), radial-gradient(circle at var(--lx) var(--ly), rgba(4,7,16,0) 0, rgba(4,7,16,.38) 28vmax, rgba(4,7,16,.9) 78vmax)' }} />
      {isOpen && !reduce && <PetalRain count={10} />}

      {/* before it is opened */}
      <AnimatePresence>
        {phase === 'sealed' && (
          <motion.p key="hello" exit={{ opacity: 0, y: -12 }} className="absolute left-0 right-0 top-[142px] sm:top-[11svh] text-center font-hand text-[34px] sm:text-5xl text-[#F4C77E] pointer-events-none"
            style={{ textShadow: '0 2px 18px rgba(0,0,0,.7)' }}>
            A letter came for you.
          </motion.p>
        )}
      </AnimatePresence>

      {/* the envelope */}
      <div className="absolute inset-0 flex items-center justify-center pt-[6svh] pointer-events-none">
        <motion.div className="relative" style={{ width: ENV_W, aspectRatio: '1315 / 1108' }}
          initial={{ rotate: -3, y: 40, opacity: 0 }}
          animate={phase === 'sealed' ? { rotate: -3, y: 0, opacity: 1, scale: 1 }
            : phase === 'opening' ? { rotate: [-3, -1.5, -4.5, -2, -3], y: 0, opacity: 1, scale: 1.02 }
            : { rotate: -2, y: '46%', opacity: 0.3, scale: 0.86 }}
          transition={phase === 'opening' ? { duration: 0.6 } : { duration: phase === 'open' ? 1.1 : 0.9, ease: [0.22, 1, 0.36, 1] }}>
          <img src="/landing/env-closed.webp" alt="" className="absolute inset-0 w-full h-full" draggable={false}
            style={{ filter: 'drop-shadow(0 34px 38px rgba(0,0,0,.7))' }} />
          <motion.img src="/landing/env-open.webp" alt="" className="absolute inset-0 w-full h-full" draggable={false}
            initial={false} animate={{ opacity: phase === 'sealed' ? 0 : 1 }} transition={{ duration: 0.25, delay: phase === 'opening' ? 0.3 : 0 }} />
          {phase !== 'open' && (
            <button type="button" onClick={open} disabled={phase !== 'sealed'} aria-label="Break the wax seal to open the letter"
              className="group absolute pointer-events-auto rounded-full -translate-x-1/2 -translate-y-1/2 cursor-pointer focus-visible:outline-none"
              style={{ left: `${SEAL.x}%`, top: `${SEAL.y}%`, width: `${SEAL.size}%`, aspectRatio: '1' }}>
              <span aria-hidden className="absolute -inset-[22%] rounded-full" style={{ background: 'radial-gradient(circle, rgba(255,205,120,.75), rgba(255,160,70,0) 68%)', animation: 'seal-glow 2.4s ease-in-out infinite' }} />
              <span aria-hidden className="absolute inset-0 rounded-full ring-0 group-focus-visible:ring-4 ring-[#F4C77E] transition-transform group-hover:scale-110" />
            </button>
          )}
          {/* wax crumbs */}
          {phase === 'opening' && crumbs.map((c, i) => (
            <motion.span key={i} aria-hidden className="absolute rounded-[40%] bg-[#8b1a2b]"
              style={{ left: `${SEAL.x}%`, top: `${SEAL.y}%`, width: c.s, height: c.s }}
              initial={{ x: 0, y: 0, opacity: 1, rotate: 0 }} animate={{ x: Math.cos(c.a) * c.d, y: Math.sin(c.a) * c.d + 60, opacity: 0, rotate: c.rot }}
              transition={{ duration: 0.9, ease: 'easeOut' }} />
          ))}
        </motion.div>
      </div>

      {/* flowers burst out of it */}
      {isOpen && !reduce && burst.map((p) => (
        <motion.span key={p.i} aria-hidden className="absolute pointer-events-none" style={{ left: '50%', top: '56%' }}
          initial={{ x: 0, y: 0, opacity: 0, scale: 0.2, rotate: 0 }}
          animate={{ x: [0, p.dx * 0.7, p.dx], y: [0, -p.up, p.fall], opacity: [0, 1, 1, 0], scale: [0.2, 1, 1], rotate: p.rot }}
          transition={{ duration: p.dur, delay: p.delay, ease: 'easeOut', times: [0, 0.35, 1] }}>
          <Sprite s={p.s} size={p.size} style={{ filter: 'drop-shadow(0 8px 10px rgba(0,0,0,.4))' }} />
        </motion.span>
      ))}

      {/* bouquets bloom beside the letter */}
      {isOpen && (
        <>
          <motion.img src="/landing/bouquet.webp" alt="" aria-hidden className="absolute bottom-[-7%] left-[-9%] sm:left-[1%] pointer-events-none origin-bottom-right"
            style={{ width: 'min(52vw, 470px)', filter: 'drop-shadow(0 22px 28px rgba(0,0,0,.6))' }}
            initial={{ scale: reduce ? 1 : 0.15, rotate: reduce ? -12 : -50, opacity: 0, x: 120 }} animate={{ scale: 1, rotate: -12, opacity: 1, x: 0 }}
            transition={{ type: 'spring', stiffness: 60, damping: 13, delay: reduce ? 0 : 0.35 }} />
          <motion.img src="/landing/bouquet.webp" alt="" aria-hidden className="absolute bottom-[-12%] right-[-12%] sm:right-[3%] pointer-events-none origin-bottom hidden min-[480px]:block"
            style={{ width: 'min(36vw, 330px)', filter: 'drop-shadow(0 22px 28px rgba(0,0,0,.6)) brightness(.92)', scaleX: -1 }}
            initial={{ opacity: 0, y: 80, rotate: 30 }} animate={{ opacity: 1, y: 0, rotate: 14 }}
            transition={{ type: 'spring', stiffness: 55, damping: 14, delay: reduce ? 0 : 0.6 }} />
        </>
      )}

      {/* the letter */}
      {isOpen && (
        <div className="absolute inset-0 flex items-center justify-center px-3 pt-4 pointer-events-none">
          <motion.div className="relative pointer-events-auto w-[min(94vw,600px)] rounded-[3px] px-7 sm:px-12 py-8 sm:py-11 text-[#2b2118]"
            style={{ backgroundImage: 'url(/papers/aged-paper.jpg)', backgroundSize: 'cover', boxShadow: '0 40px 70px -20px rgba(0,0,0,.8), 0 0 0 1px rgba(90,60,30,.25)' }}
            initial={{ y: reduce ? 0 : 160, scale: reduce ? 1 : 0.7, opacity: 0, rotate: reduce ? -1.2 : 4 }} animate={{ y: -8, scale: 1, opacity: 1, rotate: -1.2 }}
            transition={{ type: 'spring', stiffness: 70, damping: 15, delay: reduce ? 0 : 0.15 }}>
            <p className="font-calligraphy text-[34px] sm:text-[42px] leading-none text-[#6b2d1f]">
              <Ink delay={reduce ? 0 : 0.7}>Dear you,</Ink>
            </p>
            <h2 className="font-serif-elegant italic font-semibold leading-[0.98] tracking-tight mt-3 text-[clamp(38px,8.6vw,64px)] text-[#1d150f]">
              <Ink delay={reduce ? 0 : 1.2}>Cards they open,</Ink>
              <Ink delay={reduce ? 0 : 1.9}>not just read.</Ink>
            </h2>
            <motion.p className="mt-4 text-[15.5px] sm:text-[17px] leading-relaxed text-[#46372b] max-w-[30rem]"
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: reduce ? 0 : 2.6, duration: 0.8 }}>
              Pick a design, write your words, add a song or your own voice. They get a link that opens like a real envelope.
            </motion.p>
            <motion.div className="flex flex-wrap items-center gap-3 mt-6" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: reduce ? 0 : 3, duration: 0.7 }}>
              <ButtonLink to="/designs" size="lg">Make a card</ButtonLink>
              <ButtonLink to={`/demo/${site.sample_card_key}`} variant="outline" size="lg" target="_blank">Open a sample</ButtonLink>
            </motion.div>
            <motion.p className="font-hand text-2xl text-[#6b2d1f] mt-5" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: reduce ? 0 : 3.4 }}>
              With love, Giggles Mail
            </motion.p>
          </motion.div>
        </div>
      )}

      {/* hints */}
      {phase === 'sealed' && (
        <div className="absolute left-0 right-0 bottom-[6svh] flex flex-col items-center gap-2 text-center pointer-events-none">
          <p className="font-hand text-3xl text-[#F4C77E]" style={{ textShadow: '0 2px 14px rgba(0,0,0,.8)' }}>press the wax seal</p>
          <Link to="/designs" className="pointer-events-auto text-sm text-white/65 hover:text-white underline underline-offset-4">or go straight to the designs</Link>
        </div>
      )}
      {isOpen && (
        <motion.a href="#radio" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: reduce ? 0 : 4 }}
          className="absolute left-1/2 -translate-x-1/2 bottom-3 flex flex-col items-center text-white/75 hover:text-white">
          <span className="font-hand text-xl sm:text-2xl whitespace-nowrap" style={{ textShadow: '0 2px 12px rgba(0,0,0,.9)' }}>there's a radio on the desk</span>
          <ChevronDown className="w-6 h-6 animate-bounce" aria-hidden />
        </motion.a>
      )}
    </section>
  );
}
