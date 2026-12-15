import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AudioDock, useCardAudio } from '../shared/audio';
import { sfx } from '../shared/sfx';
import { LoveLetter } from './LoveLetter';
import type { VelvetRoseContent } from './content';

const BASE = '/films/rose';
const SEAL = { x: 0.499, y: 0.556 };   // where the wax seal sits in the 16:9 picture
const RATE = 1.6;                      // the opening plays faster so the letter is never far away
const OPEN_FLAP_AT = 4.1;              // seconds into open.mp4 when the flap is fully open
const CRACK_AT = 1.3;
type Phase = 'sealed' | 'opening' | 'open';

export default function VelvetRose({ content }: { content: VelvetRoseContent }) {
  const audio = useCardAudio();
  const [phase, setPhase] = useState<Phase>('sealed');
  const [view, setView] = useState({ w: 0, h: 0, vw: 0, vh: 0 });
  const wrap = useRef<HTMLDivElement>(null);
  const vid = useRef<HTMLVideoElement>(null);
  const cracked = useRef(false);

  useEffect(() => {
    const el = wrap.current; if (!el) return;
    const fit = () => {
      const vw = el.clientWidth, vh = el.clientHeight;
      const w = Math.min(Math.max(vw, (vh * 16) / 9), vw * 1.5);
      setView({ w, h: (w * 9) / 16, vw, vh });
    };
    fit(); const ro = new ResizeObserver(fit); ro.observe(el); return () => ro.disconnect();
  }, []);
  const left = Math.min(0, Math.max(view.vw - view.w, view.vw / 2 - 0.5 * view.w));
  const top = (view.vh - view.h) / 2;
  const mask = view.h < view.vh - 4 ? 'linear-gradient(to bottom, transparent, #000 14%, #000 86%, transparent)' : undefined;

  const openIt = () => {
    if (phase !== 'sealed') return;
    audio.start(); cracked.current = false;
    const v = vid.current; if (v) { v.currentTime = 0; v.playbackRate = RATE; void v.play().catch(() => undefined); }
    setPhase('opening');
  };
  useEffect(() => {
    if (phase !== 'opening') return;
    const v = vid.current; if (!v) return;
    let raf = 0;
    const tick = () => {
      if (!cracked.current && v.currentTime >= CRACK_AT) { cracked.current = true; sfx.pop(); }
      if (v.currentTime >= OPEN_FLAP_AT || v.ended) { setPhase('open'); return; }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [phase]);

  const again = () => { const v = vid.current; if (v) { v.pause(); v.currentTime = 0; } setPhase('sealed'); };

  return (
    <div ref={wrap} className="relative w-full h-screen h-[100dvh] overflow-hidden select-none" style={{ background: '#1a0509' }}>
      <img src={`${BASE}/envelope.jpg`} alt="" aria-hidden className="absolute inset-0 w-full h-full object-cover scale-125 pointer-events-none" style={{ filter: 'blur(40px) brightness(.6) saturate(1.1)' }} />
      <div className="absolute" style={{ left, top, width: view.w, height: view.h, WebkitMaskImage: mask, maskImage: mask }}>
        <img src={`${BASE}/envelope.jpg`} alt="" className="absolute inset-0 w-full h-full" />
        <video ref={vid} src={`${BASE}/open.mp4`} muted playsInline preload="auto" disablePictureInPicture className="absolute inset-0 w-full h-full" style={{ opacity: phase === 'sealed' ? 0 : 1, transition: 'opacity .2s' }} />
        {phase === 'sealed' && (
          <button aria-label="Open the envelope" onClick={openIt} className="absolute z-10 grid place-items-center rounded-full cursor-pointer"
            style={{ left: `${SEAL.x * 100}%`, top: `${SEAL.y * 100}%`, width: 96, height: 96, marginLeft: -48, marginTop: -48 }}>
            <motion.span className="absolute inset-0 rounded-full border-2 border-[#F0C987]" animate={{ opacity: [0.2, 0.9, 0.2], scale: [0.7, 1.25, 0.7] }} transition={{ duration: 2.2, repeat: Infinity }} />
          </button>
        )}
      </div>
      <div className="absolute inset-0 pointer-events-none" style={{ background: 'radial-gradient(ellipse at 50% 55%, rgba(0,0,0,0) 50%, rgba(0,0,0,.55) 100%)' }} />

      <AnimatePresence>
        {phase === 'sealed' && (
          <>
            <motion.div key="title" className="absolute left-0 right-0 top-[6%] px-5 text-center pointer-events-none z-10" initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 1, delay: 0.3 }}>
              <h1 className="font-calligraphy text-4xl sm:text-5xl" style={{ color: '#E8C98A', textShadow: '0 2px 18px rgba(0,0,0,.8)' }}>{content.coverTitle}</h1>
              <p className="font-['Cormorant_Garamond'] italic text-[17px] mt-1 text-[#E8C98A]/70" style={{ textShadow: '0 2px 12px rgba(0,0,0,.8)' }}>{content.occasion}</p>
            </motion.div>
            <motion.p key="hint" className="absolute left-0 right-0 bottom-[7%] text-center pointer-events-none z-10 font-['Cormorant_Garamond'] italic text-[22px] text-[#F3DFB6]" style={{ textShadow: '0 2px 14px rgba(0,0,0,.9)' }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ delay: 1.2, duration: 1 }}>{content.openHint}</motion.p>
          </>
        )}
      </AnimatePresence>

      <AnimatePresence>{phase === 'open' && <LoveLetter key="letter" content={content} onAgain={again} />}</AnimatePresence>
      <AudioDock variant="velvet" />
    </div>
  );
}
