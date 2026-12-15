import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AudioDock, useCardAudio } from '../shared/audio';
import { Confetti } from '../shared/Confetti';
import { RichText } from '../shared/RichText';
import type { BirthdayCakeContent } from './content';

const CONFETTI = ['#FF6B6B', '#FFD93D', '#6BCB77', '#4D96FF', '#C77DFF', '#FF9F68'];
/** The photo is 1000 x 1015. Where each candle tip sits in it, in photo pixels. */
const WICKS: [number, number][] = [[393, 280], [431, 282], [490, 273], [549, 282], [584, 280]];
const FW = 1000, FH = 1015;
type Phase = 'dome' | 'lifting' | 'lit' | 'out';
const FADE = 'radial-gradient(ellipse 72% 70% at 50% 49%, #000 52%, transparent 98%)';

function Flame({ x, y, out, onBlow, i }: { x: number; y: number; out: boolean; onBlow: () => void; i: number }) {
  return (
    <div className="absolute" style={{ left: `${(x / FW) * 100}%`, top: `${(y / FH) * 100}%`, width: 0, height: 0 }}>
      {!out && (
        <motion.button type="button" aria-label="Blow out this candle" onClick={onBlow} className="absolute -translate-x-1/2 -translate-y-1/2 w-8 h-14 grid place-items-center" initial={{ scale: 0, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: i * 0.28, type: 'spring', stiffness: 160, damping: 12 }}>
          <motion.span className="block rounded-[50%_50%_50%_50%/60%_60%_40%_40%]" style={{ width: 14, height: 26, background: 'radial-gradient(ellipse at 50% 72%,#FFF8DC 0%,#FFD45E 45%,#FF9A3C 80%,rgba(255,120,40,0) 100%)', boxShadow: '0 0 12px 5px rgba(255,190,80,.5)', transformOrigin: '50% 100%' }}
            animate={{ scaleY: [1, 1.12, 0.94, 1.08, 1], scaleX: [1, 0.9, 1.06, 0.95, 1], rotate: [0, 3, -3, 2, 0] }} transition={{ duration: 0.9 + (i % 3) * 0.15, repeat: Infinity }} />
        </motion.button>
      )}
      <AnimatePresence>
        {out && <motion.span key="smoke" className="absolute -translate-x-1/2 block rounded-full" style={{ width: 10, height: 10, background: 'rgba(120,110,120,.55)', filter: 'blur(5px)' }} initial={{ y: -6, opacity: 0.9, scale: 0.6 }} animate={{ y: -90, x: i % 2 ? 14 : -14, opacity: 0, scale: 2.6 }} transition={{ duration: 1.8 }} />}
      </AnimatePresence>
    </div>
  );
}

