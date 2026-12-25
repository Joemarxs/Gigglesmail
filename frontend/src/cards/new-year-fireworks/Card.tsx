import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { AudioDock, useCardAudio } from '@/templates/shared/audio';
import { RichText, isSafeUrl } from '@/templates/shared/RichText';

/** Same names as the "key" of every field in card.json. */
interface Content {
  recipient: string; sender: string; year: string; sealHint: string;
  heading: string; paragraphs: string[];
  memoriesTitle: string; photos: { url: string; caption: string }[];
  wishesTitle: string; wishes: string[];
  closing: string; signature: string; ps: string;
}

// Pictures live in public/pack/new-year-fireworks/.
const P = '/pack/new-year-fireworks/';
const CLOSED = { w: 1535, h: 1049, sealX: 0.5, sealY: 0.647 };   // envelope pictures, in their own pixels
const OPEN = { w: 1535, h: 1209, mouthFromBottom: 416 };
const TRAIL = { w: 280, h: 1310, head: 69 };
const GOLD = 'linear-gradient(180deg,#fff3c4 0%,#f2cf72 42%,#c9962e 100%)';

type Kind = 'peony' | 'willow' | 'red' | 'blue' | 'heart' | 'green' | 'rainbow' | 'finale';
interface Ev { t: number; k: Kind; x: number; y: number; s: number; d?: number }

/** The show: when each rocket leaves the envelope, which burst it makes, and where in the sky (fractions of the screen). */
const SHOW: Ev[] = [
  { t: 700, k: 'peony', x: 0.5, y: 0.3, s: 0.9 },
  { t: 1250, k: 'red', x: 0.24, y: 0.4, s: 0.62 },
  { t: 1500, k: 'blue', x: 0.77, y: 0.36, s: 0.66 },
  { t: 2300, k: 'heart', x: 0.5, y: 0.17, s: 0.7 },
  { t: 2750, k: 'green', x: 0.74, y: 0.22, s: 0.6 },
  { t: 3150, k: 'rainbow', x: 0.26, y: 0.24, s: 0.62 },
  { t: 3800, k: 'willow', x: 0.5, y: 0.3, s: 0.95 },
  { t: 4700, k: 'finale', x: 0.5, y: 0.27, s: 1.25, d: 1.0 },
];
const AMBIENT: Kind[] = ['peony', 'willow', 'red', 'blue', 'green', 'rainbow', 'peony'];
const SIZE_FIX: Record<Kind, number> = { peony: 1, willow: 1, red: 1, blue: 1, heart: 1, green: 1, rainbow: 1, finale: 1 };

interface Live { id: number; ev: Ev }

const CHIPS = Array.from({ length: 12 }, (_, i) => {
  const a = (i / 12) * Math.PI * 2 + (i % 3) * 0.35;
  const r = 0.8 + ((i * 37) % 10) / 10;
  return { dx: Math.cos(a) * r, dy: Math.sin(a) * r, s: 0.6 + ((i * 53) % 10) / 12, rot: ((i * 71) % 40) * 9 - 180 };
});

