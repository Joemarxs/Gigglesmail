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

// Pictures live in public/pack/new-year-kitten/.
const P = '/pack/new-year-kitten/';
const BOX = { w: 1273, h: 1218, bowX: 0.558, bowY: 0.33 };      // box pictures, in their own pixels
const LID = { w: 1376, h: 916 };
const GOLD = 'linear-gradient(180deg,#fff3c4 0%,#f6d27a 45%,#d9a13a 100%)';

type Kind = 'gold' | 'pink';
interface Ev { t: number; k: Kind; x: number; y: number; s: number; d?: number }
interface Conf { t: number; k: 'c_gold' | 'c_hearts'; s: number; drift: number }

/** The show: when each firework goes up, where (fractions of the screen) and how big. */
const SHOW: Ev[] = [
  { t: 950, k: 'gold', x: 0.5, y: 0.2, s: 0.95 },
  { t: 1550, k: 'pink', x: 0.22, y: 0.34, s: 0.7 },
  { t: 1950, k: 'gold', x: 0.8, y: 0.27, s: 0.66 },
  { t: 2900, k: 'pink', x: 0.76, y: 0.14, s: 0.72 },
  { t: 3500, k: 'gold', x: 0.28, y: 0.17, s: 0.72 },
  { t: 4300, k: 'pink', x: 0.5, y: 0.23, s: 1.2, d: 1 },
];
const CONFETTI: Conf[] = [
  { t: 650, k: 'c_gold', s: 2.5, drift: 0.2 },
  { t: 1400, k: 'c_hearts', s: 2.7, drift: 0.26 },
  { t: 4300, k: 'c_gold', s: 2.9, drift: 0.22 },
];
const AMBIENT: Kind[] = ['gold', 'pink', 'gold', 'pink'];

type Live = { id: number; ev: Ev } | { id: number; conf: Conf };