export default function BirthdayCake({ content }: { content: BirthdayCakeContent }) {
  const audio = useCardAudio();
  const [phase, setPhase] = useState<Phase>('dome');
  const [outs, setOuts] = useState<boolean[]>(() => WICKS.map(() => false));
  const [cut, setCut] = useState(false);
  const [burst, setBurst] = useState(0);
  const [done, setDone] = useState(false);
  const timers = useRef<number[]>([]);
  const ink = '#B03A6F';
  const wishes = (content.wishes || []).filter(Boolean);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const later = (fn: () => void, ms: number) => { timers.current.push(window.setTimeout(fn, ms)); };

  const lift = () => {
    if (phase !== 'dome') return;
    audio.start(); setPhase('lifting'); later(() => setPhase('lit'), 1700);
  };
  const blow = (i: number) => {
    if (outs[i]) return;
    if (navigator.vibrate) navigator.vibrate(8);
    const next = outs.map((o, k) => (k === i ? true : o)); setOuts(next);
    if (next.every(Boolean)) { setPhase('out'); later(() => { setCut(true); setBurst((b) => b + 1); }, 1500); }
  };
  const hint = phase === 'dome' ? content.sealHint : phase === 'lifting' ? 'Make a wish…' : phase === 'lit' ? content.blowHint : '';

  if (!done) return (
    <div className="relative w-full h-screen h-[100dvh] overflow-hidden flex flex-col items-center justify-center" style={{ background: '#F1F0EE' }}>
      <header className="absolute top-8 inset-x-0 text-center px-16 z-20">
        <p className="font-hand text-2xl" style={{ color: ink }}>for {content.recipient}, from {content.sender}</p>
        <AnimatePresence mode="wait">
          <motion.h1 key={cut ? 'h' : 'x'} className="font-['Great_Vibes'] text-5xl leading-none mt-1" style={{ color: ink }} initial={{ opacity: 0, y: 8 }} animate={{ opacity: cut ? 1 : 0, y: 0 }} transition={{ duration: 0.8 }}>{content.headline}</motion.h1>
        </AnimatePresence>
      </header>
      <div className="relative shrink-0 mt-10" style={{ width: 'max(240px, min(100%, 560px, calc((100dvh - 190px) * 0.985)))', aspectRatio: `${FW} / ${FH}` }}>
        <div className="absolute inset-0" style={{ WebkitMaskImage: FADE, maskImage: FADE }}>
          <img src="/birthday-cake/cake.webp" alt="A pink birthday cake" draggable={false} className="absolute inset-0 w-full h-full select-none pointer-events-none" />
          <motion.img src="/birthday-cake/slice.webp" alt="" draggable={false} className="absolute inset-0 w-full h-full select-none pointer-events-none" initial={{ opacity: 0 }} animate={{ opacity: cut ? 1 : 0 }} transition={{ duration: 1.2 }} />
          <motion.img src="/birthday-cake/dome.webp" alt="" draggable={false} className="absolute inset-0 w-full h-full select-none pointer-events-none" initial={{ y: 0, opacity: 1 }}
            animate={phase === 'dome' ? { y: 0, opacity: 1 } : { y: '-46%', opacity: 0, scale: 1.03 }} transition={{ duration: 1.5, ease: [0.4, 0, 0.2, 1] }} />
        </div>
        {(phase === 'lit' || phase === 'out') && WICKS.map(([x, y], i) => <Flame key={i} i={i} x={x} y={y - 22} out={outs[i]} onBlow={() => blow(i)} />)}
        {phase === 'dome' && (
          <button type="button" onClick={lift} aria-label="Lift the glass dome" className="absolute z-30 rounded-[40%]" style={{ left: '14%', top: '3%', width: '72%', height: '62%', background: 'transparent' }} />
        )}
      </div>
      <div className="h-24 mt-2 flex flex-col items-center justify-start z-20 px-6">
        {hint && <motion.p key={hint} className="text-center font-['Great_Vibes'] text-3xl" style={{ color: ink }} initial={{ opacity: 0 }} animate={{ opacity: phase === 'dome' ? [0.5, 1, 0.5] : 1 }} transition={phase === 'dome' ? { duration: 2.2, repeat: Infinity } : { duration: 0.6 }}>{hint}</motion.p>}
        {cut && <motion.button type="button" onClick={() => setDone(true)} className="rounded-full px-7 py-3 font-semibold text-white shadow-lg" style={{ background: ink }} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.2 }}>Read your message</motion.button>}
      </div>
      {burst > 0 && <div key={burst} className="absolute inset-0 pointer-events-none"><Confetti colors={CONFETTI} count={70} y={40} /></div>}
      <AudioDock variant="candy" />
    </div>
  );
  return (
    <div className="relative w-full h-screen h-[100dvh] overflow-y-auto overflow-x-hidden overscroll-contain" style={{ background: 'linear-gradient(180deg,#FFE3F0,#FFF1D9)' }}>
      <section className="min-h-[100dvh] px-5 py-14 flex items-center">
          <div className="max-w-md mx-auto w-full space-y-9">
            <motion.div initial={{ opacity: 0, y: 30 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="rounded-2xl bg-white px-7 py-8 shadow-xl">
              <h2 className="font-['Great_Vibes'] text-5xl" style={{ color: ink }}>{content.headline}</h2>
              <div className="mt-4 space-y-4 font-['Cormorant_Garamond'] text-[21px] leading-[1.5] text-[#3C2E3A]">{content.paragraphs.filter(Boolean).map((p, i) => <p key={i}><RichText text={p} /></p>)}</div>
              <p className="font-['Cormorant_Garamond'] italic text-xl mt-5 text-[#6B5666]">{content.closing}</p>
              <p className="font-['Great_Vibes'] text-4xl" style={{ color: ink }}>{content.signature}</p>
            </motion.div>
            {wishes.length > 0 && (
              <div>
                <h3 className="font-['Great_Vibes'] text-4xl text-center mb-4" style={{ color: ink }}>{content.wishTitle}</h3>
                <ul className="flex flex-wrap gap-3 justify-center list-none p-0">{wishes.map((w, i) => <li key={i} className="rounded-full px-5 py-2.5 font-semibold text-white shadow-md text-[15px]" style={{ background: CONFETTI[i % CONFETTI.length] }}><RichText text={w} /></li>)}</ul>
              </div>
            )}
          </div>
      </section>
      <AudioDock variant="candy" />
    </div>
  );
}