export default function NewYearFireworks({ content }: { content: Content }) {
  const audio = useCardAudio();
  const root = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const timers = useRef<number[]>([]);
  const idc = useRef(0);
  const touched = useRef(false);
  const [size, setSize] = useState({ w: 390, h: 780 });
  const [phase, setPhase] = useState<'closed' | 'opening' | 'read'>('closed');
  const [envOpen, setEnvOpen] = useState(false);
  const [flash, setFlash] = useState(0);
  const [hero, setHero] = useState(false);
  const [letter, setLetter] = useState(false);
  const [zoom, setZoom] = useState<{ url: string; caption: string } | null>(null);
  const [live, setLive] = useState<Live[]>([]);
  const reduced = useRef(false);

  useLayoutEffect(() => {
    const el = root.current; if (!el) return;
    const read = () => setSize({ w: el.clientWidth || window.innerWidth, h: el.clientHeight || window.innerHeight });
    read();
    const ro = new ResizeObserver(read); ro.observe(el);
    return () => ro.disconnect();
  }, []);
  useEffect(() => {
    reduced.current = !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    return () => { timers.current.forEach((t) => window.clearTimeout(t)); };
  }, []);
  const later = useCallback((fn: () => void, ms: number) => { timers.current.push(window.setTimeout(fn, ms)); }, []);

  const { w, h } = size;
  const g = (() => {
    const W = Math.min(w * 0.74, 470, h * 0.44);
    const u = W / CLOSED.w;
    const closedH = CLOSED.h * u, openH = OPEN.h * u;
    const bottom = h * 0.815 + closedH / 2;
    return { W, u, closedH, openH, bottom, left: (w - W) / 2, top: bottom - openH, mouthY: bottom - OPEN.mouthFromBottom * u, base: Math.min(w * 1.05, h * 0.78) };
  })();
  const geo = useRef(g); geo.current = g;

  const launch = useCallback((ev: Ev) => {
    const id = ++idc.current;
    setLive((l) => [...l.slice(-9), { id, ev }]);
    later(() => setLive((l) => l.filter((x) => x.id !== id)), 4200);
  }, [later]);

  const play = useCallback((from = 0) => {
    const list = reduced.current ? SHOW.filter((e) => e.k === 'peony' || e.k === 'finale') : SHOW;
    list.forEach((ev) => later(() => launch(ev), ev.t - from));
  }, [later, launch]);

  const open = () => {
    if (phase !== 'closed') return;
    setPhase('opening'); audio.start();
    later(() => { setEnvOpen(true); setFlash((n) => n + 1); }, 260);
    play(0);
    later(() => setHero(true), 2600);
    later(() => { setLetter(true); setPhase('read'); }, 5600);
    later(() => {
      const el = scroller.current;
      if (el && !touched.current) el.scrollTo({ top: Math.round(el.clientHeight * 0.86), behavior: 'smooth' });
    }, 8600);
  };

  // Little bursts keep going in the background while the sky is on screen.
  useEffect(() => {
    if (phase !== 'read' || reduced.current) return;
    let n = 0;
    const id = window.setInterval(() => {
      const el = scroller.current;
      if (el && el.scrollTop > el.clientHeight * 0.5) return;
      const k = AMBIENT[n++ % AMBIENT.length];
      launch({ t: 0, k, x: 0.18 + ((n * 37) % 64) / 100, y: 0.16 + ((n * 23) % 26) / 100, s: 0.55 + ((n * 13) % 20) / 100, d: 0.9 });
    }, 2600);
    return () => window.clearInterval(id);
  }, [phase, launch]);

  const replay = () => {
    const el = scroller.current; if (!el) return;
    touched.current = true;
    el.scrollTo({ top: 0, behavior: 'smooth' });
    later(() => play(0), 700);
  };

  const Lw = Math.min(w * 0.92, 520);
  const fs = Math.max(15.5, Math.min(19, Lw / 24));
  const paragraphs = (content.paragraphs || []).filter(Boolean);
  const photos = (content.photos || []).filter((p) => isSafeUrl(p.url));
  const wishes = (content.wishes || []).filter(Boolean);
  const yearText = content.year || '';
  const mouthX = w / 2;

  return (
    <div ref={root} className="relative w-full h-screen h-[100dvh] overflow-hidden select-none" style={{ background: '#050a1c' }}>
      <img src={`${P}desk.webp`} alt="" draggable={false} className="absolute inset-0 w-full h-full object-cover pointer-events-none" style={{ objectPosition: '50% 70%' }} />
      <div className="absolute inset-0 pointer-events-none" style={{ background: 'radial-gradient(ellipse at 50% 70%, rgba(0,0,0,0) 45%, rgba(2,4,14,.6) 100%)' }} />

      {/* Words before the card is opened */}
      <motion.div className="absolute left-0 right-0 text-center pointer-events-none px-6" style={{ top: h * 0.2 }}
        initial={false} animate={{ opacity: phase === 'closed' ? 1 : 0, y: phase === 'closed' ? 0 : -14 }} transition={{ duration: 0.5 }}>
        <p className="font-['Great_Vibes']" style={{ fontSize: Math.max(34, Math.min(54, w / 8)), color: '#F6E3B4', textShadow: '0 2px 18px rgba(0,0,0,.8)', lineHeight: 1.1 }}>a New Year note for {content.recipient}</p>
        <motion.p className="font-['Cormorant_Garamond'] italic mt-4" style={{ fontSize: 22, color: '#FFF1D6', textShadow: '0 1px 4px rgba(0,0,0,.9)' }}
          animate={{ opacity: phase === 'closed' ? [0.55, 1, 0.55] : 0 }} transition={phase === 'closed' ? { duration: 2.4, repeat: Infinity } : { duration: 0.3 }}>
          {content.sealHint}
        </motion.p>
      </motion.div>

      {/* Fireworks (their black background disappears with the screen blend) */}
      <div className="absolute inset-0 pointer-events-none" aria-hidden>
        {live.map(({ id, ev }) => <Rocket key={id} ev={ev} w={w} h={h} base={g.base} ox={mouthX} oy={g.mouthY} />)}
      </div>

      {/* The envelope */}
      <div className="absolute pointer-events-none" style={{ left: g.left, top: g.top, width: g.W, height: g.openH, zIndex: 4, filter: 'drop-shadow(0 18px 22px rgba(0,0,0,.55))' }}>
        <motion.img src={`${P}env_closed.webp`} alt="" draggable={false} className="absolute left-0 bottom-0 w-full" initial={false} animate={{ opacity: envOpen ? 0 : 1 }} transition={{ duration: 0.3 }} />
        <motion.img src={`${P}env_open.webp`} alt="" draggable={false} className="absolute left-0 top-0 w-full" initial={false} animate={{ opacity: envOpen ? 1 : 0 }} transition={{ duration: 0.3 }} />
        {/* wax chips when the seal breaks */}
        {phase !== 'closed' && CHIPS.map((c, i) => (
          <motion.span key={i} aria-hidden className="absolute rounded-[3px]" style={{ left: g.W * CLOSED.sealX - 6 * c.s, top: g.openH - g.closedH + g.closedH * CLOSED.sealY - 6 * c.s, width: 12 * c.s, height: 12 * c.s, background: 'linear-gradient(135deg,#f6dc8a,#b98a2c)' }}
            initial={{ x: 0, y: 0, opacity: 0, rotate: 0, scale: 0.6 }}
            animate={{ x: c.dx * 120, y: [0, c.dy * 70 - 50, c.dy * 70 + 150], opacity: [0, 1, 1, 0], rotate: c.rot, scale: 1 }}
            transition={{ duration: 1.1, ease: 'easeOut', delay: 0.05 }} />
        ))}
      </div>
      {/* Golden light from the opening */}
      <motion.img key={flash} src={`${P}glow.webp`} alt="" draggable={false} className="absolute pointer-events-none" aria-hidden
        style={{ left: mouthX - g.W * 0.9, top: g.mouthY - g.W * 0.9, width: g.W * 1.8, mixBlendMode: 'screen', zIndex: 5 }}
        initial={{ opacity: 0, scale: 0.3 }} animate={flash ? { opacity: [0, 1, 0.35], scale: [0.3, 1.1, 0.9] } : { opacity: 0 }} transition={{ duration: 1.2, ease: 'easeOut' }} />

      {/* Tap target over the seal */}
      {phase === 'closed' && (
        <>
          <button type="button" aria-label="Open the envelope" onClick={open} className="absolute focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#FFD25E]"
            style={{ left: g.left, top: g.bottom - g.closedH, width: g.W, height: g.closedH, zIndex: 8, background: 'transparent' }} />
          <motion.span aria-hidden className="absolute rounded-full pointer-events-none"
            style={{ left: g.left + g.W * CLOSED.sealX - g.W * 0.12, top: g.bottom - g.closedH + g.closedH * CLOSED.sealY - g.W * 0.12, width: g.W * 0.24, height: g.W * 0.24, zIndex: 7 }}
            animate={{ boxShadow: ['0 0 0 0 rgba(255,214,120,.6)', '0 0 0 24px rgba(255,214,120,0)'] }} transition={{ duration: 1.8, repeat: Infinity, ease: 'easeOut' }} />
        </>
      )}

      {/* Big greeting in the sky, then the letter below it */}
      <div ref={scroller} className="absolute inset-0 overflow-y-auto overflow-x-hidden" style={{ zIndex: 10, scrollbarWidth: 'none', overscrollBehavior: 'contain', pointerEvents: letter ? 'auto' : 'none' }}
        onTouchStart={() => { touched.current = true; }} onWheel={() => { touched.current = true; }}>
        <div className="relative flex flex-col items-center text-center" style={{ height: h, paddingTop: h * 0.2 }}>
          <motion.div initial={false} animate={hero ? { opacity: 1, y: 0, scale: 1 } : { opacity: 0, y: 14, scale: 0.96 }} transition={{ duration: 1.1, ease: [0.2, 0.7, 0.2, 1] }} style={{ filter: 'drop-shadow(0 4px 22px rgba(0,0,0,.7))' }}>
            <p className="font-['Great_Vibes'] leading-none" style={{ fontSize: Math.max(38, Math.min(88, w / 8.4)), whiteSpace: 'nowrap', backgroundImage: GOLD, WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent', padding: '0 .1em' }}>{content.heading}</p>
            {yearText && <p className="font-['Playfair_Display'] font-black leading-none" style={{ fontSize: Math.max(72, Math.min(170, w / 3)), letterSpacing: '.06em', marginTop: '.12em', backgroundImage: GOLD, WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent' }}>{yearText}</p>}
            {content.recipient && <p className="font-['Cormorant_Garamond'] italic" style={{ fontSize: 24, marginTop: 18, color: '#FFF1D6', textShadow: '0 1px 6px rgba(0,0,0,.9)' }}>for {content.recipient}</p>}
          </motion.div>
        </div>

        <div className="flex justify-center" style={{ padding: '0 0 56px' }}>
          <motion.div initial={false} animate={letter ? { opacity: 1, y: 0 } : { opacity: 0, y: 40 }} transition={{ duration: 0.9, ease: [0.2, 0.7, 0.2, 1] }}
            style={{ width: Lw, minHeight: Lw * 1.5, backgroundImage: `url(${P}paper.webp)`, backgroundSize: '100% 100%', boxShadow: '0 20px 40px rgba(0,0,0,.55), 0 0 0 1px rgba(0,0,0,.25)', padding: `${Lw * 0.15}px ${Lw * 0.14}px ${Lw * 0.13}px`, color: '#1d2547', textAlign: 'left' }}>
            <p className="font-['Great_Vibes'] leading-tight" style={{ fontSize: fs * 2.3, color: '#7a5a14' }}>Dear {content.recipient || 'friend'},</p>
            {paragraphs.map((p, i) => (
              <p key={i} className="font-['Cormorant_Garamond'] font-medium" style={{ fontSize: fs * 1.12, lineHeight: 1.5, marginTop: i === 0 ? fs * 0.8 : fs * 0.75 }}><RichText text={p} strongClassName="font-bold" /></p>
            ))}
            {photos.length > 0 && (
              <div style={{ marginTop: fs * 1.4 }}>
                {content.memoriesTitle && <p className="font-['Great_Vibes'] leading-tight" style={{ fontSize: fs * 1.9, color: '#7a5a14' }}>{content.memoriesTitle}</p>}
                <div className="flex flex-col" style={{ marginTop: fs * 0.8, gap: fs * 1.1 }}>
                  {photos.map((p, i) => (
                    <motion.button key={i} type="button" onClick={() => setZoom(p)} aria-label={p.caption ? `Open photo: ${p.caption}` : `Open photo ${i + 1}`}
                      className="relative block text-left bg-[#fffdf7]" initial={{ opacity: 0, y: 24, rotate: 0 }} whileInView={{ opacity: 1, y: 0, rotate: i % 2 ? 2.4 : -2.4 }} viewport={{ once: true, margin: '-40px', root: scroller }} transition={{ duration: 0.7 }}
                      style={{ width: '82%', alignSelf: i % 2 ? 'flex-end' : 'flex-start', padding: `${fs * 0.55}px ${fs * 0.55}px ${p.caption ? fs * 2.3 : fs * 0.55}px`, boxShadow: '0 8px 18px rgba(60,40,10,.28)' }}>
                      <img src={p.url} alt={p.caption || `Memory ${i + 1}`} draggable={false} className="block w-full object-cover bg-[#eadfce]" style={{ aspectRatio: '1 / 1' }} />
                      {p.caption && <span className="absolute left-3 right-3 font-hand truncate" style={{ bottom: fs * 0.5, fontSize: fs * 1.25, color: '#4a4f6e' }}>{p.caption}</span>}
                    </motion.button>
                  ))}
                </div>
              </div>
            )}
            {wishes.length > 0 && (
              <div style={{ marginTop: fs * 1.3 }}>
                <p className="font-['Great_Vibes'] leading-tight" style={{ fontSize: fs * 1.9, color: '#7a5a14' }}>{content.wishesTitle}</p>
                <ul style={{ marginTop: fs * 0.4 }}>
                  {wishes.map((x, i) => (
                    <li key={i} className="font-['Cormorant_Garamond'] font-medium flex gap-2.5" style={{ fontSize: fs * 1.08, lineHeight: 1.4, marginTop: fs * 0.55 }}>
                      <span aria-hidden style={{ color: '#b98a2c', flex: 'none', transform: 'translateY(1px)' }}>&#10022;</span><span><RichText text={x} strongClassName="font-bold" /></span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <p className="font-['Cormorant_Garamond'] italic" style={{ fontSize: fs * 1.12, marginTop: fs * 1.4, color: '#4a4f6e' }}>{content.closing}</p>
            <p className="font-['Great_Vibes'] leading-tight" style={{ fontSize: fs * 2.4, color: '#7a5a14' }}>{content.signature}</p>
            {content.ps && <p className="font-hand" style={{ fontSize: fs * 1.2, marginTop: fs * 0.6, color: '#4a4f6e' }}>{content.ps}</p>}
            <button type="button" onClick={replay} className="font-['Cormorant_Garamond'] italic block mx-auto underline underline-offset-4" style={{ marginTop: fs * 1.6, fontSize: fs * 1.05, color: '#7a5a14' }}>Light the fireworks again</button>
          </motion.div>
        </div>
      </div>

      {zoom && (
        <motion.div className="absolute inset-0 flex flex-col items-center justify-center p-5" style={{ zIndex: 30, background: 'rgba(3,6,18,.88)' }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} onClick={() => setZoom(null)}>
          <button type="button" aria-label="Close the photo" onClick={() => setZoom(null)} className="absolute w-11 h-11 rounded-full text-2xl leading-none flex items-center justify-center" style={{ top: 12, right: 12, background: 'rgba(251,233,198,.95)', color: '#7a5a14' }}>&times;</button>
          <img src={zoom.url} alt={zoom.caption || 'Memory'} draggable={false} style={{ maxWidth: '100%', maxHeight: '82%', objectFit: 'contain', boxShadow: '0 20px 50px rgba(0,0,0,.6)', border: '8px solid #fffdf7', borderBottomWidth: zoom.caption ? 8 : 8 }} />
          {zoom.caption && <p className="font-hand mt-4 text-center" style={{ fontSize: 24, color: '#F6E3B4' }}>{zoom.caption}</p>}
        </motion.div>
      )}

      <AudioDock variant="gold" />
    </div>
  );
}

/** One rocket climbing out of the envelope, then its burst. */
function Rocket({ ev, w, h, base, ox, oy }: { ev: Ev; w: number; h: number; base: number; ox: number; oy: number }) {
  const tx = ev.x * w, ty = ev.y * h;
  const dur = ev.d ?? Math.max(0.55, Math.min(0.95, (oy - ty) / h * 1.25));
  const Ht = h * 0.46, Wt = Ht * TRAIL.w / TRAIL.h, hf = TRAIL.head / TRAIL.h;
  const S = base * ev.s * SIZE_FIX[ev.k];
  const finale = ev.k === 'finale';
  return (
    <>
      <motion.img src={`${P}trail.webp`} alt="" draggable={false} className="absolute"
        style={{ left: ox - Wt / 2, top: oy - hf * Ht, width: Wt, height: Ht, mixBlendMode: 'screen' }}
        initial={{ x: 0, y: 0, opacity: 0 }} animate={{ x: tx - ox, y: ty - oy, opacity: [0, 1, 1, 0] }}
        transition={{ duration: dur, ease: [0.25, 0.6, 0.4, 1], opacity: { times: [0, 0.12, 0.85, 1], duration: dur } }} />
      <motion.img src={`${P}b_${ev.k}.webp`} alt="" draggable={false} className="absolute"
        style={{ left: tx - S / 2, top: ty - S / 2, width: S, height: S, mixBlendMode: 'screen' }}
        initial={{ scale: 0.1, opacity: 0, y: 0 }}
        animate={{ scale: [0.1, 0.96, 1.05], opacity: [0, 1, 1, 0], y: ev.k === 'willow' || finale ? S * 0.09 : S * 0.03 }}
        transition={{ delay: dur, duration: finale ? 3.2 : 2.5, ease: 'easeOut', scale: { times: [0, 0.2, 1], duration: finale ? 3.2 : 2.5, delay: dur, ease: 'easeOut' }, opacity: { times: [0, 0.14, 0.62, 1], duration: finale ? 3.2 : 2.5, delay: dur } }} />
      <motion.img src={`${P}glow.webp`} alt="" draggable={false} className="absolute"
        style={{ left: tx - S * 0.45, top: ty - S * 0.45, width: S * 0.9, mixBlendMode: 'screen' }}
        initial={{ opacity: 0, scale: 0.4 }} animate={{ opacity: [0, 0.75, 0], scale: [0.4, 1, 1.15] }} transition={{ delay: dur, duration: 0.9, ease: 'easeOut' }} />
    </>
  );
}
