import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useAnimationControls } from 'framer-motion';
import { AudioDock, useCardAudio } from '../shared/audio';
import { RichText } from '../shared/RichText';
import { sfx } from '../shared/sfx';
import type { ChristmasCrackerContent } from './content';

const BASE = '/films/cracker';
const BANG_AT = 3.5;   // seconds into pull.mp4 when the cracker goes off
const END_AT = 6.0;    // when we dissolve to the aftermath picture
const START_AT = 1.9;  // the clip starts as the hands grab the cracker, so it breaks right away
const LEAD_RATE = 1.7; // fast until the bang, then normal speed for the confetti
const FADE = 0.9;

type Phase = 'ready' | 'pulling' | 'after' | 'letter';

export default function ChristmasCracker({ content }: { content: ChristmasCrackerContent }) {
  const audio = useCardAudio();
  const [phase, setPhase] = useState<Phase>('ready');
  const [step, setStep] = useState(0);            // 0 = joke setup, 1 = punchline
  const shake = useAnimationControls();
  const [drag, setDrag] = useState(0);            // 0..1 while the viewer pulls
  const [box, setBox] = useState({ w: 0, h: 0 });
  const wrap = useRef<HTMLDivElement>(null);
  const pull = useRef<HTMLVideoElement>(null);
  const idle = useRef<HTMLVideoElement>(null);
  const banged = useRef(false);
  const starts = useRef<{ x: number; side: -1 | 1 } | null>(null);

  // Size the 16:9 picture so it covers wide screens, but never so large that the cracker is cropped on a phone.
  useEffect(() => {
    const el = wrap.current; if (!el) return;
    const fit = () => {
      const vw = el.clientWidth, vh = el.clientHeight;
      const w = Math.min(Math.max(vw, (vh * 16) / 9), vw * 1.8);
      setBox({ w, h: (w * 9) / 16 });
    };
    fit(); const ro = new ResizeObserver(fit); ro.observe(el); return () => ro.disconnect();
  }, []);

  const start = () => {
    if (phase !== 'ready') return;
    audio.start(); setDrag(0);
    const v = pull.current; if (!v) return;
    banged.current = false; v.currentTime = START_AT; v.playbackRate = LEAD_RATE; void v.play().catch(() => undefined);
    setPhase('pulling');
  };

  useEffect(() => {
    if (phase !== 'pulling') return;
    const v = pull.current; if (!v) return;
    let raf = 0;
    const tick = () => {
      const t = v.currentTime;
      if (!banged.current && t >= BANG_AT) { banged.current = true; v.playbackRate = 1; sfx.pop(); window.setTimeout(() => sfx.chime(), 160); void shake.start({ x: [0, -8, 7, -5, 3, 0], y: [0, 4, -3, 2, 0, 0], transition: { duration: 0.45 } }); }
      if (t >= END_AT || v.ended) { setStep(0); setPhase('after'); return; }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [phase]);

  // dragging either end outwards pulls the cracker
  const down = (side: -1 | 1) => (e: React.PointerEvent) => {
    if (phase !== 'ready') return;
    (e.target as HTMLElement).setPointerCapture(e.pointerId); starts.current = { x: e.clientX, side };
  };
  const move = (e: React.PointerEvent) => {
    const s = starts.current; if (!s || phase !== 'ready') return;
    const out = Math.max(0, (e.clientX - s.x) * s.side);
    const p = Math.min(out / Math.max(50, box.w * 0.05), 1); setDrag(p);
    if (p >= 1) { starts.current = null; start(); }
  };
  const up = () => { starts.current = null; if (phase === 'ready') setDrag(0); };

  const again = () => {
    setPhase('ready'); setStep(0); setDrag(0);
    const v = pull.current; if (v) { v.pause(); v.currentTime = 0; }
  };
  const afterOn = phase === 'after' || phase === 'letter';
  const showPull = phase === 'pulling';
  const bd = afterOn ? 'after' : 'table';

  return (
    <div ref={wrap} className="relative w-full h-screen h-[100dvh] overflow-hidden select-none" style={{ background: '#0a0705' }}>
      {/* the picture's colours fill whatever the 16:9 frame does not cover */}
      <img src={`${BASE}/${bd}.jpg`} alt="" aria-hidden className="absolute inset-0 w-full h-full object-cover scale-125 pointer-events-none" style={{ filter: 'blur(46px) brightness(.5) saturate(1.2)' }} />

      <motion.div animate={shake} className="absolute left-1/2 top-1/2" style={{ width: box.w, height: box.h, marginLeft: -box.w / 2, marginTop: -box.h / 2, ...(box.h < (wrap.current?.clientHeight || 0) - 4 ? { WebkitMaskImage: 'linear-gradient(to bottom, transparent, #000 14%, #000 86%, transparent)', maskImage: 'linear-gradient(to bottom, transparent, #000 14%, #000 86%, transparent)' } : {}) }}
>
        <video ref={idle} src={`${BASE}/idle.mp4`} poster={`${BASE}/table.jpg`} muted loop autoPlay playsInline preload="auto" disablePictureInPicture
          className="absolute inset-0 w-full h-full" style={{ transform: `scale(${1 + drag * 0.025})`, transition: 'opacity .35s' , opacity: showPull || afterOn ? 0 : 1 }} />
        <video ref={pull} src={`${BASE}/pull.mp4`} muted playsInline preload="auto" disablePictureInPicture
          className="absolute inset-0 w-full h-full" style={{ opacity: showPull ? 1 : 0, transition: 'opacity .35s' }} />
        <img src={`${BASE}/after.jpg`} alt="" className="absolute inset-0 w-full h-full" style={{ opacity: afterOn ? 1 : 0, transition: `opacity ${FADE}s ease-in-out` }} />

        {/* the two ends of the cracker */}
        {phase === 'ready' && ([-1, 1] as const).map((side) => (
          <button key={side} aria-label="Pull the cracker" onPointerDown={down(side)} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onClick={start}
            className="absolute rounded-full grid place-items-center touch-none cursor-grab active:cursor-grabbing"
            style={{ left: `${50 + side * 17}%`, top: '68%', width: 78, height: 78, marginLeft: -39, marginTop: -39, transform: `translateX(${side * drag * 26}px)` }}>
            <motion.span className="absolute inset-0 rounded-full border-2 border-[#F6D98B]" animate={{ opacity: [0.2, 0.95, 0.2], scale: [0.8, 1.25, 0.8] }} transition={{ duration: 2.2, repeat: Infinity }} />
            <span className="text-[#F6D98B] text-xl font-bold" style={{ textShadow: '0 1px 8px #000' }}>{side < 0 ? '‹' : '›'}</span>
          </button>
        ))}
      </motion.div>

      {/* the vignette keeps the focus on the table */}
      <div className="absolute inset-0 pointer-events-none" style={{ background: 'radial-gradient(ellipse at 50% 55%, rgba(0,0,0,0) 55%, rgba(0,0,0,.5) 100%)' }} />

      {/* opening words */}
      <AnimatePresence>
        {phase === 'ready' && (
          <motion.div key="title" className="absolute left-0 right-0 top-[7%] px-6 text-center pointer-events-none z-10" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 1, delay: 0.3 }}>
            <p className="font-['Cormorant_Garamond'] italic text-[22px] sm:text-[26px] text-[#FFF3CF]" style={{ textShadow: '0 2px 18px rgba(0,0,0,.8)' }}>{content.kicker}</p>
            <p className="font-['Great_Vibes'] text-[#FFF3CF] text-[64px] sm:text-[88px] leading-[1.05]" style={{ textShadow: '0 3px 26px rgba(0,0,0,.8)' }}>{content.recipient}</p>
            <p className="font-['Cormorant_Garamond'] text-[17px] text-[#FFF3CF]/85">from {content.sender}</p>
          </motion.div>
        )}
        {phase === 'ready' && (
          <motion.div key="hint" className="absolute left-0 right-0 bottom-[7%] flex flex-col items-center gap-3 z-10" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ delay: 1.2, duration: 1 }}>
            <p className="font-['Cormorant_Garamond'] italic text-[20px] text-[#FFF3CF]" style={{ textShadow: '0 2px 14px rgba(0,0,0,.8)' }}>{content.hint}</p>
            <button onClick={start} className="rounded-full px-8 py-3 text-[15px] font-semibold text-[#2A1A0C]" style={{ background: 'linear-gradient(180deg,#F8E2A0,#D9A441)', boxShadow: '0 10px 30px rgba(0,0,0,.5)' }}>Pull the cracker</button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* the joke that falls out */}
      <AnimatePresence mode="wait">
        {phase === 'after' && (
          <motion.div key={step} className="absolute left-0 right-0 top-[7%] px-5 z-10 flex justify-center" initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.7, delay: step === 0 ? 0.5 : 0 }}>
            <div className="w-full max-w-md rounded-2xl px-6 py-5 text-center" style={{ background: 'linear-gradient(180deg,#FBF5E6,#F1E6CC)', boxShadow: '0 20px 50px rgba(0,0,0,.55), inset 0 0 0 1px rgba(184,138,60,.4)' }}>
              <p className="font-['Cormorant_Garamond'] italic text-[#8A5A1E] text-[16px]">{step === 0 ? 'The joke inside' : 'The answer'}</p>
              <p className="font-['Cormorant_Garamond'] text-[#3A2A1A] text-[23px] leading-[1.3] mt-1">{step === 0 ? content.jokeSetup : content.jokePunch}</p>
              <button onClick={() => (step === 0 ? setStep(1) : setPhase('letter'))} className="mt-4 rounded-full px-7 py-2.5 text-[14px] font-semibold text-[#2A1A0C]" style={{ background: 'linear-gradient(180deg,#F8E2A0,#D9A441)' }}>
                {step === 0 ? 'Tell me the answer' : 'Open your gift'}
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* the message */}
      <AnimatePresence>
        {phase === 'letter' && (
          <motion.div className="absolute inset-0 z-20 overflow-y-auto overscroll-contain" style={{ background: 'rgba(8,5,3,.6)', backdropFilter: 'blur(6px)' }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.9 }}>
            <div className="min-h-full px-5 py-12 flex items-center justify-center">
              <motion.div initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3, duration: 1, ease: [0.2, 0.7, 0.2, 1] }}
                className="w-full max-w-xl rounded-[18px] px-7 sm:px-10 py-9" style={{ background: 'linear-gradient(180deg,#FBF5E6,#F3EAD3)', boxShadow: '0 30px 70px rgba(0,0,0,.55), inset 0 0 0 1px rgba(184,138,60,.35)' }}>
                <h2 className="font-['Great_Vibes'] text-[#8A5A1E] text-[46px] leading-[1.1]">{content.greeting}</h2>
                <div className="mt-4 space-y-4 font-['Cormorant_Garamond'] text-[#3A2A1A] text-[21px] leading-[1.5]">
                  {(content.paragraphs || []).filter(Boolean).map((p, i) => <p key={i}><RichText text={p} /></p>)}
                </div>
                <p className="font-['Cormorant_Garamond'] italic text-[#6B5640] text-[20px] mt-6">{content.closing}</p>
                <p className="font-['Great_Vibes'] text-[#8A5A1E] text-[40px] leading-none">{content.signature}</p>
                <button onClick={again} className="mt-7 text-[13px] font-semibold text-[#8A5A1E] underline underline-offset-4">Pull it again</button>
              </motion.div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      <AudioDock variant="gold" />
    </div>
  );
}
