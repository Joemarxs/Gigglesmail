import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, animate, motion, useMotionValue, useTransform } from 'framer-motion';
import { Calendar, ChevronLeft, ChevronRight, Plus, X } from 'lucide-react';
import { AudioDock, useCardAudio } from '@/templates/shared/audio';
import { RichText, isSafeUrl } from '@/templates/shared/RichText';
import { downloadIcs, googleUrl, weddingEvents, type CalEvent } from './calendar';

/** Same names as the "key" of every field in card.json. */
interface Content {
  partner1: string; partner2: string; photos: { url: string; caption: string }[];
  recipient: string; sealHint: string; intro: string; request: string; welcome: string;
  dateText: string; timeText: string; dateISO: string; timezone: string;
  venue: string; address: string; mapLink: string;
  schedule: { time: string; title: string; note: string }[];
  dressCode: string; rsvpPhone: string; rsvpBy: string;
}

// Pictures live in public/pack/wedding-suite/.
const P = '/pack/wedding-suite/';
const GOLD = '#A58640', GOLD_SOFT = '#C9B073', SAGE = '#56664A', INK = '#3D3A2D', MUTED = '#7B7560';
const sleep = (ms: number) => new Promise<void>((r) => window.setTimeout(r, ms));
const clamp = (x: number, a: number, b: number) => Math.min(Math.max(x, a), b);
const face = { backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden' } as const;
const FILL = 'absolute inset-0 w-full h-full pointer-events-none select-none';
const SCRIPT = "font-['Great_Vibes']", SERIF = "font-['Cormorant_Garamond']";

// The envelope picture is 1492 x 1054. The flap hangs from the top edge and is 792 high.
const EW = 1492, EH = 1054, FLAP_H = 792, FRONT_H = 794;
const CARD_AR = 847 / 1186;                       // the invitation card picture
const BOW_W = 0.31, BOW_KNOT = 0.34;              // bow width (fraction of the envelope) and where its knot sits inside the picture
const BAND = { v: 0.5, h: 0.085 };                // the ribbon around the envelope
const TAB_H = 50;

/** A guest's name from the share link (?to=Name), so one card can greet each person. */
function guestFromLink() {
  try { return (new URLSearchParams(window.location.search).get('to') || '').trim().slice(0, 40); } catch { return ''; }
}

type Phase = 'closed' | 'untying' | 'opening' | 'rising' | 'lifting' | 'ready';
type TabId = 'invite' | 'day' | 'photos' | 'details';

export default function WeddingSuite({ content }: { content: Content }) {
  const audio = useCardAudio();
  const root = useRef<HTMLDivElement>(null);
  const alive = useRef(true);
  const petalsEl = useRef<HTMLCanvasElement>(null);
  const burst = useRef<(() => void) | null>(null);
  const [size, setSize] = useState({ w: 390, h: 780 });
  const [phase, setPhase] = useState<Phase>('closed');
  const [flapUp, setFlapUp] = useState(false);
  const [tab, setTab] = useState<TabId>('invite');
  const [lightbox, setLightbox] = useState<number | null>(null);
  const [cal, setCal] = useState<{ ev: CalEvent; remind: string } | null>(null);
  const guest = useMemo(guestFromLink, []);
  const who = guest || (content.recipient || '').trim();
  const reduce = useMemo(() => { try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; } }, []);

  const flap = useMotionValue(0);
  const bowK = useMotionValue(0), bandK = useMotionValue(0), tagO = useMotionValue(1);
  const rise = useMotionValue(0), envK = useMotionValue(0), tabsO = useMotionValue(0), dim = useMotionValue(0);

  useLayoutEffect(() => {
    const el = root.current; if (!el) return;
    const read = () => setSize({ w: el.clientWidth || window.innerWidth, h: el.clientHeight || window.innerHeight });
    read();
    const ro = new ResizeObserver(read); ro.observe(el);
    return () => ro.disconnect();
  }, []);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  useEffect(() => {
    ['table', 'table_p', 'body', 'flap_front', 'lining', 'inside', 'card', 'bow', 'petals'].forEach((n) => { const i = new Image(); i.src = `${P}${n}.webp`; });
  }, []);
  useEffect(() => flap.on('change', (v) => { if (v > 92) setFlapUp(true); }), [flap]);

  // Everything is laid out from the screen size, so nothing is ever cropped.
  const g = useMemo(() => {
    const { w, h } = size;
    const envW = Math.min(w * 0.9, (h * 0.46) / (EH / EW), 700), envH = (envW * EH) / EW, flapPx = (envW * FLAP_H) / EW;
    const envL = (w - envW) / 2;
    const envTop = clamp(h * 0.52 - envH / 2, flapPx * 0.98 + 14, h - envH - 72);
    const availH = h - TAB_H - 46;
    const cardH = Math.min(availH, (w * 0.94) / CARD_AR, 800), cardW = cardH * CARD_AR;
    const cardTop = Math.max(14, (h - (cardH + TAB_H + 12)) / 2), cardLeft = (w - cardW) / 2;
    const ch0 = envH * 0.74, s0 = ch0 / cardH;
    const cy0 = envTop + envH * 0.95 - ch0 / 2;       // the card standing in the envelope
    const cy1 = envTop - envH * 0.19 + ch0 / 2;       // lifted out, clear of the front of the envelope
    const cyH = cardTop + cardH / 2;                  // where it ends up
    return { w, h, envW, envH, envL, envTop, flapPx, cardW, cardH, cardTop, cardLeft, s0, dy0: cy0 - cyH, dy1: cy1 - cyH, u: clamp(cardW / 366, 0.82, 1.5), portrait: w / h < 1 };
  }, [size]);
  const gRef = useRef(g); gRef.current = g;

  const suiteY = useTransform(rise, [0, 1, 2], [g.dy0, g.dy1, 0]);
  const suiteS = useTransform(rise, [0, 1, 2], [g.s0, g.s0, 1]);
  const envY = useTransform(envK, [0, 1], [0, g.h * 0.12]);
  const envO = useTransform(envK, [0, 0.8, 1], [1, 0.5, 0]);
  const envS = useTransform(envK, [0, 1], [1, 0.92]);
  const contentO = useTransform(rise, [1.25, 1.85], [0, 1]);
  const decorO = useTransform(rise, [1.5, 2], [0, 1]);
  const dimBg = useTransform(dim, (v) => `rgba(52,46,30,${(v * 0.2).toFixed(3)})`);
  // the ribbon and the bow
  const bowO = useTransform(bowK, [0, 0.45, 1], [1, 1, 0]);
  const bowS = useTransform(bowK, [0, 0.22, 1], [1, 1.08, 0.6]);
  const bowRot = useTransform(bowK, [0, 1], [0, -12]);
  const bowY = useTransform(bowK, [0, 1], [0, -g.envH * 0.1]);
  const bandY = useTransform(bandK, [0, 1], [0, g.envH * 0.68]);
  const bandO = useTransform(bandK, [0, 0.6, 1], [1, 1, 0]);

  const open = async () => {
    if (phase !== 'closed') return;
    setPhase('untying'); audio.start();
    animate(tagO, 0, { duration: 0.4 });
    animate(bowK, 1, { duration: reduce ? 0.2 : 0.95, ease: [0.4, 0, 0.2, 1] });
    animate(bandK, 1, { duration: reduce ? 0.2 : 1.0, delay: reduce ? 0 : 0.25, ease: [0.5, 0, 0.9, 0.6] });
    await sleep(reduce ? 250 : 900); if (!alive.current) return;
    setPhase('opening');
    animate(flap, 180, { duration: reduce ? 0.3 : 1.5, ease: [0.45, 0.05, 0.25, 1] });
    await sleep(reduce ? 300 : 800); if (!alive.current) return;
    if (!reduce) burst.current?.();
    await sleep(reduce ? 200 : 750); if (!alive.current) return;
    setPhase('rising');
    animate(rise, 1, { duration: reduce ? 0.3 : 1.3, ease: [0.3, 0.1, 0.2, 1] });
    await sleep(reduce ? 350 : 1450); if (!alive.current) return;
    setPhase('lifting');
    animate(rise, 2, { duration: reduce ? 0.3 : 1.5, ease: [0.4, 0, 0.2, 1] });
    animate(envK, 1, { duration: reduce ? 0.3 : 1.3, ease: [0.4, 0, 0.6, 1] });
    animate(dim, 1, { duration: 1.2 });
    await sleep(reduce ? 350 : 1100); if (!alive.current) return;
    animate(tabsO, 1, { duration: 0.6 });
    await sleep(reduce ? 100 : 500); if (!alive.current) return;
    setPhase('ready');
  };

  const replay = () => {
    setPhase('closed'); setFlapUp(false); setTab('invite'); setLightbox(null); setCal(null);
    flap.set(0); bowK.set(0); bandK.set(0); tagO.set(1); rise.set(0); envK.set(0); tabsO.set(0); dim.set(0);
  };

  // Rose petals and eucalyptus leaves burst out of the envelope and drift down.
  useEffect(() => {
    const cv = petalsEl.current; if (!cv) return;
    const sheet = new Image(); sheet.src = `${P}petals.webp`;
    type Bit = { x: number; y: number; vx: number; vy: number; s: number; sp: number; rot: number; ph: number; fl: number; cell: number; fall: number; sw: number };
    let bits: Bit[] = [], raf = 0, last = 0, t = 0;
    const draw = (now: number) => {
      const dt = Math.min((now - last) / 1000 || 0.016, 0.05); last = now; t += dt;
      const G = gRef.current, dpr = Math.min(window.devicePixelRatio || 1, 2);
      const W = Math.round(G.w), H = Math.round(G.h);
      if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
      const c = cv.getContext('2d'); if (!c) return;
      c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
      for (const b of bits) {
        b.vy += (b.fall - b.vy) * 1.5 * dt + 360 * dt * (b.vy < b.fall ? 1 : 0);
        b.vx += (Math.sin(t * b.sw + b.ph) * 38 - b.vx) * 1.1 * dt;
        b.x += b.vx * dt; b.y += b.vy * dt; b.rot += b.sp * dt; b.fl += dt * (2.2 + b.sw * 0.3);
        const squash = Math.max(0.28, Math.abs(Math.cos(b.fl)));
        c.save(); c.translate(b.x, b.y); c.rotate(b.rot); c.scale(1, squash);
        c.globalAlpha = clamp((H + 40 - b.y) / 120, 0, 1) * 0.95;
        c.drawImage(sheet, (b.cell % 6) * 128, Math.floor(b.cell / 6) * 128, 128, 128, -b.s / 2, -b.s / 2, b.s, b.s);
        c.restore();
      }
      bits = bits.filter((b) => b.y < H + 50);
      if (bits.length) raf = requestAnimationFrame(draw); else { c.clearRect(0, 0, W, H); raf = 0; }
    };
    burst.current = () => {
      const G = gRef.current, k = clamp(G.envW / 380, 0.8, 1.6);
      const add = (n: number) => {
        for (let i = 0; i < n; i++) {
          const leaf = Math.random() < 0.34;
          bits.push({
            x: G.envL + G.envW * (0.3 + Math.random() * 0.4), y: G.envTop + G.envH * (0.1 + Math.random() * 0.2),
            vx: (Math.random() - 0.5) * 460 * k, vy: -(300 + Math.random() * 430) * k, s: (leaf ? 30 + Math.random() * 14 : 36 + Math.random() * 20) * k,
            sp: (Math.random() - 0.5) * 5, rot: Math.random() * 6.28, ph: Math.random() * 6.28, fl: Math.random() * 6.28, sw: 1 + Math.random() * 1.6,
            cell: leaf ? 10 + Math.floor(Math.random() * 10) : Math.floor(Math.random() * 10), fall: (115 + Math.random() * 90) * k,
          });
        }
        if (!raf) { last = performance.now(); raf = requestAnimationFrame(draw); }
      };
      add(16); window.setTimeout(() => alive.current && add(14), 260); window.setTimeout(() => alive.current && add(10), 620);
    };
    return () => { cancelAnimationFrame(raf); burst.current = null; };
  }, []);

  const tabs = useMemo(() => {
    const hasDay = (content.schedule || []).some((r) => r.title);
    const hasPhotos = (content.photos || []).some((p) => isSafeUrl(p.url));
    return [
      { id: 'invite' as TabId, label: 'Invitation' },
      ...(hasDay ? [{ id: 'day' as TabId, label: 'The Day' }] : []),
      ...(hasPhotos ? [{ id: 'photos' as TabId, label: 'Our Moments' }] : []),
      { id: 'details' as TabId, label: 'Details' },
    ];
  }, [content.schedule, content.photos]);

  const names = [content.partner1, content.partner2].map((s) => (s || '').trim()).filter(Boolean).join(' & ') || 'Our wedding';
  const events = useMemo(() => weddingEvents({
    names, dateISO: content.dateISO || '', timezone: content.timezone || 'Africa/Nairobi', venue: content.venue || '', address: content.address || '',
    mapLink: content.mapLink || '', welcome: content.welcome || '', schedule: (content.schedule || []).map((r) => ({ time: r.time || '', title: r.title || '', note: r.note || '' })),
  }), [names, content]);
  const askCal = (ev: CalEvent | null | undefined) => {
    if (!ev) return;
    setCal({ ev, remind: (ev.remindMinutes || 0) >= 1440 ? 'a day' : 'an hour' });
  };

  const envT = { y: envY, opacity: envO, scale: envS };
  const envBox = { left: g.envL, top: g.envTop, width: g.envW, height: g.envH };
  const flapH = (g.envW * FLAP_H) / EW;
  const bowW = g.envW * BOW_W, bandTop = g.envH * (BAND.v - BAND.h / 2), bandH = g.envH * BAND.h;
  const label = who ? `For ${who}` : names;
  const labelSize = Math.min(g.envW * 0.078, (g.envW * 0.6) / (label.length * 0.43));
  const frontOver = phase === 'closed' || phase === 'untying' || phase === 'opening' || phase === 'rising';

  return (
    <div ref={root} className="relative w-full h-screen h-[100dvh] overflow-hidden select-none" style={{ background: '#E9E1CF', color: INK }}>
      {/* ───────── the linen table ───────── */}
      <img src={`${P}${g.portrait ? 'table_p' : 'table'}.webp`} alt="" draggable={false} className="absolute inset-0 w-full h-full object-cover pointer-events-none" />
      <motion.div className="absolute inset-0 pointer-events-none" style={{ background: dimBg }} />

      {/* ───────── the envelope: inside, flap, front ───────── */}
      <motion.div aria-hidden className="absolute pointer-events-none" style={{ ...envBox, ...envT, zIndex: 1 }}>
        <div className="absolute" style={{ left: '0.3%', right: '0.3%', top: '14%', bottom: '0.4%', boxShadow: '0 28px 40px -8px rgba(70,56,30,.45), 0 4px 10px rgba(70,56,30,.3)' }} />
        <div className="absolute" style={{ left: '0.3%', right: '0.3%', top: 0, bottom: '0.4%', clipPath: 'polygon(0 0, 99.6% 0, 97.4% 13.7%, 100% 13.7%, 100% 100%, 0 100%)', background: `linear-gradient(to bottom, rgba(24,36,28,.75), rgba(24,36,28,0) 42%), url(${P}inside.webp) center / cover, #8c9a82` }} />
      </motion.div>

      <motion.div className="absolute pointer-events-none" style={{ ...envBox, ...envT, zIndex: flapUp ? 2 : 6, perspective: g.envW * 1.7, perspectiveOrigin: '50% 0%' }}>
        <motion.div className="absolute left-0 top-0 w-full" style={{ height: flapH, rotateX: flap, transformOrigin: '50% 0%', transformStyle: 'preserve-3d' }}>
          <div className="absolute left-0 top-0 w-full" style={{ ...face, height: (g.envW * FRONT_H) / EW }}>
            <img src={`${P}flap_front.webp`} alt="" draggable={false} className="w-full h-full block pointer-events-none" style={{ filter: 'drop-shadow(0 4px 5px rgba(70,50,20,.28))' }} />
          </div>
          <div className="absolute inset-0" style={{ ...face, transform: 'rotateY(180deg)' }}>
            <img src={`${P}lining.webp`} alt="" draggable={false} className={FILL} style={{ transform: 'rotate(180deg)' }} />
          </div>
        </motion.div>
      </motion.div>

      <motion.div aria-hidden className="absolute pointer-events-none" style={{ ...envBox, ...envT, zIndex: frontOver ? 5 : 3 }}>
        <img src={`${P}body.webp`} alt="" draggable={false} className={FILL} />
        <motion.p className={`${SCRIPT} absolute left-0 right-0 text-center whitespace-nowrap`} style={{ top: '84%', fontSize: labelSize, lineHeight: 1.1, color: '#8B7036', opacity: tagO, textShadow: '0 1px 0 rgba(255,255,255,.55)' }}>
          {label}
        </motion.p>
      </motion.div>

      {/* ───────── the ribbon and bow ───────── */}
      {(phase === 'closed' || phase === 'untying') && (
        <div className="absolute" style={{ ...envBox, zIndex: 7, pointerEvents: 'none' }}>
          <motion.div aria-hidden className="absolute" style={{ left: '-0.8%', right: '-0.8%', top: bandTop, height: bandH, y: bandY, opacity: bandO,
            background: 'linear-gradient(to bottom, #b4917b 0%, #d9c3ad 22%, #f3e6d8 50%, #dcc7b2 76%, #b08d78 100%)', boxShadow: '0 3px 6px rgba(70,50,30,.35), inset 0 0 0 1px rgba(255,255,255,.18)' }}>
            <div className="absolute inset-0" style={{ background: 'linear-gradient(90deg, rgba(60,40,25,.28), rgba(60,40,25,0) 3%, rgba(60,40,25,0) 97%, rgba(60,40,25,.28))' }} />
          </motion.div>
          <motion.img src={`${P}bow.webp`} alt="" draggable={false} className="absolute pointer-events-none select-none"
            style={{ left: g.envW * (0.5 - BOW_W / 2), width: bowW, top: g.envH * BAND.v - bowW * BOW_KNOT, opacity: bowO, scale: bowS, rotate: bowRot, y: bowY, transformOrigin: `50% ${BOW_KNOT * 100}%`, filter: 'drop-shadow(0 6px 7px rgba(70,50,30,.38))' }} />
        </div>
      )}
      {phase === 'closed' && (
        <>
          <button type="button" aria-label="Untie the ribbon and open the envelope" onClick={open} className="absolute focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#A58640]"
            style={{ ...envBox, zIndex: 8, background: 'transparent', cursor: 'pointer' }} />
          <motion.p className={`${SERIF} absolute left-0 right-0 text-center italic px-4`}
            style={{ top: g.envTop + g.envH + Math.max(18, g.h * 0.04), fontSize: 23, fontWeight: 600, color: '#3A3626', zIndex: 8 }}
            animate={{ opacity: [0.55, 1, 0.55] }} transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}>
            {content.sealHint || 'Tap the ribbon to open'}
          </motion.p>
        </>
      )}

      {/* ───────── the invitation suite (rises out of the envelope) ───────── */}
      <motion.div className="absolute" style={{ left: g.cardLeft, top: g.cardTop, width: g.cardW, height: g.cardH, y: suiteY, scale: suiteS, transformOrigin: '50% 50%', zIndex: 4, pointerEvents: phase === 'ready' ? 'auto' : 'none' }}>
        <Suite c={content} g={g} tab={tab} tabs={tabs} setTab={setTab} guest={who} contentO={contentO} decorO={decorO} events={events}
          onCal={askCal} onPhoto={(i) => setLightbox(i)} onReplay={replay} ready={phase === 'ready'} />
      </motion.div>

      <motion.div className="absolute left-0 right-0 flex justify-center" style={{ top: g.cardTop + g.cardH + 12, height: TAB_H - 6, opacity: tabsO, zIndex: 5, pointerEvents: phase === 'ready' ? 'auto' : 'none' }}>
        <TabBar tabs={tabs} tab={tab} setTab={setTab} />
      </motion.div>

      <canvas ref={petalsEl} aria-hidden className="absolute inset-0 w-full h-full pointer-events-none" style={{ zIndex: 20 }} />

      <AnimatePresence>
        {lightbox !== null && <Lightbox key="lb" photos={(content.photos || []).filter((p) => isSafeUrl(p.url))} index={lightbox} setIndex={setLightbox} />}
        {cal && <CalendarSheet key="cal" ev={cal.ev} remind={cal.remind} tz={content.timezone || 'Africa/Nairobi'} onClose={() => setCal(null)} />}
      </AnimatePresence>

      <AudioDock variant="gold" />
    </div>
  );
}

