import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AudioDock, useCardAudio } from '../shared/audio';
import { RichText, isSafeUrl } from '../shared/RichText';
import { sfx } from '../shared/sfx';
import { Ambient } from './Ambient';
import { Moments } from '../shared/Moments';
import { bouquetById } from './bouquets';
import { SAMPLE_PHOTOS, type BirthdayBouquetContent } from './content';

type Step = 'gate' | 'bouquet' | 'letter' | 'photos' | 'wish';
const GOLD_BTN = { background: 'linear-gradient(180deg,#F8E2A0,#D9A441)', boxShadow: '0 10px 30px rgba(0,0,0,.35)', color: '#2A1A0C' } as const;
const INK = '#3A2417', ROSE = '#9A2E4A';

function Letters({ text, className, delay = 0, style }: { text: string; className?: string; delay?: number; style?: React.CSSProperties }) {
  let n = 0;
  return (
    <span className={className} style={style} aria-label={text}>
      {text.split(' ').map((word, w, all) => (
        <span key={w} aria-hidden className="inline-block whitespace-nowrap">
          {Array.from(word).map((ch, i) => (
            <motion.span key={i} className="inline-block" initial={{ opacity: 0, y: 18, filter: 'blur(6px)' }} animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }} transition={{ delay: delay + n++ * 0.045, duration: 0.7, ease: 'easeOut' }}>{ch}</motion.span>
          ))}
          {w < all.length - 1 ? '\u00A0' : ''}
        </span>
      ))}
    </span>
  );
}

