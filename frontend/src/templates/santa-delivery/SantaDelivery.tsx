import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AudioDock, useCardAudio } from '../shared/audio';
import { RichText } from '../shared/RichText';
import { sfx } from '../shared/sfx';
import type { SantaDeliveryContent } from './content';

const BASE = '/films/santa';
// Footage is 16:9. These are the times (s) at which each shot is on screen.
const FADE = 0.9;
// footage seconds to use per shot, and how fast to play it
const LEN = [4.4, 7.6, 9.9] as const;
const RATE = [1, 1.35, 1.8] as const;
const SEAL = { x: 0.629, y: 0.576 };           // where the wax seal sits in the footage
const CAPTION = [[0.5, 3.8], [0.3, 4.4], [1.2, 5.2]] as const;   // [from, to] in footage seconds, per shot

type Phase = 'gate' | 'film' | 'wait' | 'opening' | 'letter';
const SHOTS = ['fly', 'cottage', 'door'] as const;

export default function SantaDelivery({ content }: { content: SantaDeliveryContent }) {
  const audio = useCardAudio();
  const [phase, setPhase] = useState<Phase>('gate');
  const [shot, setShot] = useState(0);
  const [cap, setCap] = useState(-1);
  const [view, setView] = useState({ w: 0, h: 0, vw: 0, vh: 0 });
  const wrap = useRef<HTMLDivElement>(null);
  const vids = useRef<(HTMLVideoElement | null)[]>([]);
  const openV = useRef<HTMLVideoElement>(null);
  const chimed = useRef(false);
  const lines = (content.storyLines || []).filter(Boolean);

  // 16:9 footage covers wide screens; on a phone it is capped so the middle stays whole.
  useEffect(() => {
    const el = wrap.current; if (!el) return;
    const fit = () => {
      const vw = el.clientWidth, vh = el.clientHeight;
      const w = Math.min(Math.max(vw, (vh * 16) / 9), vw * 1.5);
      setView({ w, h: (w * 9) / 16, vw, vh });
    };
    fit(); const ro = new ResizeObserver(fit); ro.observe(el); return () => ro.disconnect();
  }, []);

  // keep the point of interest on screen when the picture is wider than the window
  const focus = shot === 2 || phase === 'wait' || phase === 'opening' || phase === 'letter' ? SEAL.x : 0.5;
  const left = Math.min(0, Math.max(view.vw - view.w, view.vw / 2 - focus * view.w));
  const top = (view.vh - view.h) / 2;

  const begin = () => {
    audio.start(); setShot(0); setCap(-1);
    vids.current.forEach((v, i) => { if (v) { v.currentTime = 0; v.playbackRate = RATE[i]; v.pause(); } });
    void vids.current[0]?.play().catch(() => undefined);
    setPhase('film');
  };
  const skip = () => {
    const v = vids.current[2];
    if (v) { v.playbackRate = RATE[2]; v.currentTime = Math.max(0, (v.duration || LEN[2]) - 0.05); }
    vids.current.forEach((x, i) => { if (x && i !== 2) x.pause(); });
    setCap(-1); setShot(2); setPhase('wait');
  };

  // the film: each shot is cut when its time is up, and captions follow the footage clock
  useEffect(() => {
    if (phase !== 'film') return;
    let raf = 0; let cur = 0; let lastCap = -1;
    const go = (n: number) => { cur = n; setShot(n); const v = vids.current[n]; if (v) { v.currentTime = 0; v.playbackRate = RATE[n]; void v.play().catch(() => undefined); } };
    const tick = () => {
      const v = vids.current[cur];
      const t = v ? v.currentTime : 0;
      const [a, b] = CAPTION[cur];
      const c = t >= a && t < b ? cur : -1;
      if (c !== lastCap) { lastCap = c; setCap(c); }
      if (cur < 2 && t >= LEN[cur] - FADE * RATE[cur] * 0.4) go(cur + 1);
      else if (cur === 2 && (v?.ended || t >= LEN[2])) { setCap(-1); setPhase('wait'); return; }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [phase]);

  const openIt = () => {
    if (phase !== 'wait') return;
    const v = openV.current; if (!v) return;
    chimed.current = false; v.currentTime = 0; void v.play().catch(() => undefined);
    setPhase('opening');
  };
  useEffect(() => {
    if (phase !== 'opening') return;
    const v = openV.current; if (!v) return;
    let raf = 0;
    const tick = () => {
      if (!chimed.current && v.currentTime >= 1.5) { chimed.current = true; sfx.chime(); }
      if (v.ended || v.currentTime >= 2.7) { setPhase('letter'); return; }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [phase]);

  const again = () => { openV.current?.pause(); setPhase('gate'); };
  const onDoor = phase === 'wait' || phase === 'opening' || phase === 'letter';
  const posterOf = (i: number) => `${BASE}/${SHOTS[i]}.jpg`;
  const bd = onDoor ? 'door-end' : phase === 'gate' ? 'fly' : SHOTS[shot];
  const mask = view.h < view.vh - 4 ? 'linear-gradient(to bottom, transparent, #000 14%, #000 86%, transparent)' : undefined;

  return (
    <div ref={wrap} className="relative w-full h-screen h-[100dvh] overflow-hidden select-none" style={{ background: '#05080f' }}>
      <img src={`${BASE}/${bd}.jpg`} alt="" aria-hidden className="absolute inset-0 w-full h-full object-cover scale-125 pointer-events-none" style={{ filter: 'blur(46px) brightness(.55) saturate(1.2)' }} />

      <motion.div className="absolute" animate={{ left, top }} transition={{ duration: 1.2, ease: 'easeInOut' }}
        style={{ width: view.w, height: view.h, WebkitMaskImage: mask, maskImage: mask }}>
        {SHOTS.map((n, i) => (
          <video key={n} ref={(el) => { vids.current[i] = el; }} src={`${BASE}/${n}.mp4`} poster={posterOf(i)} muted playsInline preload="auto" disablePictureInPicture
            className="absolute inset-0 w-full h-full"
            style={{ opacity: (phase === 'gate' ? i === 0 : i === shot) ? 1 : 0, transition: `opacity ${FADE}s ease-in-out`, zIndex: i }} />
        ))}
        <video ref={openV} src={`${BASE}/open.mp4`} poster={`${BASE}/open.jpg`} muted playsInline preload="auto" disablePictureInPicture
          className="absolute inset-0 w-full h-full" style={{ opacity: phase === 'opening' || phase === 'letter' ? 1 : 0, transition: 'opacity .3s', zIndex: 5 }} />

        {phase === 'wait' && (
          <button aria-label={content.sealHint} onClick={openIt} className="absolute grid place-items-center rounded-full cursor-pointer z-10"
            style={{ left: `${SEAL.x * 100}%`, top: `${SEAL.y * 100}%`, width: 92, height: 92, marginLeft: -46, marginTop: -46 }}>
            <motion.span className="absolute inset-0 rounded-full border-2 border-[#F6D98B]" animate={{ opacity: [0.2, 0.95, 0.2], scale: [0.7, 1.25, 0.7] }} transition={{ duration: 2, repeat: Infinity }} />
          </button>
        )}
      </motion.div>

      <div className="absolute inset-0 pointer-events-none" style={{ background: 'radial-gradient(ellipse at 50% 55%, rgba(0,0,0,0) 55%, rgba(0,0,0,.5) 100%)' }} />

      {phase === 'film' && (
        <button onClick={skip} className="absolute top-5 right-4 z-30 text-[12px] font-semibold text-[#FFF3CF] rounded-full px-3 py-1.5 bg-black/35 backdrop-blur">Skip</button>
      )}
      <AnimatePresence>
        {phase === 'gate' && (
          <motion.button key="gate" onClick={begin} className="absolute inset-0 z-20 flex flex-col items-center justify-center text-center px-6" style={{ background: 'rgba(4,7,14,.58)' }}
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.9 }}>
            <p className="font-['Cormorant_Garamond'] italic text-[22px] sm:text-[26px] text-[#FFF3CF]" style={{ textShadow: '0 2px 18px rgba(0,0,0,.8)' }}>{content.kicker}</p>
            <p className="font-['Great_Vibes'] text-[#FFF3CF] text-[68px] sm:text-[92px] leading-[1.05]" style={{ textShadow: '0 3px 26px rgba(0,0,0,.8)' }}>{content.recipient}</p>
            <p className="font-['Cormorant_Garamond'] text-[17px] text-[#FFF3CF]/85">from {content.sender}</p>
            <span className="mt-8 rounded-full px-8 py-3 text-[15px] font-semibold text-[#2A1A0C]" style={{ background: 'linear-gradient(180deg,#F8E2A0,#D9A441)', boxShadow: '0 10px 30px rgba(0,0,0,.5)' }}>{content.startLabel}</span>
          </motion.button>
        )}
        {phase === 'film' && cap >= 0 && lines[cap] && (
          <motion.p key={`c${cap}`} className="absolute left-0 right-0 bottom-[9%] px-8 text-center z-10 pointer-events-none font-['Cormorant_Garamond'] italic text-[26px] sm:text-[32px] text-[#FFF3CF]"
            style={{ textShadow: '0 2px 20px rgba(0,0,0,.9)' }} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.9 }}>{lines[cap]}</motion.p>
        )}
        {phase === 'wait' && (
          <motion.p key="hint" className="absolute left-0 right-0 bottom-[8%] text-center z-10 pointer-events-none font-['Cormorant_Garamond'] italic text-[22px] text-[#FFF3CF]"
            style={{ textShadow: '0 2px 16px rgba(0,0,0,.9)' }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ delay: 0.8, duration: 1 }}>{content.sealHint}</motion.p>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {phase === 'letter' && (
          <motion.div className="absolute inset-0 z-20 overflow-y-auto overscroll-contain" style={{ background: 'rgba(5,8,14,.55)', backdropFilter: 'blur(5px)' }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.9 }}>
            <div className="min-h-full px-5 py-12 flex items-center justify-center">
              <motion.div initial={{ opacity: 0, y: 70, scale: 0.7 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ delay: 0.2, duration: 1.1, ease: [0.2, 0.7, 0.2, 1] }}
                className="w-full max-w-xl rounded-[14px] px-7 sm:px-10 py-9" style={{ background: 'linear-gradient(180deg,#FBF5E6,#F3EAD3)', boxShadow: '0 0 80px rgba(246,200,110,.35), 0 30px 70px rgba(0,0,0,.55), inset 0 0 0 1px rgba(184,138,60,.35)' }}>
                <h2 className="font-['Great_Vibes'] text-[#8A5A1E] text-[46px] leading-[1.1]">{content.greeting}</h2>
                <div className="mt-4 space-y-4 font-['Cormorant_Garamond'] text-[#3A2A1A] text-[21px] leading-[1.5]">
                  {(content.paragraphs || []).filter(Boolean).map((p, i) => <p key={i}><RichText text={p} /></p>)}
                </div>
                <p className="font-['Cormorant_Garamond'] italic text-[#6B5640] text-[20px] mt-6">{content.closing}</p>
                <p className="font-['Great_Vibes'] text-[#8A5A1E] text-[40px] leading-none">{content.signature}</p>
                <button onClick={again} className="mt-7 text-[13px] font-semibold text-[#8A5A1E] underline underline-offset-4">Watch again</button>
              </motion.div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      <AudioDock variant="gold" />
    </div>
  );
}