/* ═════════ The tabs under the card ═════════ */

function TabBar({ tabs, tab, setTab }: { tabs: { id: TabId; label: string }[]; tab: TabId; setTab: (t: TabId) => void }) {
  return (
    <div role="tablist" aria-label="Wedding invitation" className="flex items-center rounded-full px-2" style={{ background: 'rgba(250,246,236,.86)', border: `1px solid ${GOLD_SOFT}`, boxShadow: '0 6px 16px rgba(70,56,30,.22)', backdropFilter: 'blur(6px)', WebkitBackdropFilter: 'blur(6px)', height: 42 }}>
      {tabs.map((t) => (
        <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}
          className={`${SERIF} italic relative whitespace-nowrap focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#A58640] rounded-full`}
          style={{ padding: '0 clamp(8px, 2.6vw, 18px)', height: 38, fontSize: 'clamp(15px, 4.1vw, 18px)', fontWeight: tab === t.id ? 700 : 500, color: tab === t.id ? SAGE : MUTED }}>
          {t.label}
          {tab === t.id && <motion.span layoutId="wtab" className="absolute left-3 right-3" style={{ bottom: 5, height: 2, background: GOLD, borderRadius: 2 }} />}
        </button>
      ))}
    </div>
  );
}

/* ═════════ The stack of cards ═════════ */