export default function BirthdayBouquet({ content }: { content: BirthdayBouquetContent }) {
  const audio = useCardAudio();
  const b = bouquetById(content.bouquet);
  const own = (content.photos || []).filter((p) => isSafeUrl(p.url));
  const isSample = typeof window !== 'undefined' && window.location.pathname.startsWith('/demo/');
  const photos = own.length || !isSample ? own : SAMPLE_PHOTOS;
  const [step, setStep] = useState<Step>('gate');
  const [burst, setBurst] = useState(0);
  const [wished, setWished] = useState(false);
  const [view, setView] = useState({ w: 0, h: 0, vw: 0, vh: 0 });
  const wrap = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = wrap.current; if (!el) return;
    const fit = () => {
      const vw = el.clientWidth, vh = el.clientHeight;
      const w = Math.min(Math.max(vw, (vh * 16) / 9), vw * 1.5);
      setView({ w, h: (w * 9) / 16, vw, vh });
    };
    fit(); const ro = new ResizeObserver(fit); ro.observe(el); return () => ro.disconnect();
  }, []);
  const left = (view.vw - view.w) / 2, top = (view.vh - view.h) / 2;
  const mask = view.h < view.vh - 4 ? 'linear-gradient(to bottom, transparent, #000 14%, #000 86%, transparent)' : undefined;

  const open = () => {
    audio.start();
    sfx.chime(); setStep('bouquet'); window.setTimeout(() => { setBurst((n) => n + 1); sfx.pop(); }, 900);
  };
  const next = () => setStep((s) => (s === 'bouquet' ? 'letter' : s === 'letter' ? (photos.length ? 'photos' : 'wish') : 'wish'));
  const nextLabel = step === 'bouquet' ? 'Read your letter' : step === 'letter' ? (photos.length ? 'See the moments' : 'Make a wish') : 'Make a wish';
  const replay = () => { setWished(false); setStep('bouquet'); setBurst((n) => n + 1); };
  const wish = () => { if (wished) return; setWished(true); sfx.chime(); window.setTimeout(() => { sfx.pop(); setBurst((n) => n + 1); }, 700); };
  const started = step !== 'gate';

  return (
    <div ref={wrap} className="relative w-full h-screen h-[100dvh] overflow-hidden select-none" style={{ background: '#2A1E1B', containerType: 'inline-size' }}>
      <img src={b.image} alt="" aria-hidden className="absolute inset-0 w-full h-full object-cover scale-125 pointer-events-none" style={{ filter: 'blur(40px) brightness(.8) saturate(1.1)' }} />

      {/* the bouquet: comes into focus, then breathes slowly */}
      <motion.div className="absolute" style={{ left, top, width: view.w, height: view.h, WebkitMaskImage: mask, maskImage: mask }}
        initial={false} animate={started ? { opacity: 1, scale: 1, filter: 'blur(0px)' } : { opacity: 1, scale: 1.12, filter: 'blur(14px)' }} transition={{ duration: 2.4, ease: [0.2, 0.7, 0.2, 1] }}>
        <img src={b.image} alt="" className="absolute inset-0 w-full h-full" style={{ animation: started ? 'bb-breathe 22s ease-in-out infinite alternate' : undefined }} />
        {started && (
          <motion.div className="absolute inset-y-0 w-1/3 pointer-events-none" style={{ background: `linear-gradient(100deg, transparent, ${b.glow}88, transparent)`, mixBlendMode: 'soft-light' }}
            initial={{ x: '-40%' }} animate={{ x: '340%' }} transition={{ delay: 0.8, duration: 2.6, ease: 'easeInOut' }} />
        )}
      </motion.div>
      <style>{`@keyframes bb-breathe{from{transform:scale(1)}to{transform:scale(1.06) translateY(-1%)}}`}</style>
      <div className="absolute inset-0 pointer-events-none" style={{ background: 'radial-gradient(ellipse at 50% 55%, rgba(0,0,0,0) 55%, rgba(20,8,8,.45) 100%)' }} />
      <Ambient petals={b.petals} burst={burst} calm={step === 'letter' || step === 'photos'} />

      {/* opening */}
      <AnimatePresence>
        {step === 'gate' && (
          <motion.div key="gate" className="absolute inset-0 z-20 flex flex-col items-center justify-center text-center px-6" style={{ background: 'rgba(30,14,14,.45)', backdropFilter: 'blur(3px)' }} exit={{ opacity: 0 }} transition={{ duration: 0.9 }}>
            <p className="font-['Cormorant_Garamond'] italic text-[22px] sm:text-[26px] text-[#FFF3E4]" style={{ textShadow: '0 2px 18px rgba(0,0,0,.7)' }}>{content.kicker}</p>
            <p className="font-['Great_Vibes'] text-[#FFF3E4] leading-[1.05]" style={{ fontSize: 'clamp(46px, 19cqw, 92px)', textShadow: '0 3px 26px rgba(0,0,0,.7)' }}>{content.recipient}</p>
            <p className="font-['Cormorant_Garamond'] text-[17px] text-[#FFF3E4]/85">from {content.sender}</p>
            <button onClick={open} className="mt-8 rounded-full px-8 py-3 text-[15px] font-semibold" style={GOLD_BTN}>{content.startLabel}</button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* the headline writes itself over the bouquet */}
      {step === 'bouquet' && <div className="absolute inset-x-0 top-0 h-[34%] pointer-events-none z-[6]" style={{ background: 'linear-gradient(180deg, rgba(30,14,14,.62), rgba(30,14,14,0))' }} />}
      {step === 'bouquet' && (
        <div className="absolute left-0 right-0 top-[3.5%] pl-5 pr-16 text-center pointer-events-none z-10" style={{ textShadow: '0 2px 4px rgba(40,18,18,.55), 0 4px 28px rgba(40,18,18,.65)' }}>
          <Letters text={content.headline} delay={1.2} className="font-['Great_Vibes'] text-[#FFF6EC] leading-[1.08]" style={{ fontSize: 'clamp(34px, 13cqw, 68px)' }} />
          <div><Letters text={content.recipient} delay={1.2 + content.headline.length * 0.045 + 0.2} className="font-['Cormorant_Garamond'] italic text-[#FFF6EC]" style={{ fontSize: 'clamp(20px, 6.5cqw, 30px)' }} /></div>
        </div>
      )}

      {started && step !== 'wish' && (
        <div className="absolute inset-x-0 bottom-[6%] z-30 flex justify-center pointer-events-none">
          <motion.button key={`n-${step}`} onClick={next} className="pointer-events-auto rounded-full px-7 py-3 text-[15px] font-semibold whitespace-nowrap" style={GOLD_BTN}
            initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: step === 'bouquet' ? 4.2 : 0.4 }}>{nextLabel}</motion.button>
        </div>
      )}

      {/* the letter, on paper */}
      <AnimatePresence>
        {step === 'letter' && (
          <motion.div key="letter" className="absolute inset-0 z-20 overflow-y-auto overscroll-contain pb-28" style={{ background: 'rgba(24,10,10,.5)', backdropFilter: 'blur(4px)' }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.7 }}>
            <div className="min-h-full px-3 sm:px-6 py-8 sm:py-12 flex items-start sm:items-center justify-center">
              <motion.div className="w-full max-w-[600px] rounded-[3px] px-7 py-10 sm:px-12 sm:py-12" style={{ backgroundImage: 'url(/papers/aged-paper.jpg)', backgroundSize: 'cover', backgroundPosition: 'center', boxShadow: '0 40px 90px rgba(0,0,0,.55), 0 0 60px rgba(255,225,170,.15)' }}
                initial={{ opacity: 0, y: 120, scale: 0.7, rotate: -2 }} animate={{ opacity: 1, y: 0, scale: 1, rotate: 0 }} transition={{ delay: 0.1, duration: 1, ease: [0.2, 0.7, 0.2, 1] }}>
                <p className="font-['Great_Vibes'] text-[44px] leading-[1.1]" style={{ color: ROSE }}>{content.greeting}</p>
                <div className="mt-4 space-y-4 font-['Cormorant_Garamond'] text-[21px] sm:text-[23px] leading-[1.6]" style={{ color: INK }}>
                  {(content.paragraphs || []).filter(Boolean).map((p, i) => <motion.p key={i} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.8 + i * 0.4, duration: 0.8 }}><RichText text={p} /></motion.p>)}
                </div>
                <p className="font-['Cormorant_Garamond'] italic text-[20px] mt-7" style={{ color: 'rgba(58,36,23,.75)' }}>{content.closing}</p>
                <p className="font-['Great_Vibes'] text-[40px] leading-tight" style={{ color: ROSE }}>{content.signature}</p>
              </motion.div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* the photos drop onto the screen one by one */}
      <AnimatePresence>{step === 'photos' && <Moments key="photos" title={content.photosTitle} photos={photos} />}</AnimatePresence>

      {/* the wish */}
      <AnimatePresence>
        {step === 'wish' && (
          <motion.div key="wish" className="absolute inset-0 z-20 flex flex-col items-center justify-center text-center px-6" style={{ background: 'rgba(18,8,12,.62)', backdropFilter: 'blur(5px)' }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.8 }}>
            {!wished ? (
              <>
                <p className="font-['Cormorant_Garamond'] italic text-[26px] sm:text-[32px] text-[#FFF3E4] mb-10">{content.wishLine}</p>
                <button onClick={wish} aria-label="Make your wish" className="relative grid place-items-center w-28 h-28 rounded-full">
                  <motion.span className="absolute inset-0 rounded-full" style={{ background: 'radial-gradient(circle, rgba(255,236,170,.95) 0%, rgba(246,201,110,.45) 45%, transparent 70%)' }} animate={{ scale: [0.85, 1.25, 0.85], opacity: [0.7, 1, 0.7] }} transition={{ duration: 2.4, repeat: Infinity }} />
                  <span className="relative w-5 h-5 rounded-full bg-white" style={{ boxShadow: '0 0 30px 10px rgba(255,230,160,.9)' }} />
                </button>
                <p className="font-['Cormorant_Garamond'] text-[16px] text-[#FFF3E4]/75 mt-8">Tap the light when you are ready</p>
              </>
            ) : (
              <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.6, duration: 1 }}>
                <p className="font-['Great_Vibes'] text-[#FFF6EC] leading-[1.05]" style={{ fontSize: 'clamp(40px, 16cqw, 90px)', textShadow: '0 3px 26px rgba(0,0,0,.6)' }}>{content.headline}</p>
                <p className="font-['Cormorant_Garamond'] italic text-[#FFF6EC] text-[30px] sm:text-[38px]">{content.recipient}</p>
                <p className="font-['Cormorant_Garamond'] text-[#FFF3E4]/85 text-[20px] mt-4">{content.finalLine}</p>
                <button onClick={replay} className="mt-10 text-[13px] font-semibold text-[#F6D98B] underline underline-offset-4">Watch it again</button>
              </motion.div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      <AudioDock variant="gold" />
    </div>
  );
}
