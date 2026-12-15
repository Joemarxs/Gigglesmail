import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AudioDock, useCardAudio } from '../shared/audio';
import { RichText } from '../shared/RichText';
import type { TreasureChestContent } from './content';

type Phase = 'beach' | 'map' | 'dig' | 'hole' | 'chest' | 'unlocking' | 'open' | 'treasure' | 'scroll' | 'letter';
const SRC = '/treasure/';
const ITEMS = ['t_coin', 't_pearls', 't_ruby', 't_emerald', 't_ring', 't_goblet'];
const SPOTS = { mapX: [43.5, 60.4], sandX: [45.8, 58], hole: [48.5, 64], lock: [61.7, 62.5], mouth: [48.5, 44] } as const;
const FADE = 'linear-gradient(to right,transparent,#000 7%,#000 93%,transparent),linear-gradient(to bottom,transparent,#000 9%,#000 91%,transparent)';
const maskStyle = { WebkitMaskImage: FADE, maskImage: FADE, WebkitMaskComposite: 'source-in', maskComposite: 'intersect' } as any; // eslint-disable-line
const SAND = ['#E6D3AE', '#CDB48A', '#B89C72', '#F1E3C4'];

/** The photos are 16:9. On a phone the frame is wider than the screen so the subject stays big. */
function Frame({ children, bg, origin = '50% 50%', scale = 1, dur = 1.2, shake = 0 }: { children: ReactNode; bg: string; origin?: string; scale?: number; dur?: number; shake?: number }) {
  return (
    <div className="absolute inset-0 overflow-hidden flex items-center justify-center" style={{ background: bg }}>
      <motion.div className="relative shrink-0" style={{ width: 'min(125vw, 177.7dvh)', aspectRatio: '16 / 9', transformOrigin: origin }}
        animate={{ scale, x: shake ? [0, -shake, shake, -shake / 2, 0] : 0 }} transition={{ scale: { duration: dur, ease: [0.4, 0, 0.2, 1] }, x: { duration: 0.35 } }}>
        {children}
      </motion.div>
    </div>
  );
}
const Photo = ({ name, opacity = 1, dur = 0.9, className = '' }: { name: string; opacity?: number; dur?: number; className?: string }) => (
  <motion.img src={`${SRC}${name}.webp`} alt="" draggable={false} className={`absolute inset-0 w-full h-full select-none pointer-events-none ${className}`} style={maskStyle} initial={false} animate={{ opacity }} transition={{ duration: dur }} />
);
const at = (p: readonly number[], size: number) => ({ left: `${p[0]}%`, top: `${p[1]}%`, width: `${size}%`, aspectRatio: '1 / 1', transform: 'translate(-50%,-50%)' });