type Geo = { w: number; h: number; cardW: number; cardH: number; u: number };

function Suite({ c, g, tab, tabs, setTab, guest, contentO, decorO, events, onCal, onPhoto, onReplay, ready }: {
  c: Content; g: Geo; tab: TabId; tabs: { id: TabId; label: string }[]; setTab: (t: TabId) => void; guest: string;
  contentO: ReturnType<typeof useMotionValue<number>>; decorO: ReturnType<typeof useMotionValue<number>>;
  events: ReturnType<typeof weddingEvents>; onCal: (e: CalEvent | null | undefined) => void; onPhoto: (i: number) => void; onReplay: () => void; ready: boolean;
}) {
  const shadow = 'drop-shadow(0 14px 18px rgba(70,56,30,.34)) drop-shadow(0 2px 3px rgba(70,56,30,.28))';
  const tabIdx = tabs.findIndex((t) => t.id === tab);
  const go = (d: number) => setTab(tabs[(tabIdx + d + tabs.length) % tabs.length].id);
  // which way the cards move: the same way as the tab that was chosen (or the swipe)
  const dirRef = useRef(1), prevIdx = useRef(tabIdx);
  if (prevIdx.current !== tabIdx) { dirRef.current = tabIdx > prevIdx.current ? 1 : -1; prevIdx.current = tabIdx; }
  // swipe left or right on a card to turn to the next or previous one (not on the photo stack, which swipes its own photos)
  const start = useRef<{ x: number; y: number; t: number } | null>(null);
  const swipe = {
    down: (e: React.PointerEvent) => { start.current = (e.target as HTMLElement).closest('[data-noswipe]') || !ready ? null : { x: e.clientX, y: e.clientY, t: Date.now() }; },
    up: (e: React.PointerEvent) => {
      const s0 = start.current; start.current = null; if (!s0 || tabs.length < 2) return;
      const dx = e.clientX - s0.x, dy = e.clientY - s0.y;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5 && Date.now() - s0.t < 900) go(dx < 0 ? 1 : -1);
    },
    cancel: () => { start.current = null; },
  };
  return (
    <div className="absolute inset-0">
      {/* the cards underneath, so it looks like a stack */}
      <motion.div aria-hidden className="absolute inset-0" style={{ opacity: decorO }}>
        <img src={`${P}card.webp`} alt="" draggable={false} className={FILL} style={{ transform: 'rotate(-3.2deg) translate(-2.2%, 1.2%)', filter: `${shadow} brightness(.97)` }} />
        <img src={`${P}card.webp`} alt="" draggable={false} className={FILL} style={{ transform: 'rotate(2.4deg) translate(2%, 0.8%)', filter: `${shadow} brightness(.985)` }} />
      </motion.div>
      <AnimatePresence initial={false} custom={dirRef.current}>
        <motion.div key={tab} custom={dirRef.current} className="absolute inset-0" variants={FACE} initial="enter" animate="show" exit="leave"
          style={{ touchAction: 'pan-y' }} onPointerDown={swipe.down} onPointerUp={swipe.up} onPointerCancel={swipe.cancel}>
          <img src={`${P}card.webp`} alt="" draggable={false} className={FILL} style={{ filter: shadow }} />
          <motion.div className="absolute inset-0" style={{ opacity: ready ? 1 : contentO }}>
            {tab === 'invite' && <InviteFace c={c} u={g.u} cardW={g.cardW} guest={guest} canCal={!!events} onCal={() => onCal(events?.day)} />}
            {tab === 'day' && <DayFace c={c} u={g.u} events={events} onCal={onCal} />}
            {tab === 'photos' && <PhotosFace c={c} u={g.u} cardW={g.cardW} cardH={g.cardH} onPhoto={onPhoto} />}
            {tab === 'details' && <DetailsFace c={c} u={g.u} guest={guest} onReplay={onReplay} />}
          </motion.div>
        </motion.div>
      </AnimatePresence>
      {ready && tabs.length > 1 && (
        <>
          <button type="button" aria-label="Previous card" onClick={() => go(-1)} className="absolute top-1/2 -translate-y-1/2 hidden md:flex items-center justify-center rounded-full"
            style={{ left: -54, width: 40, height: 40, background: 'rgba(250,246,236,.86)', border: `1px solid ${GOLD_SOFT}`, color: SAGE }}><ChevronLeft size={20} /></button>
          <button type="button" aria-label="Next card" onClick={() => go(1)} className="absolute top-1/2 -translate-y-1/2 hidden md:flex items-center justify-center rounded-full"
            style={{ right: -54, width: 40, height: 40, background: 'rgba(250,246,236,.86)', border: `1px solid ${GOLD_SOFT}`, color: SAGE }}><ChevronRight size={20} /></button>
        </>
      )}
    </div>
  );
}

