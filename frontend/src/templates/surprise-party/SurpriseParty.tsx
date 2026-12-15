import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AudioDock, useCardAudio } from '../shared/audio';
import { RichText, isSafeUrl } from '../shared/RichText';
import { Moments } from '../shared/Moments';
import { sfx } from '../shared/sfx';
import { Ambient } from '../birthday-bouquet/Ambient';
import { SAMPLE_PHOTOS, type SurprisePartyContent } from './content';

const BASE = '/films/party';
// positions in the 16:9 picture (fractions of width and height)
const SWITCH = { x: 0.026, y: 0.286 };
const CAKE = { x: 0.5, y: 0.5 };
const GIFTS = { letter: { x: 0.285, y: 0.72 }, photos: { x: 0.8, y: 0.765 }, surprise: { x: 0.8, y: 0.645 } } as const;
type Phase = 'dark' | 'lit' | 'out';
type Panel = null | 'letter' | 'photos' | 'surprise';
const GOLD_BTN = { background: 'linear-gradient(180deg,#FFE9A8,#F2B544)', boxShadow: '0 10px 30px rgba(0,0,0,.4)', color: '#2A1A0C' } as const;
const CONFETTI = ['#FF5C8A', '#FFC93C', '#4FC3F7', '#7ED957', '#B388FF'];
const INK = '#3A2417', RED = '#B02A4A';