export default function TreasureChest({ content }: { content: TreasureChestContent }) {
  const audio = useCardAudio();
  const [phase, setPhase] = useState<Phase>('beach');
  const [dug, setDug] = useState(0);
  const [burst, setBurst] = useState(0);
  const [lockOpen, setLockOpen] = useState(false);
  const [shown, setShown] = useState<'closed' | 'unlocked' | 'open' | 'full'>('closed');
  const [step, setStep] = useState(-1);
  const [zoom, setZoom] = useState(1);
  const [xHot, setXHot] = useState(false);
  const timers = useRef<number[]>([]);
  const treasures = (content.treasures || []).filter(Boolean).slice(0, 6);
  const lines = treasures.length ? treasures : ['A treasure just for you'];
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const later = (fn: () => void, ms: number) => { timers.current.push(window.setTimeout(fn, ms)); };

  const toMap = () => { if (phase !== 'beach') return; audio.start(); setPhase('map'); later(() => setXHot(true), 1700); };
  const toDig = () => { if (phase !== 'map' || !xHot) return; setZoom(3.2); later(() => { setPhase('dig'); setZoom(1); }, 1100); };
  const dig = () => {
    if (phase !== 'dig') return;
    if (navigator.vibrate) navigator.vibrate(12);
    setBurst((b) => b + 1);
    const n = dug + 1; setDug(n);
    if (n >= 3) { later(() => setPhase('hole'), 450); later(() => { setZoom(1.9); }, 2300); later(() => { setPhase('chest'); setZoom(1); }, 3500); }
  };
  const unlock = () => {
    if (phase !== 'chest') return;
    setPhase('unlocking'); setZoom(1.7);
    later(() => { setShown('unlocked'); setLockOpen(true); }, 1000);
    later(() => setZoom(1), 1900);
    later(() => { setShown('open'); setPhase('open'); setBurst((b) => b + 1); }, 2900);
    later(() => setShown('full'), 3700);
    later(() => { setPhase('treasure'); setStep(0); }, 5200);
  };
  useEffect(() => {
    if (phase !== 'treasure' || step < 0) return;
    if (step >= lines.length) { setPhase('scroll'); return; }
    const id = window.setTimeout(() => setStep((x) => x + 1), 2600); return () => clearTimeout(id);
  }, [phase, step, lines.length]);

  const bgBeach = '#8d7459', bgMap = '#5d4936', bgSand = '#b6a794', bgChest = '#55493e';
  const hint = phase === 'beach' ? content.sealHint : phase === 'map' && xHot ? 'tap the X' : phase === 'dig' ? (dug === 0 ? 'tap the sand to dig' : 'keep digging…') : phase === 'chest' ? 'tap the lock' : '';
  const glow = (phase === 'open' || phase === 'treasure' || phase === 'scroll');

  return (
    <div className="tpl-treasure relative w-full h-screen h-[100dvh] overflow-hidden" style={{ background: '#1d150e' }}>
      <AnimatePresence>
        {phase === 'beach' && (
          <motion.div key="beach" className="absolute inset-0" exit={{ opacity: 0 }} transition={{ duration: 1 }}>
            <motion.img src={`${SRC}beach.webp`} alt="A quiet beach at sunset" draggable={false} className="absolute inset-0 w-full h-full object-cover select-none" style={{ objectPosition: '58% 50%', transformOrigin: '60% 45%' }}
              animate={{ scale: [1, 1.1] }} transition={{ duration: 18, ease: 'linear' }} />
            <div className="absolute inset-0" style={{ background: 'linear-gradient(180deg,rgba(40,20,5,.45),transparent 38%,transparent 60%,rgba(40,20,5,.5))' }} />
            <button type="button" onClick={toMap} aria-label="Start the treasure hunt" className="absolute inset-0 w-full" />
            <div className="absolute top-12 inset-x-0 text-center px-6 pointer-events-none">
              <p className="font-hand text-2xl text-[#FFF2D0]" style={{ textShadow: '0 2px 10px rgba(0,0,0,.5)' }}>from {content.sender}</p>
              <h1 className="font-['Great_Vibes'] text-5xl leading-none mt-1 text-white" style={{ textShadow: '0 3px 14px rgba(0,0,0,.55)' }}>{content.title}</h1>
            </div>
          </motion.div>
        )}
        {phase === 'map' && (
          <motion.div key="map" className="absolute inset-0" exit={{ opacity: 0 }} transition={{ duration: 0.9 }}>
            <Frame bg={bgMap} origin={`${SPOTS.mapX[0]}% ${SPOTS.mapX[1]}%`} scale={zoom} dur={1.1}>
              <motion.div className="absolute inset-0" initial={{ clipPath: 'inset(0 100% 0 0)' }} animate={{ clipPath: 'inset(0 0% 0 0)' }} transition={{ duration: 1.5, ease: 'easeInOut' }}>
                <Photo name="map" />
              </motion.div>
              {xHot && (
                <button type="button" onClick={toDig} aria-label="Dig at the X" className="absolute" style={at(SPOTS.mapX, 9)}>
                  <motion.span className="absolute inset-0 rounded-full border-[3px] border-[#FFE9B0]" animate={{ scale: [0.7, 1.5], opacity: [0.95, 0] }} transition={{ duration: 1.6, repeat: Infinity }} />
                  <motion.span className="absolute inset-[30%] rounded-full bg-[#FFE9B0]/50" animate={{ opacity: [0.3, 0.8, 0.3] }} transition={{ duration: 1.6, repeat: Infinity }} />
                </button>
              )}
            </Frame>
          </motion.div>
        )}
        {(phase === 'dig' || phase === 'hole') && (
          <motion.div key="dig" className="absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.9 }}>
            <Frame bg={bgSand} origin={`${SPOTS.hole[0]}% ${SPOTS.hole[1]}%`} scale={phase === 'hole' ? zoom : 1} dur={1.2} shake={burst && dug < 3 ? 5 : 0}>
              <Photo name="sandx" />
              <Photo name="hole" opacity={dug >= 3 ? 1 : 0} dur={0.7} />
              {phase === 'dig' && <button type="button" onClick={dig} aria-label="Dig" className="absolute" style={at(SPOTS.sandX, 38)} />}
              {burst > 0 && (
                <div key={burst} className="absolute pointer-events-none" style={{ left: `${dug >= 3 ? SPOTS.hole[0] : SPOTS.sandX[0]}%`, top: `${dug >= 3 ? SPOTS.hole[1] : SPOTS.sandX[1]}%` }}>
                  {Array.from({ length: 26 }, (_, i) => {
                    const a = (-Math.PI * (0.15 + 0.7 * ((i * 37) % 100) / 100)); const r = 50 + ((i * 53) % 90);
                    return <motion.span key={i} className="absolute rounded-full" style={{ width: 4 + (i % 4) * 2, height: 4 + (i % 4) * 2, background: SAND[i % 4] }}
                      initial={{ x: 0, y: 0, opacity: 1 }} animate={{ x: Math.cos(a) * r * 1.7, y: [0, Math.sin(a) * r * 1.4, 40], opacity: [1, 1, 0] }} transition={{ duration: 1, ease: 'easeOut' }} />;
                  })}
                </div>
              )}
              {phase === 'hole' && (
                <>
                  <div className="absolute pointer-events-none" style={at(SPOTS.hole, 60)}><motion.div className="w-full h-full rounded-full" style={{ background: 'radial-gradient(circle,rgba(255,226,140,.95),rgba(255,190,70,.5) 40%,transparent 70%)', mixBlendMode: 'screen' }}
                    initial={{ opacity: 0, scale: 0.2 }} animate={{ opacity: [0, 1, 0.8], scale: [0.2, 1.1, 1.3] }} transition={{ duration: 2.4, delay: 0.5 }} /></div>
                  {Array.from({ length: 14 }, (_, i) => (
                    <motion.span key={i} className="absolute w-2 h-2 rounded-full bg-[#FFE9A0] pointer-events-none" style={{ left: `${SPOTS.hole[0] - 6 + (i * 7) % 12}%`, top: `${SPOTS.hole[1] - 2}%`, boxShadow: '0 0 10px 3px #FFD25E' }}
                      initial={{ y: 0, opacity: 0 }} animate={{ y: -120 - (i % 5) * 40, opacity: [0, 1, 0] }} transition={{ duration: 1.8, delay: 0.7 + i * 0.07, ease: 'easeOut' }} />
                  ))}
                </>
              )}
            </Frame>
          </motion.div>
        )}
        {['chest', 'unlocking', 'open', 'treasure', 'scroll', 'letter'].includes(phase) && (
          <motion.div key="chest" className="absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 1 }}>
            <Frame bg={bgChest} origin={`${SPOTS.lock[0]}% ${SPOTS.lock[1]}%`} scale={phase === 'unlocking' ? zoom : 1} dur={0.9}>
              <Photo name="closed" opacity={shown === 'closed' ? 1 : 0} dur={0.5} />
              <Photo name="unlocked" opacity={shown === 'unlocked' ? 1 : 0} dur={0.4} />
              <Photo name="open" opacity={shown === 'open' ? 1 : 0} dur={0.5} />
              <Photo name="full" opacity={shown === 'full' ? 1 : 0} dur={1.3} />
              {phase === 'chest' && (
                <button type="button" onClick={unlock} aria-label="Unlock the chest" className="absolute z-20" style={at(SPOTS.lock, 14)}>
                  <motion.span className="absolute inset-0 rounded-full border-[3px] border-[#FFE9B0]" animate={{ scale: [0.7, 1.4], opacity: [0.95, 0] }} transition={{ duration: 1.6, repeat: Infinity }} />
                </button>
              )}
                            {glow && (
                <div className="absolute pointer-events-none" style={at(SPOTS.mouth, 70)}><motion.div className="w-full h-full rounded-full" style={{ background: 'radial-gradient(circle,rgba(255,226,140,.85),rgba(255,190,70,.35) 40%,transparent 68%)', mixBlendMode: 'screen' }}
                  initial={{ opacity: 0 }} animate={{ opacity: [0, 1, 0.5], scale: [0.6, 1.1, 1] }} transition={{ duration: 2.2 }} /></div>
              )}
              {burst > 0 && phase === 'open' && (
                <div key={burst} className="absolute pointer-events-none" style={{ left: `${SPOTS.mouth[0]}%`, top: `${SPOTS.mouth[1]}%` }}>
                  {Array.from({ length: 22 }, (_, i) => (
                    <motion.img key={i} src={`${SRC}t_coin.webp`} alt="" className="absolute" style={{ width: 22 + (i % 3) * 8, marginLeft: -14 }}
                      initial={{ x: 0, y: 0, opacity: 1, rotate: 0 }} animate={{ x: (((i * 41) % 100) - 50) * 4, y: [0, -140 - ((i * 29) % 120), 80], opacity: [1, 1, 0], rotate: 360 + i * 40 }} transition={{ duration: 1.9, delay: i * 0.03, ease: 'easeOut' }} />
                  ))}
                </div>
              )}
              {/* each treasure rises out of the chest and shows its line */}
              <AnimatePresence mode="wait">
                {phase === 'treasure' && step >= 0 && step < lines.length && (
                  <motion.img key={step} src={`${SRC}${ITEMS[step % ITEMS.length]}.webp`} alt="" draggable={false} className="absolute pointer-events-none"
                    style={{ left: `${SPOTS.mouth[0]}%`, width: '19%', x: '-50%', filter: 'drop-shadow(0 10px 18px rgba(0,0,0,.55)) drop-shadow(0 0 22px rgba(255,210,100,.7))' }}
                    initial={{ top: `${SPOTS.mouth[1] + 8}%`, opacity: 0, scale: 0.3, rotate: -20 }} animate={{ top: '8%', opacity: 1, scale: 1, rotate: [-8, 6, -4] }} exit={{ opacity: 0, scale: 0.6, top: `${SPOTS.mouth[1]}%` }} transition={{ duration: 1, ease: [0.2, 0.8, 0.3, 1] }} />
                )}
                {(phase === 'scroll' || phase === 'letter') && (
                  <motion.img key="scroll" src={`${SRC}t_scroll.webp`} alt="" draggable={false} className="absolute pointer-events-none"
                    style={{ left: `${SPOTS.mouth[0]}%`, width: '15%', x: '-50%', filter: 'drop-shadow(0 12px 20px rgba(0,0,0,.55)) drop-shadow(0 0 26px rgba(255,210,100,.8))' }}
                    initial={{ top: `${SPOTS.mouth[1] + 8}%`, opacity: 0, scale: 0.3 }} animate={{ top: '5%', opacity: 1, scale: 1.25 }} transition={{ duration: 1.3, ease: [0.2, 0.8, 0.3, 1] }} />
                )}
              </AnimatePresence>
            </Frame>
          </motion.div>
        )}
      </AnimatePresence>

      {hint && <motion.p key={hint} className="absolute bottom-10 inset-x-0 text-center font-['Great_Vibes'] text-3xl z-20 px-6 pointer-events-none text-[#FFF2D0]" style={{ textShadow: '0 2px 10px rgba(0,0,0,.6)' }} initial={{ opacity: 0 }} animate={{ opacity: [0.5, 1, 0.5] }} transition={{ duration: 2.2, repeat: Infinity }}>{hint}</motion.p>}
      <AnimatePresence mode="wait">
        {phase === 'treasure' && step >= 0 && step < lines.length && (
          <motion.p key={step} className="absolute bottom-14 inset-x-0 text-center font-['Cormorant_Garamond'] font-bold text-3xl z-20 px-8 text-[#FFE9B0]" style={{ textShadow: '0 2px 12px rgba(0,0,0,.8)' }} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.7, delay: 0.5 }}><RichText text={lines[step]} /></motion.p>
        )}
      </AnimatePresence>
      {phase === 'scroll' && (
        <motion.button type="button" onClick={() => setPhase('letter')} className="absolute bottom-12 left-1/2 -translate-x-1/2 z-20 rounded-full px-8 py-3 font-semibold text-[#3A2412] shadow-xl" style={{ background: 'linear-gradient(135deg,#FFE9B0,#E4B85A)' }} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.3 }}>Open the scroll</motion.button>
      )}
      {phase === 'letter' && (
        <motion.div className="absolute inset-0 z-30 overflow-y-auto overscroll-contain bg-[#1d150e]/80 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.8 }}>
          <div className="max-w-md mx-auto px-5 py-12">
            <motion.div initial={{ y: 200, scaleY: 0.2, opacity: 0 }} animate={{ y: 0, scaleY: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 70, damping: 14 }} style={{ transformOrigin: '50% 100%' }}
              className="relative rounded-md px-7 py-9 shadow-[0_20px_50px_rgba(0,0,0,0.5)] border border-[#C9A96E]" >
              <div className="absolute inset-0 rounded-md" style={{ background: 'linear-gradient(135deg,#F7E7C2,#EBD3A0 60%,#E0C48C)' }} />
              <div className="relative">
                <p className="font-['Great_Vibes'] text-4xl text-[#6B3A18]">{content.scrollTitle}</p>
                <div className="mt-4 space-y-4 font-['Cormorant_Garamond'] text-[21px] leading-[1.5] text-[#3E2A18]">
                  {content.paragraphs.filter(Boolean).map((p, i) => <p key={i}><RichText text={p} strongClassName="font-bold" /></p>)}
                </div>
                <p className="font-['Cormorant_Garamond'] italic text-xl text-[#6B4A2C] mt-6">{content.closing}</p>
                <p className="font-['Great_Vibes'] text-4xl text-[#6B3A18] mt-1">{content.signature}</p>
              </div>
            </motion.div>
            {treasures.length > 0 && (
              <div className="mt-12">
                <h2 className="font-['Great_Vibes'] text-4xl text-center text-[#FFE9B0] mb-5">{content.treasuresTitle}</h2>
                <ul className="space-y-3">
                  {treasures.map((t, i) => (
                    <motion.li key={i} initial={{ opacity: 0, x: i % 2 ? 40 : -40 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }} transition={{ duration: 0.6 }}
                      className="flex items-center gap-3 rounded-lg border border-[#C9A96E]/60 bg-[#3a2a1a]/80 px-4 py-3 text-[#FFEFC8] font-['Cormorant_Garamond'] text-xl">
                      <span className="w-7 h-7 rounded-full grid place-items-center shrink-0" style={{ background: ['#E9B63A', '#E0457A', '#3E9BD9', '#5BC19A'][i % 4] }} aria-hidden>◆</span>
                      <RichText text={t} />
                    </motion.li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </motion.div>
      )}
      <AudioDock variant="candy" />
    </div>
  );
}