/** The writing area of a card: stays clear of the gold sprigs in the corners and scrolls if the words need more room. */
function Page({ children, centre = false, u }: { children: React.ReactNode; centre?: boolean; u: number }) {
  return (
    <div className="absolute overflow-y-auto overflow-x-hidden text-center" style={{ left: '11.5%', right: '11.5%', top: '15%', bottom: '15%', scrollbarWidth: 'none', overscrollBehavior: 'contain', WebkitMaskImage: 'linear-gradient(to bottom, #000 calc(100% - 16px), transparent)', maskImage: 'linear-gradient(to bottom, #000 calc(100% - 16px), transparent)' }}>
      <div className={centre ? 'flex flex-col justify-center' : ''} style={{ minHeight: '100%', paddingBottom: 22 * u }}>{children}</div>
    </div>
  );
}

/** For a card that should never scroll: the words shrink a little if the screen is short. */
function Fit({ children }: { children: React.ReactNode }) {
  const box = useRef<HTMLDivElement>(null), inner = useRef<HTMLDivElement>(null);
  const [s, setS] = useState(1);
  useLayoutEffect(() => {
    const b = box.current, i = inner.current; if (!b || !i) return;
    const calc = () => { const k = Math.min(1, b.clientHeight / Math.max(i.scrollHeight, 1)); setS((p) => (Math.abs(p - k) > 0.003 ? k : p)); };
    calc();
    const ro = new ResizeObserver(calc); ro.observe(b); ro.observe(i);
    return () => ro.disconnect();
  }, []);
  return (
    <div ref={box} className="absolute flex items-center justify-center" style={{ left: '11.5%', right: '11.5%', top: '14%', bottom: '13%' }}>
      <div ref={inner} className="w-full text-center" style={{ transform: `scale(${s})`, transformOrigin: '50% 50%' }}>{children}</div>
    </div>
  );
}

