import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { AudioDock, useCardAudio } from '../shared/audio';
import { Confetti } from '../shared/Confetti';
import { RichText } from '../shared/RichText';
import type { GiftBoxContent } from './content';

/** The photos are 1440 x 975. The stage adds 260 px of headroom above them for what rises out of the box. */
const PAD = 260, IW = 1440, IH = 975;
const pctTop = (v: number) => `${(v / (IH + PAD)) * 100}%`;
const IMG_STYLE = { top: pctTop(PAD), height: `${(IH / (IH + PAD)) * 100}%` };
const INK = '#8F3050', HI = '#F7B6C6', BASE = '#E58BA3';
const GOLD = ['#E8CFA0', '#C9A56B', '#F4E3BF', '#D98FA6'];
type Phase = 'idle' | 'untying' | 'open';

export default function GiftBox({ content }: { content: GiftBoxContent }) {
  const audio = useCardAudio();
  const [phase, setPhase] = useState<Phase>('idle');
  const [more, setMore] = useState(false);
  const [burst, setBurst] = useState(0);
  const below = useRef<HTMLDivElement>(null);
  const timers = useRef<number[]>([]);
  const coupons = (content.coupons || []).filter((c) => c.title).slice(0, 6);
  const tickets = coupons.slice(0, 3);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const later = (fn: () => void, ms: number) => { timers.current.push(window.setTimeout(fn, ms)); };

  const start = () => {
    if (phase !== 'idle') return;
    audio.start(); setPhase('untying'); setBurst((b) => b + 1);
    later(() => { setPhase('open'); setBurst((b) => b + 1); }, 1100);
    later(() => setMore(true), 3200);
  };
  useEffect(() => { if (more) below.current?.scrollIntoView({ behavior: 'smooth' }); }, [more]);

  const opened = phase === 'open';
  const lidFlying = opened;
  return (
    <div className="tpl-gift relative w-full h-screen h-[100dvh] overflow-y-auto overflow-x-hidden overscroll-contain" style={{ background: 'linear-gradient(180deg,#FFF1F4,#FBD5DF)' }}>
      <section className="relative min-h-[100dvh] flex flex-col items-center justify-center px-4 overflow-hidden">
        <header className="absolute top-10 inset-x-0 text-center px-6 z-20">
          <p className="font-hand text-2xl" style={{ color: INK }}>from {content.sender}</p>
          <h1 className="font-['Great_Vibes'] text-5xl leading-none mt-1" style={{ color: INK }}>{content.title}</h1>
        </header>

        <div className="relative shrink-0 mt-16" style={{ width: 'max(260px, min(100%, 720px, calc((100dvh - 230px) * 1.17)))', aspectRatio: `${IW} / ${IH + PAD}` }}>
          {/* soft shadow on the table */}
          <div className="absolute left-[16%] w-[66%] rounded-[50%] pointer-events-none" style={{ top: pctTop(PAD + 800), height: '7%', background: 'rgba(110,40,70,.30)', filter: 'blur(18px)' }} aria-hidden />

          {/* things that come out of the box sit behind the open photo, so they rise out of the tissue */}
          {tickets.map((t, i) => (
            <motion.div key={i} className="absolute z-[5] pointer-events-none" style={{ left: `${24 + i * 20}%`, width: '19%', transformOrigin: '50% 100%' }}
              initial={{ top: pctTop(PAD + 360), opacity: 0, rotate: 0 }}
              animate={opened ? { top: pctTop(PAD - (i === 1 ? 110 : 40)), opacity: 1, rotate: (i - 1) * 11 } : {}}
              transition={{ type: 'spring', stiffness: 70, damping: 11, delay: 0.3 + i * 0.2 }}>
              <div className="rounded-md bg-[#FFFDF8] px-2 py-3 text-center shadow-lg border border-[#EADFCB] relative">
                <span className="absolute -top-1 left-1/2 -translate-x-1/2 w-6 h-1.5 rounded-sm" style={{ background: BASE }} aria-hidden />
                <p className="font-['Cormorant_Garamond'] font-bold leading-tight text-[13px] sm:text-[15px]" style={{ color: INK }}>{t.title}</p>
              </div>
            </motion.div>
          ))}

          {/* the open box with tissue (always underneath) */}
          <img src="/gift-box/open.webp" alt="" draggable={false} className="absolute inset-x-0 z-10 w-full pointer-events-none select-none" style={{ ...IMG_STYLE, opacity: opened ? 1 : 0 }} />

          {/* closed with the bow, then the same box with the ribbon undone */}
          <motion.img src="/gift-box/closed.webp" alt="A pink gift box with a gold bow" draggable={false} className="absolute inset-x-0 z-20 w-full pointer-events-none select-none" style={IMG_STYLE}
            animate={{ opacity: phase === 'idle' ? 1 : 0, scale: phase === 'idle' ? 1 : 1.03 }} transition={{ duration: 0.45 }} />
          {phase !== 'open' && (
            <motion.img src="/gift-box/loose.webp" alt="" draggable={false} className="absolute inset-x-0 z-20 w-full pointer-events-none select-none" style={IMG_STYLE}
              initial={{ opacity: 0 }} animate={{ opacity: phase === 'untying' ? 1 : 0 }} transition={{ duration: 0.45 }} />
          )}
          {/* the lid lifts away on its own */}
          {lidFlying && (
            <motion.img src="/gift-box/lid.webp" alt="" draggable={false} className="absolute inset-x-0 z-30 w-full pointer-events-none select-none" style={IMG_STYLE}
              initial={{ y: 0, x: 0, rotate: 0, opacity: 1 }} animate={{ y: '-46%', x: '6%', rotate: -6, opacity: [1, 1, 0] }}
              transition={{ duration: 1.7, ease: [0.3, 0.6, 0.3, 1], opacity: { times: [0, 0.65, 1], duration: 1.7 } }} />
          )}
          {phase === 'idle' && (
            <button type="button" onClick={start} aria-label="Untie the bow" className="absolute z-40 rounded-full" style={{ left: '18%', top: pctTop(PAD + 20), width: '48%', height: '34%', background: 'transparent' }}>
              <motion.span className="absolute inset-0 m-auto w-24 h-24 rounded-full border-2" style={{ borderColor: '#fff', top: '12%' }} animate={{ scale: [0.7, 1.25], opacity: [0.9, 0] }} transition={{ duration: 1.8, repeat: Infinity }} aria-hidden />
            </button>
          )}
          {burst > 0 && <div key={burst} className="absolute inset-0 z-50 pointer-events-none"><Confetti colors={GOLD} count={38} x={46} y={42} /></div>}
        </div>

        {phase === 'idle' && <motion.p className="absolute bottom-10 inset-x-0 text-center font-['Great_Vibes'] text-3xl z-20" style={{ color: INK }} animate={{ opacity: [0.5, 1, 0.5] }} transition={{ duration: 2.2, repeat: Infinity }}>{content.sealHint}</motion.p>}
        {opened && <motion.p className="absolute bottom-14 inset-x-0 text-center font-['Great_Vibes'] text-3xl z-20 px-6" style={{ color: INK }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.6 }}>{content.tagLine}</motion.p>}
        {more && <p className="absolute bottom-4 inset-x-0 text-center text-sm font-semibold z-20" style={{ color: INK }}>scroll for your letter ↓</p>}
      </section>

      {more && (
        <section ref={below} className="relative min-h-[100dvh] px-5 py-14" style={{ background: 'linear-gradient(180deg,transparent,#FFFFFF66)' }}>
          <div className="max-w-md mx-auto space-y-10">
            <motion.div initial={{ opacity: 0, y: 30 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="rounded-md bg-[#FFFDF8] px-7 py-8 shadow-xl border border-[#EADFCB]">
              <p className="font-['Great_Vibes'] text-4xl" style={{ color: INK }}>{content.letterTitle}</p>
              <div className="mt-4 space-y-4 font-['Cormorant_Garamond'] text-[21px] leading-[1.5] text-[#3C2E3A]">
                {content.paragraphs.filter(Boolean).map((p, i) => <p key={i}><RichText text={p} strongClassName="font-bold" /></p>)}
              </div>
              <p className="font-['Cormorant_Garamond'] italic text-xl mt-5 text-[#6B5666]">{content.closing}</p>
              <p className="font-['Great_Vibes'] text-4xl" style={{ color: INK }}>{content.signature}</p>
            </motion.div>
            {coupons.length > 0 && (
              <div>
                <h2 className="font-['Great_Vibes'] text-4xl text-center mb-6" style={{ color: INK }}>{content.couponsTitle}</h2>
                <ul className="space-y-4">
                  {coupons.map((c, i) => (
                    <motion.li key={i} initial={{ opacity: 0, x: i % 2 ? 40 : -40 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }} transition={{ duration: 0.6 }} className="relative flex bg-white rounded-lg shadow-md overflow-hidden">
                      <div className="w-20 grid place-items-center text-white font-extrabold text-2xl" style={{ background: BASE }}>{i + 1}</div>
                      <div className="absolute left-[76px] top-0 bottom-0 w-px border-l-2 border-dashed" style={{ borderColor: HI }} aria-hidden />
                      <div className="px-5 py-4">
                        <p className="font-['Cormorant_Garamond'] font-bold text-xl" style={{ color: INK }}>{c.title}</p>
                        <p className="font-['Cormorant_Garamond'] text-[18px] text-[#5A4A56] leading-snug">{c.detail}</p>
                      </div>
                    </motion.li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </section>
      )}
      <AudioDock variant="pastel" />
    </div>
  );
}