export default function NewYearKitten({ content }: { content: Content }) {
  const audio = useCardAudio();
  const root = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const timers = useRef<number[]>([]);
  const idc = useRef(0);
  const touched = useRef(false);
  const [size, setSize] = useState({ w: 390, h: 780 });
  const [phase, setPhase] = useState<'closed' | 'opening' | 'read'>('closed');
  const [boxOpen, setBoxOpen] = useState(false);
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
  const portrait = w / h < 0.85;
  const g = (() => {
    const W = Math.min(w * 0.74, 440, h * 0.44);
    const u = W / BOX.w, H = BOX.h * u;
    const bottom = h * (portrait ? 0.885 : 0.9);
    return { W, u, H, bottom, top: bottom - H, left: (w - W) / 2, mouthY: bottom - H * 0.72, base: Math.min(w * 1.05, h * 0.74) };
  })();

  const push = useCallback((item: Live, life: number) => {
    setLive((l) => [...l.slice(-9), item]);
    later(() => setLive((l) => l.filter((x) => x.id !== item.id)), life);
  }, [later]);
  const launch = useCallback((ev: Ev) => push({ id: ++idc.current, ev }, 4200), [push]);
  const confetti = useCallback((conf: Conf) => push({ id: ++idc.current, conf }, 3400), [push]);

  const play = useCallback((from = 0) => {
    const list = reduced.current ? SHOW.filter((e) => e.t === 950 || e.t === 4300) : SHOW;
    list.forEach((ev) => later(() => launch(ev), ev.t - from));
    CONFETTI.forEach((c) => later(() => confetti(c), c.t - from));
  }, [later, launch, confetti]);

  const open = () => {
    if (phase !== 'closed') return;
    setPhase('opening'); audio.start();
    later(() => { setBoxOpen(true); setFlash((n) => n + 1); }, 650);
    play(0);
    later(() => setHero(true), 2600);
    later(() => { setLetter(true); setPhase('read'); }, 5600);
    later(() => {
      const el = scroller.current;
      if (el && !touched.current) el.scrollTo({ top: Math.round(el.clientHeight * 0.86), behavior: 'smooth' });
    }, 8600);
  };

  // Little fireworks keep going in the window while the sky is on screen.
  useEffect(() => {
    if (phase !== 'read' || reduced.current) return;
    let n = 0;
    const id = window.setInterval(() => {
      const el = scroller.current;
      if (el && el.scrollTop > el.clientHeight * 0.5) return;
      const k = AMBIENT[n++ % AMBIENT.length];
      launch({ t: 0, k, x: 0.18 + ((n * 37) % 64) / 100, y: 0.14 + ((n * 23) % 24) / 100, s: 0.55 + ((n * 13) % 20) / 100, d: 0.01 });
    }, 2800);
    return () => window.clearInterval(id);
  }, [phase, launch]);

  const replay = () => {
    const el = scroller.current; if (!el) return;
    touched.current = true;
    el.scrollTo({ top: 0, behavior: 'smooth' });
    later(() => { play(0); setFlash((n) => n + 1); }, 700);
  };

  const hs = Math.min(w, h * 0.62);
  const Lw = Math.min(w * 0.92, 520);
  const fs = Math.max(15.5, Math.min(19, Lw / 24));
  const paragraphs = (content.paragraphs || []).filter(Boolean);
  const photos = (content.photos || []).filter((p) => isSafeUrl(p.url));
  const wishes = (content.wishes || []).filter(Boolean);
  const yearText = content.year || '';
  const mx = w / 2, my = g.mouthY;
  const lidW = g.W * 1.0, lidH = lidW * LID.h / LID.w;

  return (
    <div ref={root} className="relative w-full h-screen h-[100dvh] overflow-hidden select-none" style={{ background: '#070b1d' }}>
      <img src={`${P}${portrait ? 'room_port' : 'room'}.webp`} alt="" draggable={false} className="absolute inset-0 w-full h-full object-cover pointer-events-none" style={{ objectPosition: portrait ? '50% 50%' : '50% 62%' }} />
      <div className="absolute inset-0 pointer-events-none" style={{ background: 'linear-gradient(180deg, rgba(4,7,22,.62) 0%, rgba(4,7,22,.12) 38%, rgba(4,7,22,0) 60%), radial-gradient(ellipse at 50% 75%, rgba(0,0,0,0) 45%, rgba(2,4,14,.55) 100%)' }} />

      {/* Drifting gold sparkle in the air */}
      <motion.img src={`${P}sparkle.webp`} alt="" draggable={false} aria-hidden className="absolute pointer-events-none"
        style={{ left: 0, top: -h * 0.04, width: Math.max(w, h * 1.78), height: h * 1.08, objectFit: 'cover', mixBlendMode: 'screen', zIndex: 1 }}
        initial={false} animate={{ opacity: phase === 'closed' ? 0.5 : 0.85, y: [0, -h * 0.03, 0] }} transition={{ opacity: { duration: 1 }, y: { duration: 14, repeat: Infinity, ease: 'easeInOut' } }} />

      {/* Words before the card is opened */}
      <motion.div className="absolute left-0 right-0 text-center pointer-events-none px-6" style={{ top: h * 0.11, zIndex: 3 }}
        initial={false} animate={{ opacity: phase === 'closed' ? 1 : 0, y: phase === 'closed' ? 0 : -14 }} transition={{ duration: 0.5 }}>
        <p className="font-bubblegum" style={{ fontSize: Math.max(26, Math.min(46, hs / 11)), color: '#FFE9B8', textShadow: '0 2px 16px rgba(0,0,0,.85)', lineHeight: 1.15 }}>a New Year surprise for {content.recipient}</p>
        <motion.p className="font-nunito font-bold mt-3 inline-block rounded-full" style={{ fontSize: 17, color: '#FFF4DC', textShadow: '0 1px 5px rgba(0,0,0,.9)', background: 'rgba(6,10,28,.55)', padding: '6px 16px' }}
          animate={{ opacity: phase === 'closed' ? [0.55, 1, 0.55] : 0 }} transition={phase === 'closed' ? { duration: 2.4, repeat: Infinity } : { duration: 0.3 }}>
          {content.sealHint}
        </motion.p>
      </motion.div>

      {/* Fireworks and confetti (their black background disappears with the screen blend) */}
      <div className="absolute inset-0 pointer-events-none" aria-hidden>
        {live.map((it) => 'ev' in it
          ? <Rocket key={it.id} ev={it.ev} w={w} h={h} base={g.base} ox={mx} oy={my} />
          : <Confetti key={it.id} c={it.conf} ox={mx} oy={my} W={g.W} h={h} />)}
      </div>

      {/* Soft shadow on the floor */}
      <div className="absolute pointer-events-none" aria-hidden style={{ left: mx - g.W * 0.56, top: g.bottom - g.W * 0.09, width: g.W * 1.12, height: g.W * 0.18, borderRadius: '50%', background: 'radial-gradient(ellipse at center, rgba(0,0,0,.62) 0%, rgba(0,0,0,0) 70%)', zIndex: 3 }} />

      {/* The gift box */}
      <motion.div className="absolute pointer-events-none" style={{ left: g.left, top: g.top, width: g.W, height: g.H, zIndex: 4, transformOrigin: '50% 100%', filter: 'drop-shadow(0 14px 18px rgba(0,0,0,.5))' }}
        initial={false}
        animate={phase === 'closed' ? { y: [0, -5, 0], rotate: 0 } : phase === 'opening' && !boxOpen ? { y: [0, -7, 0, -7, 0, -4, 0, 0], rotate: [0, -5, 5, -6, 6, -4, 4, 0] } : { y: 0, rotate: 0 }}
        transition={phase === 'closed' ? { duration: 2.6, repeat: Infinity, ease: 'easeInOut' } : { duration: 0.65, ease: 'easeInOut' }}>
        <img src={`${P}box_closed.webp`} alt="" draggable={false} className="absolute left-0 top-0 w-full" style={{ opacity: boxOpen ? 0 : 1 }} />
        <motion.img src={`${P}box_open.webp`} alt="" draggable={false} className="absolute left-0 top-0 w-full" style={{ opacity: boxOpen ? 1 : 0, transformOrigin: '50% 100%' }}
          initial={false} animate={boxOpen ? { scale: [0.9, 1.07, 0.98, 1], y: [0, -g.H * 0.03, 0, 0] } : { scale: 1, y: 0 }} transition={{ duration: 0.75, ease: 'easeOut' }} />
      </motion.div>

      {/* The lid flying away */}
      {boxOpen && (
        <motion.img src={`${P}lid.webp`} alt="" draggable={false} aria-hidden className="absolute pointer-events-none"
          style={{ left: mx - lidW / 2, top: g.top + g.H * 0.04, width: lidW, height: lidH, zIndex: 5, filter: 'drop-shadow(0 10px 14px rgba(0,0,0,.45))' }}
          initial={{ x: 0, y: 0, rotate: 0, opacity: 1 }}
          animate={{ x: [0, w * 0.12, w * 0.6], y: [0, -h * 0.36, h * 0.1], rotate: [0, 16, 75], opacity: [1, 1, 0] }}
          transition={{ duration: 1.25, ease: 'easeOut', times: [0, 0.45, 1] }} />
      )}
      {/* Warm flash when the lid pops */}
      <motion.img key={flash} src={`${P}glow.webp`} alt="" draggable={false} className="absolute pointer-events-none" aria-hidden
        style={{ left: mx - g.W * 0.8, top: my - g.W * 0.8, width: g.W * 1.6, mixBlendMode: 'screen', zIndex: 6 }}
        initial={{ opacity: 0, scale: 0.3 }} animate={flash ? { opacity: [0, 1, 0.3], scale: [0.3, 1.1, 0.95] } : { opacity: 0 }} transition={{ duration: 1.1, ease: 'easeOut' }} />

      {/* Tap target over the bow */}
      {phase === 'closed' && (
        <>
          <button type="button" aria-label="Open the gift box" onClick={open} className="absolute focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#FFD25E]"
            style={{ left: g.left, top: g.top, width: g.W, height: g.H, zIndex: 8, background: 'transparent' }} />
          <motion.span aria-hidden className="absolute rounded-full pointer-events-none"
            style={{ left: g.left + g.W * BOX.bowX - g.W * 0.11, top: g.top + g.H * BOX.bowY - g.W * 0.11, width: g.W * 0.22, height: g.W * 0.22, zIndex: 7 }}
            animate={{ boxShadow: ['0 0 0 0 rgba(255,214,120,.65)', '0 0 0 22px rgba(255,214,120,0)'] }} transition={{ duration: 1.8, repeat: Infinity, ease: 'easeOut' }} />
        </>
      )}

      {/* Big greeting in the sky, then the letter below it */}
      <div ref={scroller} className="absolute inset-0 overflow-y-auto overflow-x-hidden" style={{ zIndex: 10, scrollbarWidth: 'none', overscrollBehavior: 'contain', pointerEvents: letter ? 'auto' : 'none' }}
        onTouchStart={() => { touched.current = true; }} onWheel={() => { touched.current = true; }}>
        <div className="relative flex flex-col items-center text-center" style={{ height: h, paddingTop: h * 0.1 }}>
          <motion.div initial={false} animate={hero ? { opacity: 1, y: 0, scale: 1 } : { opacity: 0, y: 14, scale: 0.94 }} transition={{ duration: 1.0, ease: [0.2, 0.7, 0.2, 1] }} style={{ filter: 'drop-shadow(0 4px 20px rgba(0,0,0,.75))' }}>
            <p className="font-bubblegum leading-none" style={{ fontSize: Math.max(32, Math.min(74, hs / 8.8)), whiteSpace: 'nowrap', backgroundImage: GOLD, WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent', padding: '0 .1em' }}>{content.heading}</p>
            {yearText && <p className="font-bubblegum leading-none" style={{ fontSize: Math.max(70, Math.min(124, hs / 3.1)), letterSpacing: '.05em', marginTop: '.1em', backgroundImage: GOLD, WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent' }}>{yearText}</p>}
            {content.recipient && <p className="font-nunito font-semibold" style={{ fontSize: 21, marginTop: 14, color: '#FFF1D6', textShadow: '0 1px 6px rgba(0,0,0,.9)' }}>for {content.recipient}</p>}
          </motion.div>
        </div>

        <div className="flex justify-center" style={{ padding: '0 0 56px' }}>
          <motion.div initial={false} animate={letter ? { opacity: 1, y: 0 } : { opacity: 0, y: 40 }} transition={{ duration: 0.9, ease: [0.2, 0.7, 0.2, 1] }}
            style={{ width: Lw, minHeight: Lw * 1.5, backgroundImage: `url(${P}paper.webp)`, backgroundSize: '100% 100%', boxShadow: '0 20px 40px rgba(0,0,0,.55), 0 0 0 1px rgba(0,0,0,.25)', padding: `${Lw * 0.15}px ${Lw * 0.14}px ${Lw * 0.13}px`, color: '#1d2547', textAlign: 'left' }}>
            <p className="font-['Great_Vibes'] leading-tight" style={{ fontSize: fs * 2.3, color: '#7a5a14' }}>Dear {content.recipient || 'friend'},</p>
            <Postcard src={`${P}banner_top.webp`} tilt={-1.6} fs={fs} on={letter} delay={0.35} />
            {paragraphs.map((p, i) => (
              <p key={i} className="font-['Cormorant_Garamond'] font-medium" style={{ fontSize: fs * 1.12, lineHeight: 1.5, marginTop: i === 0 ? fs * 1.1 : fs * 0.75 }}><RichText text={p} strongClassName="font-bold" /></p>
            ))}
            {photos.length > 0 && (
              <div style={{ marginTop: fs * 1.4 }}>
                {content.memoriesTitle && <p className="font-['Great_Vibes'] leading-tight" style={{ fontSize: fs * 1.9, color: '#7a5a14' }}>{content.memoriesTitle}</p>}
                <div className="flex flex-col" style={{ marginTop: fs * 0.8, gap: fs * 1.1 }}>
                  {photos.map((p, i) => (
                    <motion.button key={i} type="button" onClick={() => setZoom(p)} aria-label={p.caption ? `Open photo: ${p.caption}` : `Open photo ${i + 1}`}
                      className="relative block text-left bg-[#fffdf7]" initial={false} animate={letter ? { opacity: 1, y: 0, rotate: i % 2 ? 2.4 : -2.4 } : { opacity: 0, y: 24, rotate: 0 }} transition={{ duration: 0.7, delay: letter ? 0.5 + i * 0.15 : 0 }}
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
            <Postcard src={`${P}banner_end.webp`} tilt={1.5} fs={fs} on={letter} delay={0.2} top={fs * 1.8} />
            <button type="button" onClick={replay} className="font-['Cormorant_Garamond'] italic block mx-auto underline underline-offset-4" style={{ marginTop: fs * 1.5, fontSize: fs * 1.05, color: '#7a5a14' }}>Pop the box again</button>
          </motion.div>
        </div>
      </div>

      {zoom && (
        <motion.div className="absolute inset-0 flex flex-col items-center justify-center p-5" style={{ zIndex: 30, background: 'rgba(3,6,18,.88)' }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} onClick={() => setZoom(null)}>
          <button type="button" aria-label="Close the photo" onClick={() => setZoom(null)} className="absolute w-11 h-11 rounded-full text-2xl leading-none flex items-center justify-center" style={{ top: 12, right: 12, background: 'rgba(251,233,198,.95)', color: '#7a5a14' }}>&times;</button>
          <img src={zoom.url} alt={zoom.caption || 'Memory'} draggable={false} style={{ maxWidth: '100%', maxHeight: '82%', objectFit: 'contain', boxShadow: '0 20px 50px rgba(0,0,0,.6)', border: '8px solid #fffdf7' }} />
          {zoom.caption && <p className="font-hand mt-4 text-center" style={{ fontSize: 24, color: '#F6E3B4' }}>{zoom.caption}</p>}
        </motion.div>
      )}

      <AudioDock variant="gold" />
    </div>
  );
}

/** A little tilted photo print with a strip of tape on top. */
function Postcard({ src, tilt, fs, on, delay, top }: { src: string; tilt: number; fs: number; on: boolean; delay: number; top?: number }) {
  return (
    <motion.div className="relative bg-[#fffdf7]" aria-hidden initial={false}
      animate={on ? { opacity: 1, y: 0, rotate: tilt } : { opacity: 0, y: 24, rotate: 0 }} transition={{ duration: 0.7, delay: on ? delay : 0 }}
      style={{ marginTop: top ?? fs * 1.1, padding: fs * 0.5, boxShadow: '0 8px 18px rgba(60,40,10,.28)' }}>
      <span className="absolute" style={{ left: '50%', top: -fs * 0.55, width: fs * 4.2, height: fs * 1.2, transform: 'translateX(-50%) rotate(-3deg)', background: 'rgba(244,205,150,.78)', boxShadow: '0 1px 2px rgba(0,0,0,.15)' }} />
      <img src={src} alt="" draggable={false} className="block w-full" style={{ aspectRatio: '16 / 9', objectFit: 'cover' }} />
    </motion.div>
  );
}

/** Confetti bursting out of the box. */
function Confetti({ c, ox, oy, W, h }: { c: Conf; ox: number; oy: number; W: number; h: number }) {
  const S = W * c.s;
  return (
    <motion.img src={`${P}${c.k}.webp`} alt="" draggable={false} className="absolute"
      style={{ left: ox - S / 2, top: oy - S / 2, width: S, height: S, mixBlendMode: 'screen' }}
      initial={{ scale: 0.12, opacity: 0, y: 0 }}
      animate={{ scale: [0.12, 1, 1.12], opacity: [0, 1, 1, 0], y: [0, -S * 0.12, h * c.drift] }}
      transition={{ duration: 2.8, ease: 'easeOut', scale: { times: [0, 0.22, 1], duration: 2.8 }, opacity: { times: [0, 0.1, 0.65, 1], duration: 2.8 }, y: { times: [0, 0.22, 1], duration: 2.8 } }} />
  );
}

/** A spark climbing out of the box, then the firework it makes. */
function Rocket({ ev, w, h, base, ox, oy }: { ev: Ev; w: number; h: number; base: number; ox: number; oy: number }) {
  const tx = ev.x * w, ty = ev.y * h;
  const dur = ev.d !== undefined ? ev.d : Math.max(0.55, Math.min(0.95, (oy - ty) / h * 1.25));
  const S = base * ev.s;
  const finale = ev.s > 1;
  const streak = dur > 0.1;
  return (
    <>
      {streak && (
        <motion.span className="absolute rounded-full" style={{ left: ox - 2, top: oy - 40, width: 4, height: 54, background: 'linear-gradient(180deg, rgba(255,246,214,0) 0%, #ffe39a 70%, #fff 100%)', boxShadow: '0 0 12px 3px rgba(255,210,120,.65)', mixBlendMode: 'screen' }}
          initial={{ x: 0, y: 0, opacity: 0 }} animate={{ x: tx - ox, y: ty - oy, opacity: [0, 1, 1, 0] }}
          transition={{ duration: dur, ease: [0.25, 0.6, 0.4, 1], opacity: { times: [0, 0.12, 0.85, 1], duration: dur } }} />
      )}
      <motion.img src={`${P}b_${ev.k}.webp`} alt="" draggable={false} className="absolute"
        style={{ left: tx - S / 2, top: ty - S / 2, width: S, height: S, mixBlendMode: 'screen' }}
        initial={{ scale: 0.1, opacity: 0, y: 0 }}
        animate={{ scale: [0.1, 0.96, 1.05], opacity: [0, 1, 1, 0], y: S * (finale ? 0.09 : 0.05) }}
        transition={{ delay: dur, duration: finale ? 3.2 : 2.5, ease: 'easeOut', scale: { times: [0, 0.2, 1], duration: finale ? 3.2 : 2.5, delay: dur, ease: 'easeOut' }, opacity: { times: [0, 0.14, 0.62, 1], duration: finale ? 3.2 : 2.5, delay: dur } }} />
      <motion.img src={`${P}glow.webp`} alt="" draggable={false} className="absolute"
        style={{ left: tx - S * 0.45, top: ty - S * 0.45, width: S * 0.9, mixBlendMode: 'screen' }}
        initial={{ opacity: 0, scale: 0.4 }} animate={{ opacity: [0, 0.7, 0], scale: [0.4, 1, 1.15] }} transition={{ delay: dur, duration: 0.9, ease: 'easeOut' }} />
    </>
  );
}