const Rule = ({ u, w = '46%' }: { u: number; w?: string }) => (
  <div aria-hidden className="mx-auto flex items-center justify-center gap-2" style={{ width: w, margin: `${7 * u}px auto` }}>
    <span style={{ flex: 1, height: 1, background: `linear-gradient(90deg, transparent, ${GOLD})` }} />
    <svg width={8 * u} height={8 * u} viewBox="0 0 10 10"><path d="M5 0 L10 5 L5 10 L0 5 Z" fill={GOLD} /></svg>
    <span style={{ flex: 1, height: 1, background: `linear-gradient(270deg, transparent, ${GOLD})` }} />
  </div>
);

const pill = (u: number, solid = false): React.CSSProperties => ({
  display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 7 * u, padding: `${7 * u}px ${16 * u}px`, borderRadius: 999, fontSize: 17 * u, fontWeight: 700,
  color: solid ? '#FBF7EA' : SAGE, background: solid ? `linear-gradient(180deg, #6b7c5c, ${SAGE})` : 'rgba(255,252,243,.55)', border: solid ? 'none' : `1px solid ${GOLD}`, boxShadow: solid ? '0 4px 10px rgba(60,75,48,.35)' : 'none', cursor: 'pointer',
});

function InviteFace({ c, u, cardW, guest, canCal, onCal }: { c: Content; u: number; cardW: number; guest: string; canCal: boolean; onCal: () => void }) {
  const p1 = (c.partner1 || '').trim(), p2 = (c.partner2 || '').trim();
  const longest = Math.max(p1.length, p2.length, 4);
  const nameSize = clamp((cardW * 0.77) / (longest * 0.46), 28 * u, 46 * u);
  return (
    <Fit>
      {guest && <p className={SCRIPT} style={{ fontSize: 24 * u, color: GOLD, lineHeight: 1.1, marginBottom: 4 * u }}>Dear {guest},</p>}
      {c.intro && <p className={`${SERIF} italic`} style={{ fontSize: 16 * u, color: MUTED, lineHeight: 1.25 }}>{c.intro}</p>}
      <div style={{ marginTop: 4 * u }}>
        {p1 && <p className={SCRIPT} style={{ fontSize: nameSize, lineHeight: 1.02, color: SAGE }}>{p1}</p>}
        {p1 && p2 && <p className={SCRIPT} style={{ fontSize: nameSize * 0.5, lineHeight: 0.8, color: GOLD }}>&amp;</p>}
        {p2 && <p className={SCRIPT} style={{ fontSize: nameSize, lineHeight: 1.02, color: SAGE }}>{p2}</p>}
      </div>
      {c.request && <p className={`${SERIF} italic`} style={{ fontSize: 16.5 * u, lineHeight: 1.3, marginTop: 6 * u }}>{c.request}</p>}
      <Rule u={u} />
      {c.dateText && <p className={SERIF} style={{ fontSize: 21 * u, fontWeight: 700, color: INK, lineHeight: 1.2 }}>{c.dateText}</p>}
      {c.timeText && <p className={SERIF} style={{ fontSize: 17 * u, color: INK }}>{c.timeText}</p>}
      {c.venue && <p className={`${SERIF} italic`} style={{ fontSize: 19 * u, marginTop: 6 * u, lineHeight: 1.2 }}>{c.venue}</p>}
      {c.address && <p className={SERIF} style={{ fontSize: 14.5 * u, color: MUTED, lineHeight: 1.25 }}>{c.address}</p>}
      {canCal && (
        <div style={{ marginTop: 11 * u }}>
          <button type="button" onClick={onCal} className={SERIF} style={pill(u, true)}><Calendar size={16 * u} strokeWidth={2} />Add to calendar</button>
        </div>
      )}
    </Fit>
  );
}

