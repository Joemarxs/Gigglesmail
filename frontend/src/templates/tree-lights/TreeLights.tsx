import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AudioDock, useCardAudio } from '../shared/audio';
import { RichText, isSafeUrl } from '../shared/RichText';
import { Moments } from '../shared/Moments';
import { sfx } from '../shared/sfx';
import { Ambient } from '../birthday-bouquet/Ambient';
import { SAMPLE_PHOTOS, type TreeLightsContent } from './content';

const BASE = '/films/tree';
// Where things sit in the 16:9 picture (fractions of its width and height)
const STAR = { x: 0.5, y: 0.076 };
const GIFTS = { letter: { x: 0.386, y: 0.885 }, photos: { x: 0.5, y: 0.905 }, wish: { x: 0.617, y: 0.89 } } as const;
type Panel = null | 'letter' | 'photos' | 'wish';
const GOLD_BTN = { background: 'linear-gradient(180deg,#F8E2A0,#D9A441)', boxShadow: '0 10px 30px rgba(0,0,0,.4)', color: '#2A1A0C' } as const;
const INK = '#3A2417', RED = '#8B1A2B';
const SNOW = ['#FFFFFF', '#EAF2FF'];

export default function TreeLights({ content }: { content: TreeLightsContent }) {
  const audio = useCardAudio();
  const own = (content.photos || []).filter((p) => isSafeUrl(p.url));
  const isSample = typeof window !== 'undefined' && window.location.pathname.startsWith('/demo/');
  const photos = own.length || !isSample ? own : SAMPLE_PHOTOS;
  const [lit, setLit] = useState(false);
  const [ready, setReady] = useState(false);       // lights fully on, gifts appear
  const [panel, setPanel] = useState<Panel>(null);
  const [opened, setOpened] = useState<Record<string, boolean>>({});
  const [wished, setWished] = useState(false);
  const [burst, setBurst] = useState(0);
  const [view, setView] = useState({ w: 0, h: 0, vw: 0, vh: 0 });
  const wrap = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = wrap.current; if (!el) return;
    const fit = () => {
      const vw = el.clientWidth, vh = el.clientHeight;
      // phones held upright fill the height as far as is sensible; a desktop or landscape screen shows the whole picture (gifts included)
      const w = vw >= vh ? Math.min(vw, (vh * 16) / 9) : Math.min(Math.max(vw, (vh * 16) / 9), vw * 1.5);
      setView({ w, h: (w * 9) / 16, vw, vh });
    };
    fit(); const ro = new ResizeObserver(fit); ro.observe(el); return () => ro.disconnect();
  }, []);
  const left = (view.vw - view.w) / 2, top = (view.vh - view.h) / 2;
  const landscape = view.vw >= view.vh; // on a wide screen the whole picture shows, so the hint moves aside to keep the star clear
  const mask = view.h < view.vh - 4
    ? 'linear-gradient(to bottom, transparent, #000 12%, #000 88%, transparent)'
    : view.w < view.vw - 4 ? 'linear-gradient(to right, transparent, #000 8%, #000 92%, transparent)' : undefined;

  // fairy lights twinkle at fixed spots inside the tree's outline
  const twinkles = useMemo(() => {
    let a = 11; const r = () => { a = (a * 1664525 + 1013904223) % 4294967296; return a / 4294967296; };
    return Array.from({ length: 70 }, () => {
      const y = 0.13 + r() * 0.66; const half = 0.015 + ((y - 0.13) / 0.66) * 0.14;
      return { x: 0.5 + (r() * 2 - 1) * half, y, d: r() * 4, s: 6 + r() * 12 };
    });
  }, []);

  const light = () => {
    if (lit) return;
    audio.start(); sfx.chime(); setLit(true);
    window.setTimeout(() => sfx.pop(), 500);
    window.setTimeout(() => setReady(true), 2400);
  };
  const open = (p: Exclude<Panel, null>) => { setPanel(p); setOpened((o) => ({ ...o, [p]: true })); sfx.chime(); };
  const wish = () => { if (wished) return; setWished(true); sfx.chime(); window.setTimeout(() => { sfx.pop(); setBurst((n) => n + 1); }, 700); };
  const gifts = ([['letter', content.letterLabel], ...(photos.length ? [['photos', content.photosLabel]] : []), ['wish', content.wishLabel]] as [Exclude<Panel, null>, string][]);

  return (
    <div ref={wrap} className="relative w-full h-screen h-[100dvh] overflow-hidden select-none" style={{ background: '#0B0F18', containerType: 'inline-size' }}>
      <img src={`${BASE}/dark.jpg`} alt="" aria-hidden className="absolute inset-0 w-full h-full object-cover scale-125 pointer-events-none" style={{ filter: 'blur(40px) brightness(.7)' }} />
      <motion.img src={`${BASE}/lit.jpg`} alt="" aria-hidden className="absolute inset-0 w-full h-full object-cover scale-125 pointer-events-none" style={{ filter: 'blur(40px) brightness(.8) saturate(1.1)' }} initial={false} animate={{ opacity: lit ? 1 : 0 }} transition={{ duration: 2.4 }} />

      <div className="absolute" style={{ left, top, width: view.w, height: view.h, WebkitMaskImage: mask, maskImage: mask }}>
        <img src={`${BASE}/dark.jpg`} alt="" className="absolute inset-0 w-full h-full" />
        <motion.img src={`${BASE}/lit.jpg`} alt="" className="absolute inset-0 w-full h-full" initial={false} animate={{ opacity: lit ? 1 : 0 }} transition={{ duration: 2.4, ease: 'easeInOut' }} />
        {/* the tree breathes with its own light once it is on */}
        {lit && twinkles.map((t, i) => (
          <span key={i} className="absolute rounded-full pointer-events-none" aria-hidden
            style={{ left: `${t.x * 100}%`, top: `${t.y * 100}%`, width: t.s, height: t.s, marginLeft: -t.s / 2, marginTop: -t.s / 2, background: 'radial-gradient(circle, rgba(255,240,190,.95) 0%, rgba(255,214,120,.45) 40%, transparent 70%)', mixBlendMode: 'screen', animation: `tl-tw ${2.2 + (i % 5) * 0.5}s ease-in-out ${t.d}s infinite` }} />
        ))}
        {lit && <span className="absolute rounded-full pointer-events-none" aria-hidden style={{ left: `${STAR.x * 100}%`, top: `${STAR.y * 100}%`, width: '9%', aspectRatio: '1', transform: 'translate(-50%,-50%)', background: 'radial-gradient(circle, rgba(255,235,170,.7) 0%, rgba(255,214,120,.25) 40%, transparent 70%)', mixBlendMode: 'screen', animation: 'tl-star 3.2s ease-in-out infinite' }} />}
        {/* the room warms up */}
        <motion.div className="absolute inset-0 pointer-events-none" style={{ background: 'radial-gradient(ellipse at 50% 55%, rgba(255,190,100,.28), transparent 62%)', mixBlendMode: 'soft-light' }} initial={false} animate={{ opacity: lit ? [0, 1, 0.7] : 0 }} transition={{ duration: 3 }} />

        {ready && !panel && gifts.map(([k, label]) => {
          const g = GIFTS[k];
          return (
            <button key={k} type="button" onClick={() => open(k)} aria-label={label} className="absolute z-10 grid place-items-center rounded-full cursor-pointer"
              style={{ left: `${g.x * 100}%`, top: `${g.y * 100}%`, width: 76, height: 76, marginLeft: -38, marginTop: -38 }}>
              {!opened[k] && <motion.span className="absolute inset-0 rounded-full border-2 border-[#F6D98B]" animate={{ opacity: [0.2, 0.95, 0.2], scale: [0.7, 1.25, 0.7] }} transition={{ duration: 2, repeat: Infinity }} />}
              {opened[k] && <span className="text-[#FFF3CF] text-lg" style={{ textShadow: '0 1px 8px #000' }} aria-hidden>✓</span>}
            </button>
          );
        })}
      </div>
      <style>{`@keyframes tl-tw{0%,100%{opacity:.15;transform:scale(.6)}50%{opacity:1;transform:scale(1.15)}}@keyframes tl-star{0%,100%{opacity:.55;transform:translate(-50%,-50%) scale(.9)}50%{opacity:1;transform:translate(-50%,-50%) scale(1.1)}}`}</style>
      <div className="absolute inset-0 pointer-events-none" style={{ background: 'radial-gradient(ellipse at 50% 55%, rgba(0,0,0,0) 55%, rgba(0,0,0,.5) 100%)' }} />
      <Ambient petals={SNOW} burst={burst} flakes calm />

      <AnimatePresence>
        {!lit && (
          <motion.div key="gate" className="absolute inset-0 z-20 flex flex-col items-center justify-between text-center px-6 py-[7%]" exit={{ opacity: 0 }} transition={{ duration: 1 }}>
            <div>
              <p className="font-['Cormorant_Garamond'] italic text-[#E9F0FF]" style={{ fontSize: 'clamp(18px, 6cqw, 26px)', textShadow: '0 2px 18px rgba(0,0,0,.8)' }}>{content.kicker}</p>
              <p className="font-['Great_Vibes'] text-[#F4F7FF] leading-[1.05]" style={{ fontSize: 'clamp(46px, 19cqw, 92px)', textShadow: '0 3px 26px rgba(0,0,0,.8)' }}>{content.recipient}</p>
              <p className="font-['Cormorant_Garamond'] text-[17px] text-[#E9F0FF]/80">from {content.sender}</p>
            </div>
            <button onClick={light} className="rounded-full px-8 py-3 text-[15px] font-semibold whitespace-nowrap" style={GOLD_BTN}>{content.startLabel}</button>
          </motion.div>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {ready && !panel && (
          <motion.p key="hint" className="absolute left-0 right-0 top-[7%] px-6 text-center pointer-events-none z-10 font-['Cormorant_Garamond'] italic text-[#FFF3CF]" style={{ fontSize: 'clamp(18px, 6cqw, 26px)', textShadow: '0 2px 18px rgba(0,0,0,.9)', ...(landscape ? { left: left + view.w * 0.04, right: 'auto', width: view.w * 0.4, top: top + view.h * 0.06, textAlign: 'right' as const } : {}) }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 1 }}>{content.giftsHint}</motion.p>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {panel === 'letter' && (
          <motion.div key="letter" className="absolute inset-0 z-20 overflow-y-auto overscroll-contain pb-24" style={{ background: 'rgba(8,10,18,.6)', backdropFilter: 'blur(4px)' }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <div className="min-h-full px-3 sm:px-6 py-8 sm:py-12 flex items-start sm:items-center justify-center">
              <motion.div className="w-full max-w-[600px] rounded-[3px] px-7 py-10 sm:px-12 sm:py-12" style={{ backgroundImage: 'url(/papers/aged-paper.jpg)', backgroundSize: 'cover', backgroundPosition: 'center', boxShadow: '0 40px 90px rgba(0,0,0,.6), 0 0 60px rgba(255,214,120,.2)' }}
                initial={{ opacity: 0, y: 120, scale: 0.7, rotate: -2 }} animate={{ opacity: 1, y: 0, scale: 1, rotate: 0 }} transition={{ duration: 1, ease: [0.2, 0.7, 0.2, 1] }}>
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
        {panel === 'wish' && (
          <motion.div key="wish" className="absolute inset-0 z-20 flex flex-col items-center justify-center text-center px-6" style={{ background: 'rgba(8,10,18,.68)', backdropFilter: 'blur(5px)' }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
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
                <p className="font-['Great_Vibes'] text-[#FFF6EC] leading-[1.05]" style={{ fontSize: 'clamp(40px, 16cqw, 84px)', textShadow: '0 3px 26px rgba(0,0,0,.6)' }}>Merry Christmas</p>
                <p className="font-['Cormorant_Garamond'] italic text-[#FFF6EC] text-[30px] sm:text-[36px]">{content.recipient}</p>
                <p className="font-['Cormorant_Garamond'] text-[#FFF3E4]/85 text-[20px] mt-4">{content.finalLine}</p>
              </motion.div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
      {panel && (
        <div className="absolute inset-x-0 bottom-[5%] z-30 flex justify-center pointer-events-none">
          <button onClick={() => setPanel(null)} className="pointer-events-auto rounded-full px-7 py-3 text-[15px] font-semibold whitespace-nowrap" style={GOLD_BTN}>Back to the tree</button>
        </div>
      )}
      <AudioDock variant="gold" />
    </div>
  );
}