export default function SurpriseParty({ content }: { content: SurprisePartyContent }) {
  const audio = useCardAudio();
  const own = (content.photos || []).filter((p) => isSafeUrl(p.url));
  const isSample = typeof window !== 'undefined' && window.location.pathname.startsWith('/demo/');
  const photos = own.length || !isSample ? own : SAMPLE_PHOTOS;
  const [phase, setPhase] = useState<Phase>('dark');
  const [panel, setPanel] = useState<Panel>(null);
  const [opened, setOpened] = useState<Record<string, boolean>>({});
  const [burst, setBurst] = useState(0);
  const [started, setStarted] = useState(false);
  const [giftsReady, setGiftsReady] = useState(false);
  const [view, setView] = useState({ w: 0, h: 0, vw: 0, vh: 0 });
  const wrap = useRef<HTMLDivElement>(null);
  const stopMic = useRef<() => void>(() => {});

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
  const mask = view.h < view.vh - 4 ? 'linear-gradient(to bottom, transparent, #000 12%, #000 88%, transparent)' : undefined;

  const flip = () => {
    if (phase !== 'dark') return;
    setStarted(true); audio.start();
    sfx.tap(); window.setTimeout(() => { sfx.pop(); setBurst((n) => n + 1); sfx.chime(); }, 150);
    setPhase('lit');
  };
  const blow = () => {
    if (phase !== 'lit') return;
    stopMic.current(); sfx.pop(); setPhase('out');
    window.setTimeout(() => { sfx.chime(); setBurst((n) => n + 1); }, 500);
    window.setTimeout(() => setGiftsReady(true), 2200);
  };
  // listen for a real blow, once the candles are lit
  useEffect(() => {
    if (phase !== 'lit') return;
    let stop = false, ctx: AudioContext | null = null, stream: MediaStream | null = null, raf = 0;
    const cleanup = () => { stop = true; cancelAnimationFrame(raf); stream?.getTracks().forEach((t) => t.stop()); ctx?.close().catch(() => {}); };
    stopMic.current = cleanup;
    const timer = window.setTimeout(async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
        if (stop) { stream.getTracks().forEach((t) => t.stop()); return; }
        ctx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
        const an = ctx.createAnalyser(); an.fftSize = 512; ctx.createMediaStreamSource(stream).connect(an);
        const buf = new Float32Array(an.fftSize); let base = 0, n = 0, loud = 0; const t0 = performance.now();
        const tick = () => {
          if (stop) return;
          an.getFloatTimeDomainData(buf); let s = 0; for (const v of buf) s += v * v; const rms = Math.sqrt(s / buf.length);
          if (performance.now() - t0 < 700) { base = (base * n + rms) / (n + 1); n++; }
          else { loud = rms > base * 3 + 0.09 ? loud + 1 : 0; if (loud >= 18) { blow(); return; } }
          raf = requestAnimationFrame(tick);
        };
        tick();
      } catch { /* no microphone: tapping the cake works */ }
    }, 1400);
    return () => { window.clearTimeout(timer); cleanup(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  const open = (p: Exclude<Panel, null>) => { setPanel(p); setOpened((o) => ({ ...o, [p]: true })); sfx.chime(); if (p === 'surprise') window.setTimeout(() => { sfx.pop(); setBurst((n) => n + 1); }, 500); };
  const gifts = ([['letter', content.letterLabel], ...(photos.length ? [['photos', content.photosLabel]] : []), ['surprise', content.surpriseLabel]] as [Exclude<Panel, null>, string][]);
  const litNow = phase !== 'dark';

  return (
    <div ref={wrap} className="relative w-full h-screen h-[100dvh] overflow-hidden select-none" style={{ background: '#0A0C12', containerType: 'inline-size' }}>
      <img src={`${BASE}/dark.jpg`} alt="" aria-hidden className="absolute inset-0 w-full h-full object-cover scale-125 pointer-events-none" style={{ filter: 'blur(40px) brightness(.8)' }} />
      <motion.img src={`${BASE}/lit.jpg`} alt="" aria-hidden className="absolute inset-0 w-full h-full object-cover scale-125 pointer-events-none" style={{ filter: 'blur(40px) brightness(.8) saturate(1.1)' }} initial={false} animate={{ opacity: litNow ? 1 : 0 }} transition={{ duration: 0.5 }} />

      <div className="absolute" style={{ left, top, width: view.w, height: view.h, WebkitMaskImage: mask, maskImage: mask, containerType: 'inline-size' }}>
        <img src={`${BASE}/dark.jpg`} alt="" className="absolute inset-0 w-full h-full" />
        <motion.img src={`${BASE}/lit.jpg`} alt="" className="absolute inset-0 w-full h-full" initial={false} animate={{ opacity: litNow ? [0, 1, 0.55, 1] : 0 }} transition={{ duration: 0.55, times: [0, 0.3, 0.5, 1] }} />
        <motion.img src={`${BASE}/out.jpg`} alt="" className="absolute inset-0 w-full h-full" initial={false} animate={{ opacity: phase === 'out' ? 1 : 0 }} transition={{ duration: 0.45 }} />
        {/* the banner reads from the flags */}
        <motion.svg className="absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 2576 1449" initial={false} animate={{ opacity: litNow ? 1 : 0 }} transition={{ delay: 0.5, duration: 0.8 }} aria-hidden>
          <defs><path id="banner-path" d="M 880 378 Q 1310 585 1750 368" /></defs>
          <text fontFamily="'Cormorant Garamond', serif" fontWeight="700" fontSize="76" fill="#7A3B2E" letterSpacing="6"><textPath href="#banner-path" startOffset="50%" textAnchor="middle">{content.bannerText}</textPath></text>
        </motion.svg>
        {phase === 'dark' && (
          <button type="button" onClick={flip} aria-label={content.switchLabel} className="absolute z-10 grid place-items-center rounded-full cursor-pointer" style={{ left: `${SWITCH.x * 100}%`, top: `${SWITCH.y * 100}%`, width: 70, height: 70, marginLeft: -35, marginTop: -35 }}>
            <motion.span className="absolute inset-0 rounded-full border-2 border-[#FFE9A8]" animate={{ opacity: [0.2, 1, 0.2], scale: [0.7, 1.2, 0.7] }} transition={{ duration: 1.8, repeat: Infinity }} />
          </button>
        )}
        {phase === 'lit' && (
          <button type="button" onClick={blow} aria-label="Blow out the candles" className="absolute z-10 rounded-full cursor-pointer" style={{ left: `${CAKE.x * 100}%`, top: `${CAKE.y * 100}%`, width: '15%', aspectRatio: '1', transform: 'translate(-50%,-55%)' }} />
        )}
        {giftsReady && !panel && gifts.map(([k, label]) => {
          const g = GIFTS[k];
          return (
            <button key={k} type="button" onClick={() => open(k)} aria-label={label} className="absolute z-10 grid place-items-center rounded-full cursor-pointer" style={{ left: `${g.x * 100}%`, top: `${g.y * 100}%`, width: 76, height: 76, marginLeft: -38, marginTop: -38 }}>
              {!opened[k] && <motion.span className="absolute inset-0 rounded-full border-2 border-[#FFE9A8]" animate={{ opacity: [0.2, 0.95, 0.2], scale: [0.7, 1.25, 0.7] }} transition={{ duration: 2, repeat: Infinity }} />}
              {opened[k] && <span className="text-[#FFF3CF] text-lg" style={{ textShadow: '0 1px 8px #000' }} aria-hidden>✓</span>}
            </button>
          );
        })}
      </div>
      <div className="absolute inset-0 pointer-events-none" style={{ background: 'radial-gradient(ellipse at 50% 55%, rgba(0,0,0,0) 55%, rgba(0,0,0,.45) 100%)' }} />
      <Ambient petals={CONFETTI} burst={burst} calm />

      <AnimatePresence>
        {phase === 'dark' && (
          <motion.div key="gate" className="absolute inset-0 z-20 flex flex-col items-center justify-between text-center px-6 py-[7%] pointer-events-none" exit={{ opacity: 0 }} transition={{ duration: 0.5 }}>
            <div>
              <p className="font-['Cormorant_Garamond'] italic text-[#E9F0FF]" style={{ fontSize: 'clamp(18px, 6cqw, 26px)', textShadow: '0 2px 18px rgba(0,0,0,.9)' }}>{content.kicker}</p>
              <p className="font-['Great_Vibes'] text-[#F4F7FF] leading-[1.05]" style={{ fontSize: 'clamp(46px, 19cqw, 92px)', textShadow: '0 3px 26px rgba(0,0,0,.9)' }}>{content.recipient}</p>
              <p className="font-['Cormorant_Garamond'] text-[17px] text-[#E9F0FF]/80">from {content.sender}</p>
            </div>
            <button onClick={flip} className="pointer-events-auto rounded-full px-8 py-3 text-[15px] font-semibold whitespace-nowrap" style={GOLD_BTN}>{content.switchLabel}</button>
          </motion.div>
        )}
        {phase === 'lit' && (
          <motion.div key="wish" className="absolute inset-x-0 top-[6%] z-20 px-6 text-center pointer-events-none" initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ delay: 1, duration: 0.8 }}>
            <p className="font-['Great_Vibes'] text-[#FFF6EC] leading-[1.05]" style={{ fontSize: 'clamp(40px, 14cqw, 76px)', textShadow: '0 3px 22px rgba(0,0,0,.85)' }}>{content.wishLine}</p>
            <p className="font-['Cormorant_Garamond'] italic text-[#FFF6EC]/90 text-[18px] mt-1" style={{ textShadow: '0 2px 14px rgba(0,0,0,.9)' }}>{content.blowHint}</p>
          </motion.div>
        )}
        {phase === 'out' && !panel && (
          <motion.div key="title" className="absolute inset-x-0 top-[5%] z-10 px-6 text-center pointer-events-none" initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ delay: 0.6, duration: 1 }}>
            <p className="font-['Cormorant_Garamond'] italic text-[#FFF6EC] text-[20px]" style={{ textShadow: '0 2px 14px rgba(0,0,0,.9)' }}>Happy birthday</p>
            <p className="font-['Great_Vibes'] text-[#FFF6EC] leading-[1.05]" style={{ fontSize: 'clamp(46px, 18cqw, 88px)', textShadow: '0 3px 24px rgba(0,0,0,.9)' }}>{content.recipient}</p>
            {giftsReady && <p className="font-['Cormorant_Garamond'] italic text-[#FFE9A8] text-[18px] mt-1" style={{ textShadow: '0 2px 14px rgba(0,0,0,.9)' }}>{content.giftsHint}</p>}
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {panel === 'letter' && (
          <motion.div key="letter" className="absolute inset-0 z-20 overflow-y-auto overscroll-contain pb-24" style={{ background: 'rgba(8,10,18,.62)', backdropFilter: 'blur(4px)' }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <div className="min-h-full px-3 sm:px-6 py-8 sm:py-12 flex items-start sm:items-center justify-center">
              <motion.div className="w-full max-w-[600px] rounded-[3px] px-7 py-10 sm:px-12 sm:py-12" style={{ backgroundImage: 'url(/papers/aged-paper.jpg)', backgroundSize: 'cover', backgroundPosition: 'center', boxShadow: '0 40px 90px rgba(0,0,0,.6)' }} initial={{ opacity: 0, y: 120, scale: 0.7, rotate: -2 }} animate={{ opacity: 1, y: 0, scale: 1, rotate: 0 }} transition={{ duration: 1, ease: [0.2, 0.7, 0.2, 1] }}>
                <p className="font-['Great_Vibes'] text-[44px] leading-[1.1]" style={{ color: RED }}>{content.greeting}</p>
                <div className="mt-4 space-y-4 font-['Cormorant_Garamond'] text-[21px] sm:text-[23px] leading-[1.6]" style={{ color: INK }}>
                  {(content.paragraphs || []).filter(Boolean).map((p, i) => <motion.p key={i} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.7 + i * 0.4, duration: 0.8 }}><RichText text={p} /></motion.p>)}
                </div>
                <p className="font-['Cormorant_Garamond'] italic text-[20px] mt-7" style={{ color: 'rgba(58,36,23,.75)' }}>{content.closing}</p>
                <p className="font-['Great_Vibes'] text-[40px] leading-tight" style={{ color: RED }}>{content.signature}</p>
              </motion.div>
            </div>
          </motion.div>
        )}
        {panel === 'photos' && <Moments key="photos" title={content.photosTitle} photos={photos} />}
        {panel === 'surprise' && (
          <motion.div key="surprise" className="absolute inset-0 z-20 flex flex-col items-center justify-center text-center px-6" style={{ background: 'rgba(8,10,18,.68)', backdropFilter: 'blur(5px)' }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <motion.p className="font-['Great_Vibes'] text-[#FFF6EC] leading-[1.05]" style={{ fontSize: 'clamp(54px, 22cqw, 110px)', textShadow: '0 3px 26px rgba(0,0,0,.6)' }} initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.3, type: 'spring', stiffness: 160, damping: 12 }}>{content.surpriseTitle}</motion.p>
            <motion.p className="font-['Cormorant_Garamond'] italic text-[#FFF3E4] text-[24px] sm:text-[30px] mt-4 max-w-[520px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.1, duration: 1 }}>{content.surpriseLine}</motion.p>
          </motion.div>
        )}
      </AnimatePresence>
      {panel && (
        <div className="absolute inset-x-0 bottom-[5%] z-30 flex justify-center pointer-events-none">
          <button onClick={() => setPanel(null)} className="pointer-events-auto rounded-full px-7 py-3 text-[15px] font-semibold whitespace-nowrap" style={GOLD_BTN}>Back to the party</button>
        </div>
      )}
      <AudioDock variant="gold" />
    </div>
  );
}