function DayFace({ c, u, events, onCal }: { c: Content; u: number; events: ReturnType<typeof weddingEvents>; onCal: (e: CalEvent | null | undefined) => void }) {
  const rows = (c.schedule || []).map((r, i) => ({ r, i })).filter(({ r }) => r.title || r.time);
  return (
    <Page u={u}>
      <p className={SCRIPT} style={{ fontSize: 40 * u, color: SAGE, lineHeight: 1.05 }}>The Day</p>
      {c.dateText && <p className={`${SERIF} italic`} style={{ fontSize: 16 * u, color: MUTED }}>{c.dateText}</p>}
      {events && (
        <div style={{ marginTop: 7 * u }}>
          <button type="button" onClick={() => onCal(events.day)} className={SERIF} style={pill(u, true)}><Calendar size={16 * u} strokeWidth={2} />Add the whole day</button>
        </div>
      )}
      <ol className="text-left relative" style={{ margin: `${12 * u}px 0 0`, padding: 0, listStyle: 'none' }}>
        <span aria-hidden className="absolute" style={{ left: 4.5 * u, top: 8 * u, bottom: 8 * u, width: 1, background: `linear-gradient(to bottom, ${GOLD}, ${GOLD_SOFT})` }} />
        {rows.map(({ r, i }) => {
          const ev = events?.moments[i];
          return (
            <li key={i} className="relative flex items-start" style={{ paddingLeft: 20 * u, paddingBottom: 12 * u, gap: 6 * u }}>
              <span aria-hidden className="absolute rounded-full" style={{ left: 0, top: 7 * u, width: 10 * u, height: 10 * u, background: '#F4EEDF', border: `1.5px solid ${GOLD}` }} />
              <div className="flex-1 min-w-0">
                {r.time && <p className={SERIF} style={{ fontSize: 15 * u, fontWeight: 700, color: SAGE, lineHeight: 1.2 }}>{r.time}</p>}
                {r.title && <p className={SERIF} style={{ fontSize: 18.5 * u, fontWeight: 600, lineHeight: 1.2, color: INK }}>{r.title}</p>}
                {r.note && <p className={`${SERIF} italic`} style={{ fontSize: 14.5 * u, color: MUTED, lineHeight: 1.25 }}>{r.note}</p>}
              </div>
              {ev && (
                <button type="button" onClick={() => onCal(ev)} aria-label={`Add ${r.title} to your calendar`} className="shrink-0 flex items-center justify-center rounded-full"
                  style={{ width: 30 * u, height: 30 * u, marginTop: 2 * u, color: SAGE, border: `1px solid ${GOLD}`, background: 'rgba(255,252,243,.6)' }}><Plus size={16 * u} strokeWidth={2.2} /></button>
              )}
            </li>
          );
        })}
      </ol>
    </Page>
  );
}

/** Reads each photo's shape, so a photo is never cropped. */
function useRatios(urls: string[]) {
  const [r, setR] = useState<Record<string, number>>({});
  const key = urls.join('|');
  useEffect(() => {
    let live = true;
    urls.forEach((u) => { const i = new Image(); i.onload = () => live && setR((o) => (o[u] ? o : { ...o, [u]: i.naturalWidth / Math.max(i.naturalHeight, 1) })); i.src = u; });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return r;
}

const EXIT = { out: (d: number) => ({ opacity: 0, x: d * 280, rotate: d * 16, transition: { duration: 0.4 } }) };
const FACE = {
  enter: (d: number) => ({ opacity: 0, x: d * 70, rotate: d * 1.6 }),
  show: { opacity: 1, x: 0, rotate: 0, transition: { duration: 0.5, ease: [0.25, 0.8, 0.3, 1] } },
  leave: { opacity: 0, transition: { duration: 0.1 } },
};
const TILT = [-3, 2.5, -1.5, 3.2, -2.4, 1.6, -3.4, 2.1, -1.2, 2.8, -2, 1.4];

function PhotosFace({ c, u, cardW, cardH, onPhoto }: { c: Content; u: number; cardW: number; cardH: number; onPhoto: (i: number) => void }) {
  const photos = (c.photos || []).filter((p) => isSafeUrl(p.url));
  const ratios = useRatios(photos.map((p) => p.url));
  const [i, setI] = useState(0);
  const [dir, setDir] = useState(1);
  const n = photos.length;
  const step = (d: number) => { setDir(d); setI((x) => (x + d + n) % n); };
  const areaW = cardW * 0.77 * 0.94, areaH = cardH * 0.7 - 92 * u;
  const frame = (url: string) => {
    const r = ratios[url] || 1, padX = 7 * u, padT = 7 * u, padB = 24 * u;
    let pw = areaW - 2 * padX, ph = pw / r;
    if (ph > areaH - padT - padB) { ph = areaH - padT - padB; pw = ph * r; }
    return { pw, ph, padX, padT, padB };
  };
  const item = (k: number) => {
    const idx = (i + k) % n, p = photos[idx], f = frame(p.url);
    return { idx, p, f };
  };
  return (
    <div className="absolute" style={{ left: '11.5%', right: '11.5%', top: '15%', bottom: '15%' }}>
      <p className={`${SCRIPT} text-center`} style={{ fontSize: 40 * u, color: SAGE, lineHeight: 1.05 }}>Our Moments</p>
      <div data-noswipe className="relative" style={{ height: `calc(100% - ${88 * u}px)`, marginTop: 6 * u }}>
        <AnimatePresence custom={dir} initial={false}>
          {[Math.min(2, n - 1), Math.min(1, n - 1), 0].filter((k, j, a) => a.indexOf(k) === j).map((k) => {
            const { idx, p, f } = item(k);
            const front = k === 0;
            return (
              <motion.div key={idx} custom={dir} className="absolute left-1/2 top-1/2"
                style={{ width: f.pw + 2 * f.padX, marginLeft: -(f.pw + 2 * f.padX) / 2, marginTop: -(f.ph + f.padT + f.padB) / 2, zIndex: 3 - k, cursor: front ? 'pointer' : 'default', touchAction: 'pan-y' }}
                initial={{ opacity: 0, scale: 0.9, rotate: TILT[idx % 12] * 1.6 }}
                animate={{ opacity: 1 - k * 0.1, scale: 1 - k * 0.05, rotate: front ? TILT[idx % 12] : TILT[(idx + 5) % 12] * 1.9, y: -k * 7 * u, x: 0 }}
                variants={EXIT} exit="out"
                transition={{ type: 'spring', stiffness: 220, damping: 26 }}
                drag={front && n > 1 ? 'x' : false} dragConstraints={{ left: 0, right: 0 }} dragElastic={0.6}
                onDragEnd={(_, info) => { if (info.offset.x < -50) step(1); else if (info.offset.x > 50) step(-1); }}
                onTap={front ? () => onPhoto(idx) : undefined}>
                <div style={{ background: '#FDFBF4', padding: `${f.padT}px ${f.padX}px ${f.padB}px`, boxShadow: '0 6px 14px rgba(70,56,30,.34), 0 1px 2px rgba(70,56,30,.4)' }}>
                  <img src={p.url} alt={p.caption || ''} draggable={false} className="block select-none" style={{ width: f.pw, height: f.ph, objectFit: 'contain', background: '#EFEADB' }} />
                  <p className={`${SCRIPT} text-center truncate`} style={{ fontSize: 17 * u, lineHeight: `${f.padB - 2}px`, height: f.padB - 2, color: MUTED, marginBottom: -f.padB + 2 }}>{p.caption}</p>
                </div>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
      <div className="flex items-center justify-center" style={{ gap: 14 * u, height: 36 * u }}>
        {n > 1 && <button type="button" aria-label="Previous photo" onClick={() => step(-1)} className="flex items-center justify-center rounded-full" style={{ width: 30 * u, height: 30 * u, color: SAGE, border: `1px solid ${GOLD}` }}><ChevronLeft size={16 * u} /></button>}
        <p className={`${SERIF} italic`} style={{ fontSize: 16 * u, color: MUTED, minWidth: 60 * u, textAlign: 'center' }}>{n > 1 ? `${i + 1} of ${n}` : 'Tap to enlarge'}</p>
        {n > 1 && <button type="button" aria-label="Next photo" onClick={() => step(1)} className="flex items-center justify-center rounded-full" style={{ width: 30 * u, height: 30 * u, color: SAGE, border: `1px solid ${GOLD}` }}><ChevronRight size={16 * u} /></button>}
      </div>
    </div>
  );
}

function DetailsFace({ c, u, guest, onReplay }: { c: Content; u: number; guest: string; onReplay: () => void }) {
  const q = encodeURIComponent([c.venue, c.address].filter(Boolean).join(', '));
  const mapUrl = isSafeUrl(c.mapLink) && /^https?:\/\//i.test(c.mapLink) ? c.mapLink : `https://www.google.com/maps/search/?api=1&query=${q}`;
  const raw = (c.rsvpPhone || '').replace(/\D/g, '');
  const phone = /^0\d{9}$/.test(raw) ? `254${raw.slice(1)}` : raw;
  const wa = (yes: boolean) => {
    const me = guest ? `This is ${guest}. ` : '';
    return `https://wa.me/${phone}?text=${encodeURIComponent(yes ? `${me}Thank you for the invitation. I will be there!` : `${me}Thank you for the invitation. Sadly I cannot make it.`)}`;
  };
  const label = (s: string) => <p className={`${SERIF} italic`} style={{ fontSize: 15 * u, color: GOLD, fontWeight: 600, marginBottom: 1 * u }}>{s}</p>;
  return (
    <Page u={u}>
      <p className={SCRIPT} style={{ fontSize: 40 * u, color: SAGE, lineHeight: 1.05 }}>Details</p>
      {(c.venue || c.address) && (
        <div style={{ marginTop: 8 * u }}>
          <Rule u={u} w="30%" />
          {label('Where')}
          {c.venue && <p className={SERIF} style={{ fontSize: 19 * u, fontWeight: 700, lineHeight: 1.2 }}>{c.venue}</p>}
          {c.address && <p className={SERIF} style={{ fontSize: 15.5 * u, color: MUTED, lineHeight: 1.25 }}>{c.address}</p>}
          <a href={mapUrl} target="_blank" rel="noopener noreferrer" className={SERIF} style={{ ...pill(u), marginTop: 7 * u, textDecoration: 'none' }}>Show on the map</a>
        </div>
      )}
      {(phone || c.rsvpBy) && (
        <div style={{ marginTop: 6 * u }}>
          <Rule u={u} w="30%" />
          <p className={SCRIPT} style={{ fontSize: 30 * u, color: SAGE, lineHeight: 1.1 }}>Will you join us?</p>
          {c.rsvpBy && <p className={`${SERIF} italic`} style={{ fontSize: 16 * u, color: MUTED }}>{c.rsvpBy}</p>}
          {phone && (
            <div className="flex flex-wrap justify-center" style={{ gap: 8 * u, marginTop: 7 * u }}>
              <a href={wa(true)} target="_blank" rel="noopener noreferrer" className={SERIF} style={{ ...pill(u, true), textDecoration: 'none' }}>I will be there</a>
              <a href={wa(false)} target="_blank" rel="noopener noreferrer" className={SERIF} style={{ ...pill(u), textDecoration: 'none' }}>I cannot make it</a>
            </div>
          )}
        </div>
      )}
      {c.dressCode && (
        <div style={{ marginTop: 6 * u }}>
          <Rule u={u} w="30%" />
          {label('Dress code')}
          <p className={SERIF} style={{ fontSize: 17 * u, lineHeight: 1.3 }}>{c.dressCode}</p>
        </div>
      )}
      {c.welcome && (
        <div style={{ marginTop: 6 * u }}>
          <Rule u={u} w="30%" />
          {label('A note from us')}
          <p className={SERIF} style={{ fontSize: 17 * u, lineHeight: 1.35, whiteSpace: 'pre-line' }}><RichText text={c.welcome} strongClassName="font-bold" /></p>
        </div>
      )}
      <p style={{ marginTop: 14 * u }}>
        <button type="button" onClick={onReplay} className={`${SERIF} italic underline underline-offset-4`} style={{ fontSize: 15.5 * u, color: MUTED }}>Watch it again</button>
      </p>
    </Page>
  );
}

/* ═════════ Photos full screen ═════════ */

function Lightbox({ photos, index, setIndex }: { photos: { url: string; caption: string }[]; index: number; setIndex: (i: number | null) => void }) {
  const n = photos.length, p = photos[index];
  const step = (d: number) => setIndex((index + d + n) % n);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') setIndex(null); else if (e.key === 'ArrowRight' && n > 1) step(1); else if (e.key === 'ArrowLeft' && n > 1) step(-1); };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, n]);
  if (!p) return null;
  const btn: React.CSSProperties = { width: 44, height: 44, background: 'rgba(250,246,236,.14)', color: '#FBF7EA', border: '1px solid rgba(250,246,236,.35)' };
  return (
    <motion.div className="absolute inset-0 flex flex-col items-center justify-center" style={{ zIndex: 60, background: 'rgba(28,26,18,.93)' }}
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }} onClick={() => setIndex(null)}>
      <motion.img key={p.url} src={p.url} alt={p.caption || ''} draggable={false} className="select-none" onClick={(e) => e.stopPropagation()}
        style={{ maxWidth: '94%', maxHeight: '78%', objectFit: 'contain', boxShadow: '0 20px 50px rgba(0,0,0,.6)', touchAction: 'pan-y' }}
        initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.3 }}
        drag={n > 1 ? 'x' : false} dragConstraints={{ left: 0, right: 0 }} dragElastic={0.5}
        onDragEnd={(_, info) => { if (info.offset.x < -60) step(1); else if (info.offset.x > 60) step(-1); }} />
      <p className="font-['Great_Vibes'] text-center px-6" style={{ fontSize: 28, color: '#EBDDB4', minHeight: 40, marginTop: 14 }} onClick={(e) => e.stopPropagation()}>{p.caption}</p>
      {n > 1 && <p className="font-['Cormorant_Garamond'] italic" style={{ color: '#CFC5A6', fontSize: 16 }}>{index + 1} of {n}</p>}
      <button type="button" aria-label="Close" onClick={(e) => { e.stopPropagation(); setIndex(null); }} className="absolute flex items-center justify-center rounded-full" style={{ ...btn, top: 14, right: 14 }}><X size={22} /></button>
      {n > 1 && (
        <>
          <button type="button" aria-label="Previous photo" onClick={(e) => { e.stopPropagation(); step(-1); }} className="absolute top-1/2 -translate-y-1/2 flex items-center justify-center rounded-full" style={{ ...btn, left: 10 }}><ChevronLeft size={24} /></button>
          <button type="button" aria-label="Next photo" onClick={(e) => { e.stopPropagation(); step(1); }} className="absolute top-1/2 -translate-y-1/2 flex items-center justify-center rounded-full" style={{ ...btn, right: 10 }}><ChevronRight size={24} /></button>
        </>
      )}
    </motion.div>
  );
}

/* ═════════ Add to calendar ═════════ */

function CalendarSheet({ ev, remind, tz, onClose }: { ev: CalEvent; remind: string; tz: string; onClose: () => void }) {
  useEffect(() => { const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose(); window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [onClose]);
  const when = (() => {
    const o = (opt: Intl.DateTimeFormatOptions) => { try { return new Intl.DateTimeFormat('en-GB', { timeZone: tz, ...opt }).format(ev.start); } catch { return ''; } };
    return `${o({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}, ${o({ hour: 'numeric', minute: '2-digit', hour12: true }).toLowerCase()}`;
  })();
  const btn = (solid: boolean): React.CSSProperties => ({ ...pill(1, solid), width: '100%', fontSize: 18, padding: '11px 16px', textDecoration: 'none' });
  return (
    <motion.div className="absolute inset-0 flex items-center justify-center px-4" style={{ zIndex: 70, background: 'rgba(40,34,20,.5)' }}
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
      <motion.div role="dialog" aria-modal="true" aria-label="Add to your calendar" onClick={(e) => e.stopPropagation()} className="relative text-center"
        style={{ width: 'min(100%, 380px)', padding: '22px 20px 16px', borderRadius: 16, background: '#F8F3E6', border: `1px solid ${GOLD_SOFT}`, boxShadow: '0 26px 60px rgba(0,0,0,.45)' }}
        initial={{ opacity: 0, y: 24, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 16 }} transition={{ duration: 0.3 }}>
        <p className="font-['Great_Vibes']" style={{ fontSize: 34, color: SAGE, lineHeight: 1.05 }}>Add to your calendar</p>
        <p className="font-['Cormorant_Garamond']" style={{ fontSize: 19, fontWeight: 700, marginTop: 8, lineHeight: 1.25 }}>{ev.title}</p>
        <p className="font-['Cormorant_Garamond'] italic" style={{ fontSize: 16, color: MUTED }}>{when}</p>
        <div className="flex flex-col" style={{ gap: 9, marginTop: 14 }}>
          <a href={googleUrl(ev)} target="_blank" rel="noopener noreferrer" onClick={() => window.setTimeout(onClose, 300)} className="font-['Cormorant_Garamond']" style={btn(true)}>Google Calendar</a>
          <button type="button" onClick={() => { downloadIcs(ev.title, [ev]); window.setTimeout(onClose, 600); }} className="font-['Cormorant_Garamond']" style={btn(false)}>Apple, Outlook and others</button>
        </div>
        <p className="font-['Cormorant_Garamond'] italic" style={{ fontSize: 14.5, color: MUTED, marginTop: 10, lineHeight: 1.3 }}>Your calendar will remind you {remind} before.</p>
        <button type="button" onClick={onClose} className="font-['Cormorant_Garamond'] italic underline underline-offset-4" style={{ fontSize: 15.5, color: MUTED, marginTop: 6 }}>Not now</button>
      </motion.div>
    </motion.div>
  );
}
