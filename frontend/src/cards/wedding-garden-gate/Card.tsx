import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, animate, motion, useMotionValue, useScroll, useTransform } from 'framer-motion';
import { Calendar, ChevronDown, ChevronLeft, ChevronRight, Plus, X } from 'lucide-react';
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

// Pictures live in public/pack/wedding-garden-gate/.
const P = '/pack/wedding-garden-gate/';
const GOLD = '#A58640', GOLD_SOFT = '#C9B073', SAGE = '#56664A', INK = '#3D3A2D', MUTED = '#7B7560';
const sleep = (ms: number) => new Promise<void>((r) => window.setTimeout(r, ms));
const clamp = (x: number, a: number, b: number) => Math.min(Math.max(x, a), b);
const face = { backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden' } as const;
const FILL = 'absolute inset-0 w-full h-full pointer-events-none select-none';
const SCRIPT = "font-['Great_Vibes']", SERIF = "font-['Cormorant_Garamond']";

// The envelope pictures are 1210 x 869. The flap hangs from the top edge and is 640 high.
const EW = 1210, EH = 869, FLAP_H = 640;
const SEAL = { u: 0.507, v: 0.7, w: 0.2 };        // the wax seal on the tip of the flap (fractions of the envelope)
const GATE_AR = 976 / 1026;                       // the two gate leaves together

/** A guest's name from the share link (?to=Name), so one card can greet each person. */
function guestFromLink() {
  try { return (new URLSearchParams(window.location.search).get('to') || '').trim().slice(0, 40); } catch { return ''; }
}

type Phase = 'closed' | 'flipping' | 'opening' | 'transition' | 'gate' | 'swinging' | 'ready';

export default function WeddingGardenGate({ content }: { content: Content }) {
  const audio = useCardAudio();
  const root = useRef<HTMLDivElement>(null);
  const alive = useRef(true);
  const petalsEl = useRef<HTMLCanvasElement>(null);
  const burst = useRef<((cx: number, cy: number, spread: number, n: number) => void) | null>(null);
  const [size, setSize] = useState({ w: 390, h: 780 });
  const [phase, setPhase] = useState<Phase>('closed');
  const [flapUp, setFlapUp] = useState(false);
  const [walkKey, setWalkKey] = useState(0);
  const [lightbox, setLightbox] = useState<number | null>(null);
  const [cal, setCal] = useState<{ ev: CalEvent; remind: string } | null>(null);
  const guest = useMemo(guestFromLink, []);
  const who = guest || (content.recipient || '').trim();
  const reduce = useMemo(() => { try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; } }, []);

  const turn = useMotionValue(0), flap = useMotionValue(0), sealIn = useMotionValue(0), crack = useMotionValue(0);
  const tableK = useMotionValue(0), zoom = useMotionValue(0), gateK = useMotionValue(0), arrive = useMotionValue(0), dim = useMotionValue(0);

  useLayoutEffect(() => {
    const el = root.current; if (!el) return;
    const read = () => setSize({ w: el.clientWidth || window.innerWidth, h: el.clientHeight || window.innerHeight });
    read();
    const ro = new ResizeObserver(read); ro.observe(el);
    return () => ro.disconnect();
  }, []);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  useEffect(() => {
    ['table', 'table_p', 'front', 'body', 'flap_front', 'lining', 'inside', 'seal', 'gate', 'garden', 'garden_p', 'petals'].forEach((n) => { const i = new Image(); i.src = `${P}${n}.webp`; });
  }, []);
  useEffect(() => flap.on('change', (v) => { if (v > 92) setFlapUp(true); }), [flap]);

  // Everything is laid out from the screen size, so nothing is ever cropped.
  const g = useMemo(() => {
    const { w, h } = size;
    const envW = Math.min(w * 0.9, h * 0.62, 720), envH = (envW * EH) / EW, flapPx = (envW * FLAP_H) / EW;
    const envL = (w - envW) / 2;
    const envTop = clamp(h * 0.5 - envH / 2 + flapPx * 0.18, flapPx + 18, h - envH - 70);
    const portrait = w / h < 1;
    const gateH = Math.min(h * 0.66, (w * 0.96) / GATE_AR, 780), gateW = gateH * GATE_AR;
    const gateBase = h * (portrait ? 0.8 : 0.86), gateTop = gateBase - gateH, gateL = (w - gateW) / 2;
    return { w, h, envW, envH, envL, envTop, flapPx, gateH, gateW, gateBase, gateTop, gateL, portrait };
  }, [size]);
  const gRef = useRef(g); gRef.current = g;

  // the table slides away downwards, the garden is behind it
  const tableY = useTransform(tableK, (v) => v * (g.h + 60));
  const gardenS = useTransform(zoom, [0, 1, 2], [1.1, 1, 1.1]);
  const dimBg = useTransform(dim, (v) => `rgba(34,44,26,${(v * 0.3).toFixed(3)})`);
  // the envelope turning over: first the front turns edge-on, then the back turns into view
  const frontRot = useTransform(turn, [0, 1, 2], [0, 90, 90]);
  const backRot = useTransform(turn, [0, 1, 2], [-90, -90, 0]);
  const frontO = useTransform(turn, [0, 0.995, 1], [1, 1, 0]);
  const backO = useTransform(turn, [0, 0.995, 1], [0, 0, 1]);
  const turnS = useTransform(turn, [0, 1, 2], [1, 1.06, 1]);
  // the wax seal and its two halves
  const sealO = useTransform(sealIn, [0, 1], [0, 1]);
  const sealS = useTransform(sealIn, [0, 1], [1.5, 1]);
  const lX = useTransform(crack, [0, 1], [0, -g.envW * 0.07]), lY = useTransform(crack, [0, 1], [0, g.envH * 0.32]), lR = useTransform(crack, [0, 1], [0, -28]);
  const rX = useTransform(crack, [0, 1], [0, g.envW * 0.07]), rY = useTransform(crack, [0, 1], [0, g.envH * 0.42]), rR = useTransform(crack, [0, 1], [0, 34]);
  const halfO = useTransform(crack, [0, 0.6, 1], [1, 1, 0]);
  // the gate
  const leftRot = useTransform(gateK, (v) => v * 104), rightRot = useTransform(gateK, (v) => -v * 104);
  const leavesO = useTransform(gateK, [0, 0.72, 1], [1, 1, 0]);
  const plaqueO = useTransform(gateK, [0, 0.18], [1, 0]);
  // the garden walk fades in on the path
  const walkY = useTransform(arrive, [0, 1], [g.h * 0.08, 0]);
  const walkO = useTransform(arrive, [0, 0.6, 1], [0, 1, 1]);

  const open = async () => {
    if (phase !== 'closed') return;
    setPhase('flipping'); audio.start();
    animate(turn, 2, { duration: reduce ? 0.3 : 1.5, ease: [0.45, 0.05, 0.3, 1] });
    await sleep(reduce ? 350 : 1350); if (!alive.current) return;
    animate(sealIn, 1, { duration: reduce ? 0.1 : 0.45, ease: [0.2, 0.8, 0.3, 1] });
    await sleep(reduce ? 200 : 950); if (!alive.current) return;
    setPhase('opening');
    animate(crack, 1, { duration: reduce ? 0.2 : 0.8, ease: [0.4, 0, 0.8, 0.6] });
    await sleep(reduce ? 150 : 380); if (!alive.current) return;
    animate(flap, 180, { duration: reduce ? 0.3 : 1.5, ease: [0.45, 0.05, 0.25, 1] });
    await sleep(reduce ? 300 : 850); if (!alive.current) return;
    if (!reduce) { const G = gRef.current; burst.current?.(G.envL + G.envW * 0.5, G.envTop + G.envH * 0.22, G.envW * 0.4, 40); }
    await sleep(reduce ? 200 : 1500); if (!alive.current) return;
    setPhase('transition');
    animate(tableK, 1, { duration: reduce ? 0.3 : 1.5, ease: [0.55, 0, 0.3, 1] });
    animate(zoom, 1, { duration: reduce ? 0.3 : 1.9, ease: [0.3, 0.1, 0.2, 1] });
    await sleep(reduce ? 350 : 1500); if (!alive.current) return;
    setPhase('gate');
  };

  const openGate = async () => {
    if (phase !== 'gate') return;
    setPhase('swinging');
    animate(gateK, 1, { duration: reduce ? 0.3 : 2.1, ease: [0.5, 0, 0.2, 1] });
    animate(zoom, 2, { duration: reduce ? 0.3 : 3, ease: [0.3, 0, 0.2, 1] });
    await sleep(reduce ? 200 : 900); if (!alive.current) return;
    if (!reduce) { const G = gRef.current; burst.current?.(G.w / 2, G.gateTop + G.gateH * 0.35, G.gateW * 0.45, 46); }
    await sleep(reduce ? 200 : 1100); if (!alive.current) return;
    animate(dim, 1, { duration: 1.2 });
    animate(arrive, 1, { duration: reduce ? 0.3 : 1.6, ease: [0.3, 0.1, 0.2, 1] });
    await sleep(reduce ? 350 : 1500); if (!alive.current) return;
    setPhase('ready');
  };

  const replay = () => {
    setPhase('closed'); setFlapUp(false); setWalkKey((k) => k + 1); setLightbox(null); setCal(null);
    turn.set(0); flap.set(0); sealIn.set(0); crack.set(0); tableK.set(0); zoom.set(0); gateK.set(0); arrive.set(0); dim.set(0);
  };

  // Rose petals and eucalyptus leaves burst out and drift down.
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
    burst.current = (cx, cy, spread, n) => {
      const G = gRef.current, k = clamp(G.envW / 380, 0.8, 1.6);
      const add = (m: number) => {
        for (let i = 0; i < m; i++) {
          const leaf = Math.random() < 0.34;
          bits.push({
            x: cx + (Math.random() - 0.5) * spread, y: cy + (Math.random() - 0.5) * spread * 0.2,
            vx: (Math.random() - 0.5) * 460 * k, vy: -(300 + Math.random() * 430) * k, s: (leaf ? 30 + Math.random() * 14 : 36 + Math.random() * 20) * k,
            sp: (Math.random() - 0.5) * 5, rot: Math.random() * 6.28, ph: Math.random() * 6.28, fl: Math.random() * 6.28, sw: 1 + Math.random() * 1.6,
            cell: leaf ? 10 + Math.floor(Math.random() * 10) : Math.floor(Math.random() * 10), fall: (115 + Math.random() * 90) * k,
          });
        }
        if (!raf) { last = performance.now(); raf = requestAnimationFrame(draw); }
      };
      add(Math.round(n * 0.4)); window.setTimeout(() => alive.current && add(Math.round(n * 0.35)), 260); window.setTimeout(() => alive.current && add(Math.round(n * 0.25)), 620);
    };
    return () => { cancelAnimationFrame(raf); burst.current = null; };
  }, []);

  const names = [content.partner1, content.partner2].map((s) => (s || '').trim()).filter(Boolean).join(' & ') || 'Our wedding';
  const events = useMemo(() => weddingEvents({
    names, dateISO: content.dateISO || '', timezone: content.timezone || 'Africa/Nairobi', venue: content.venue || '', address: content.address || '',
    mapLink: content.mapLink || '', welcome: content.welcome || '', schedule: (content.schedule || []).map((r) => ({ time: r.time || '', title: r.title || '', note: r.note || '' })),
  }), [names, content]);
  const askCal = (ev: CalEvent | null | undefined) => {
    if (!ev) return;
    setCal({ ev, remind: (ev.remindMinutes || 0) >= 1440 ? 'a day' : 'an hour' });
  };

  const envBox = { left: g.envL, top: g.envTop, width: g.envW, height: g.envH };
  const flapH = (g.envW * FLAP_H) / EW;
  const label = who ? `For ${who}` : names;
  const labelSize = Math.min(g.envW * 0.09, (g.envW * 0.66) / (label.length * 0.4));
  const sealW = g.envW * SEAL.w;
  const plaqueW = g.gateW * 0.4, plaqueH = plaqueW * 0.5;
  const plaqueSize = Math.min(plaqueW * 0.2, (plaqueW * 0.84) / (names.length * 0.4));
  const sealed = phase === 'closed' || phase === 'flipping';

  return (
    <div ref={root} className="relative w-full h-screen h-[100dvh] overflow-hidden select-none" style={{ background: '#E9E1CF', color: INK }}>
      {/* ───────── the garden and its gate ───────── */}
      <motion.div className="absolute inset-0 overflow-hidden" style={{ zIndex: 0 }}>
        <motion.img src={`${P}${g.portrait ? 'garden_p' : 'garden'}.webp`} alt="" draggable={false} className="absolute inset-0 w-full h-full object-cover pointer-events-none"
          style={{ scale: gardenS, transformOrigin: '50% 58%' }} />
        <motion.div className="absolute inset-0 pointer-events-none" style={{ background: dimBg }} />
      </motion.div>

      <div className="absolute pointer-events-none" style={{ left: g.gateL - g.gateW * 0.04, width: g.gateW * 1.08, top: g.gateBase - g.gateH * 0.035, height: g.gateH * 0.07, zIndex: 1 }}>
        <motion.div className="w-full h-full" style={{ opacity: leavesO, background: 'radial-gradient(50% 50% at 50% 50%, rgba(36,30,16,.5), rgba(36,30,16,0) 100%)' }} />
      </div>
      <div className="absolute" style={{ left: g.gateL, top: g.gateTop, width: g.gateW, height: g.gateH, zIndex: 3, perspective: g.gateW * 1.4, perspectiveOrigin: '50% 40%' }}>
        <motion.div className="absolute top-0 pointer-events-none" style={{ left: 0, width: '50%', height: '100%', rotateY: leftRot, transformOrigin: '0% 50%', opacity: leavesO }}>
          <img src={`${P}gate.webp`} alt="" draggable={false} className="w-full h-full block select-none" style={{ filter: 'drop-shadow(0 6px 8px rgba(30,24,10,.35))' }} />
        </motion.div>
        <motion.div className="absolute top-0 pointer-events-none" style={{ left: '50%', width: '50%', height: '100%', rotateY: rightRot, transformOrigin: '100% 50%', opacity: leavesO }}>
          <img src={`${P}gate.webp`} alt="" draggable={false} className="w-full h-full block select-none" style={{ transform: 'scaleX(-1)', filter: 'drop-shadow(0 6px 8px rgba(30,24,10,.35))' }} />
        </motion.div>
        <motion.div aria-hidden className="absolute flex flex-col items-center justify-center text-center"
          style={{ left: '50%', top: '44%', width: plaqueW, height: plaqueH, x: '-50%', y: '-50%', opacity: plaqueO, borderRadius: 6, background: 'linear-gradient(160deg,#FBF7EA,#EDE4CB)', border: `1px solid ${GOLD}`, boxShadow: `inset 0 0 0 3px #F6F0DD, inset 0 0 0 4px ${GOLD_SOFT}, 0 6px 12px rgba(30,24,10,.4)` }}>
          <span className={SCRIPT} style={{ fontSize: plaqueSize, lineHeight: 1.1, color: '#8B7036', whiteSpace: 'nowrap' }}>{names}</span>
          {content.dateText && <span className={`${SERIF} italic`} style={{ fontSize: Math.max(10, plaqueW * 0.075), color: MUTED, marginTop: plaqueW * 0.02, whiteSpace: 'nowrap' }}>{content.dateText}</span>}
        </motion.div>
      </div>
      {phase === 'gate' && (
        <>
          <button type="button" aria-label="Open the garden gate" onClick={openGate} className="absolute focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#F6F0DD]"
            style={{ left: g.gateL, top: g.gateTop, width: g.gateW, height: g.gateH, zIndex: 8, background: 'transparent', cursor: 'pointer' }} />
          <motion.p className={`${SERIF} absolute left-0 right-0 text-center italic px-4`}
            style={{ top: Math.min(g.gateBase + Math.max(14, g.h * 0.03), g.h - 70), fontSize: 23, fontWeight: 600, color: '#FBF6E6', textShadow: '0 1px 8px rgba(30,24,10,.8), 0 0 2px rgba(30,24,10,.7)', zIndex: 8 }}
            animate={{ opacity: [0.6, 1, 0.6] }} transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}>
            Tap the gate to open it
          </motion.p>
        </>
      )}

      {/* ───────── the garden walk: one long scroll ───────── */}
      <motion.div key={walkKey} className="absolute inset-0" style={{ y: walkY, opacity: walkO, zIndex: 5, pointerEvents: phase === 'ready' ? 'auto' : 'none' }}>
        <Walk c={content} h={g.h} guest={who} events={events} onCal={askCal} onPhoto={(i) => setLightbox(i)} onReplay={replay} />
      </motion.div>

      {/* ───────── the linen table with the envelope (slides away) ───────── */}
      <motion.div className="absolute inset-0 overflow-hidden" style={{ zIndex: 10, y: tableY, pointerEvents: 'none', visibility: phase === 'gate' || phase === 'swinging' || phase === 'ready' ? 'hidden' : 'visible' }}>
        <img src={`${P}${g.portrait ? 'table_p' : 'table'}.webp`} alt="" draggable={false} className="absolute inset-0 w-full h-full object-cover pointer-events-none" />

        {/* shadow of the envelope on the linen */}
        <div aria-hidden className="absolute" style={{ ...envBox, left: g.envL + g.envW * 0.003, width: g.envW * 0.994, height: g.envH * 0.996, boxShadow: '0 26px 38px -8px rgba(70,56,30,.5), 0 4px 10px rgba(70,56,30,.32)' }} />

        <motion.div className="absolute" style={{ ...envBox, scale: turnS, perspective: g.envW * 2.4 }}>
          {/* the front: stamps and the address */}
          <motion.div aria-hidden className="absolute inset-0" style={{ rotateY: frontRot, opacity: frontO }}>
            <img src={`${P}front.webp`} alt="" draggable={false} className={FILL} />
            <p className={`${SCRIPT} absolute whitespace-nowrap text-center`} style={{ left: '8%', right: '8%', top: '55%', fontSize: labelSize, lineHeight: 1.15, color: '#9A7B38', textShadow: '0 1px 0 rgba(255,255,255,.6), 0 -1px 0 rgba(90,66,20,.18)' }}>{label}</p>
          </motion.div>

          {/* the back: lining, flap, seal */}
          <motion.div aria-hidden className="absolute inset-0" style={{ rotateY: backRot, opacity: backO }}>
            <div className="absolute" style={{ left: '0.4%', right: '0.4%', top: 0, bottom: '0.3%', zIndex: 1, background: `linear-gradient(to bottom, rgba(24,36,28,.6), rgba(24,36,28,0) 46%), url(${P}inside.webp) center / cover, #8c9a82` }} />
            <div className="absolute inset-0" style={{ zIndex: flapUp ? 2 : 6, perspective: g.envW * 1.7, perspectiveOrigin: '50% 0%' }}>
              <motion.div className="absolute left-0 top-0 w-full" style={{ height: flapH, rotateX: flap, transformOrigin: '50% 0%', transformStyle: 'preserve-3d' }}>
                <div className="absolute left-0 top-0 w-full h-full" style={face}>
                  <img src={`${P}flap_front.webp`} alt="" draggable={false} className="w-full h-full block pointer-events-none" style={{ filter: 'drop-shadow(0 4px 5px rgba(70,50,20,.28))' }} />
                </div>
                <div className="absolute inset-0" style={{ ...face, transform: 'rotateY(180deg)' }}>
                  <img src={`${P}lining.webp`} alt="" draggable={false} className={FILL} style={{ transform: 'rotate(180deg)' }} />
                </div>
              </motion.div>
            </div>
            <img src={`${P}body.webp`} alt="" draggable={false} className={FILL} style={{ zIndex: 5 }} />
            {sealed || phase === 'opening' ? (
              <>
                <motion.img src={`${P}seal.webp`} alt="" draggable={false} className="absolute pointer-events-none select-none"
                  style={{ zIndex: 7, left: g.envW * SEAL.u - sealW / 2, top: g.envH * SEAL.v - sealW / 2, width: sealW, opacity: phase === 'opening' ? halfO : sealO, scale: sealS, filter: 'drop-shadow(0 3px 4px rgba(50,40,20,.45))', clipPath: 'polygon(0 0, 52% 0, 47% 20%, 55% 38%, 46% 58%, 54% 78%, 49% 100%, 0 100%)', x: lX, y: lY, rotate: lR }} />
                <motion.img src={`${P}seal.webp`} alt="" draggable={false} className="absolute pointer-events-none select-none"
                  style={{ zIndex: 7, left: g.envW * SEAL.u - sealW / 2, top: g.envH * SEAL.v - sealW / 2, width: sealW, opacity: phase === 'opening' ? halfO : sealO, scale: sealS, filter: 'drop-shadow(0 3px 4px rgba(50,40,20,.45))', clipPath: 'polygon(52% 0, 100% 0, 100% 100%, 49% 100%, 54% 78%, 46% 58%, 55% 38%, 47% 20%)', x: rX, y: rY, rotate: rR }} />
              </>
            ) : null}
          </motion.div>
        </motion.div>

        {phase === 'closed' && (
          <>
            <button type="button" aria-label="Open the envelope" onClick={open} className="absolute focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#A58640]"
              style={{ ...envBox, zIndex: 8, background: 'transparent', cursor: 'pointer', pointerEvents: 'auto' }} />
            <motion.p className={`${SERIF} absolute left-0 right-0 text-center italic px-4`}
              style={{ top: g.envTop + g.envH + Math.max(18, g.h * 0.04), fontSize: 23, fontWeight: 600, color: '#3A3626', zIndex: 8 }}
              animate={{ opacity: [0.55, 1, 0.55] }} transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}>
              {content.sealHint || 'Tap the envelope to open'}
            </motion.p>
          </>
        )}
      </motion.div>

      <canvas ref={petalsEl} aria-hidden className="absolute inset-0 w-full h-full pointer-events-none" style={{ zIndex: 20 }} />

      {lightbox !== null && <Lightbox key="lb" photos={(content.photos || []).filter((p) => isSafeUrl(p.url))} index={lightbox} setIndex={setLightbox} />}
      <AnimatePresence>
        {cal && <CalendarSheet key="cal" ev={cal.ev} remind={cal.remind} tz={content.timezone || 'Africa/Nairobi'} onClose={() => setCal(null)} />}
      </AnimatePresence>

      <AudioDock variant="gold" />
    </div>
  );
}

/* ═════════ The garden walk: one long scroll ═════════ */

const TILT = [-2.6, 2.2, -1.4, 2.9, -2.1, 1.5, -3, 1.9, -1.1, 2.5, -1.8, 1.3];

/** A hand-torn top edge for the paper, the same every time. */
const TORN = (() => {
  const pts: string[] = ['0 7px'];
  for (let i = 1; i < 80; i++) pts.push(`${((i / 80) * 100).toFixed(2)}% ${(3 + 3.2 * Math.sin(i * 2.3) + 2.2 * Math.sin(i * 5.1 + 1)).toFixed(1)}px`);
  pts.push('100% 6px', '100% 100%', '0 100%');
  return `polygon(${pts.join(',')})`;
})();

const Sprig = () => (
  <svg aria-hidden width="120" height="22" viewBox="0 0 120 22" className="mx-auto block" style={{ margin: '4px auto' }}>
    <path d="M4 11 H50 M70 11 H116" stroke={GOLD} strokeWidth="1" fill="none" />
    <path d="M60 3 L66 11 L60 19 L54 11 Z" fill={GOLD} />
    <path d="M46 11 q-6 -7 -12 -3 q6 6 12 3 M46 11 q-6 7 -12 3 q6 -6 12 -3 M74 11 q6 -7 12 -3 q-6 6 -12 3 M74 11 q6 7 12 3 q-6 -6 -12 -3" fill="none" stroke={GOLD} strokeWidth="1" />
  </svg>
);

function Reveal({ children, delay = 0, root }: { children: React.ReactNode; delay?: number; root: React.RefObject<HTMLDivElement | null> }) {
  return (
    <motion.div initial={{ opacity: 0, y: 28 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.15, root: root as React.RefObject<Element> }} transition={{ duration: 0.7, delay, ease: [0.25, 0.8, 0.3, 1] }}>
      {children}
    </motion.div>
  );
}

function Walk({ c, h, guest, events, onCal, onPhoto, onReplay }: {
  c: Content; h: number; guest: string; events: ReturnType<typeof weddingEvents>;
  onCal: (e: CalEvent | null | undefined) => void; onPhoto: (i: number) => void; onReplay: () => void;
}) {
  const sc = useRef<HTMLDivElement>(null);
  const { scrollY } = useScroll({ container: sc });
  const heroO = useTransform(scrollY, [0, h * 0.5], [1, 0]);
  const heroY = useTransform(scrollY, [0, h], [0, -70]);
  const veil = useTransform(scrollY, [0, h * 0.9], [0.22, 0.5]);
  const veilBg = useTransform(veil, (v) => `linear-gradient(to bottom, rgba(18,28,12,${(v * 0.7).toFixed(3)}), rgba(18,28,12,${v.toFixed(3)}))`);
  const navO = useTransform(scrollY, [h * 0.35, h * 0.7], [0, 1]);
  const [navOn, setNavOn] = useState(false);
  useEffect(() => navO.on('change', (v) => setNavOn(v > 0.5)), [navO]);
  const [active, setActive] = useState('top');

  const p1 = (c.partner1 || '').trim(), p2 = (c.partner2 || '').trim();
  const photos = (c.photos || []).filter((p) => isSafeUrl(p.url));
  const rows = (c.schedule || []).map((r, i) => ({ r, i })).filter(({ r }) => r.title || r.time);
  const hasDay = rows.length > 0 || !!events;
  const sections = [
    { id: 'top', label: 'Invitation', show: true },
    { id: 'day', label: 'The Day', show: hasDay },
    { id: 'moments', label: 'Our Moments', show: photos.length > 0 },
    { id: 'details', label: 'Details', show: true },
  ].filter((x) => x.show);
  const jump = (id: string) => {
    const el = sc.current?.querySelector<HTMLElement>(`[data-sec="${id}"]`); if (!el || !sc.current) return;
    sc.current.scrollTo({ top: id === 'top' ? 0 : el.getBoundingClientRect().top - sc.current.getBoundingClientRect().top + sc.current.scrollTop - 24, behavior: 'smooth' });
  };
  useEffect(() => {
    const box = sc.current; if (!box) return;
    const on = () => {
      let cur = 'top';
      for (const s of sections) {
        const el = box.querySelector<HTMLElement>(`[data-sec="${s.id}"]`); if (!el) continue;
        if (el.getBoundingClientRect().top - box.getBoundingClientRect().top < box.clientHeight * 0.4) cur = s.id;
      }
      setActive(cur);
    };
    box.addEventListener('scroll', on, { passive: true }); on();
    return () => box.removeEventListener('scroll', on);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasDay, photos.length]);

  const longest = Math.max(p1.length, p2.length, 4);
  const nameSize = `clamp(54px, ${Math.min(17, 150 / longest)}vw, 104px)`;
  const SHADOW = '0 2px 14px rgba(14,22,8,.7), 0 1px 2px rgba(14,22,8,.6)';
  const q = encodeURIComponent([c.venue, c.address].filter(Boolean).join(', '));
  const mapUrl = isSafeUrl(c.mapLink) && /^https?:\/\//i.test(c.mapLink) ? c.mapLink : `https://www.google.com/maps/search/?api=1&query=${q}`;
  const raw = (c.rsvpPhone || '').replace(/\D/g, '');
  const phone = /^0\d{9}$/.test(raw) ? `254${raw.slice(1)}` : raw;
  const wa = (yes: boolean) => {
    const me = guest ? `This is ${guest}. ` : '';
    return `https://wa.me/${phone}?text=${encodeURIComponent(yes ? `${me}Thank you for the invitation. I will be there!` : `${me}Thank you for the invitation. Sadly I cannot make it.`)}`;
  };
  const head = (t: string, sub?: string) => (
    <div className="text-center" style={{ marginBottom: 22 }}>
      <p className={SCRIPT} style={{ fontSize: 'clamp(46px, 13vw, 64px)', color: SAGE, lineHeight: 1.05 }}>{t}</p>
      {sub && <p className={`${SERIF} italic`} style={{ fontSize: 18, color: MUTED }}>{sub}</p>}
    </div>
  );
  const label = (t: string) => <p className={`${SERIF} italic`} style={{ fontSize: 18, color: GOLD, fontWeight: 600, marginBottom: 2 }}>{t}</p>;

  return (
    <div className="absolute inset-0">
      <motion.div aria-hidden className="absolute inset-0 pointer-events-none" style={{ background: veilBg }} />
      <div ref={sc} className="absolute inset-0 overflow-y-auto overflow-x-hidden" style={{ scrollbarWidth: 'none', overscrollBehavior: 'contain' }} data-noswipe>
        {/* the invitation, written across the garden */}
        <section data-sec="top" className="relative flex flex-col items-center justify-center text-center px-6" style={{ height: h, color: '#FBF6E6' }}>
          <motion.div style={{ opacity: heroO, y: heroY }} className="w-full" >
            {guest && <p className={SCRIPT} style={{ fontSize: 30, color: '#EBDDB4', textShadow: SHADOW, marginBottom: 6 }}>Dear {guest},</p>}
            {c.intro && <p className={`${SERIF} italic`} style={{ fontSize: 21, textShadow: SHADOW, lineHeight: 1.25 }}>{c.intro}</p>}
            <div style={{ margin: '8px 0 6px' }}>
              {p1 && <p className={SCRIPT} style={{ fontSize: nameSize, lineHeight: 1.0, textShadow: SHADOW }}>{p1}</p>}
              {p1 && p2 && <p className={SCRIPT} style={{ fontSize: 'clamp(30px, 8vw, 50px)', lineHeight: 0.85, color: '#E8D49A', textShadow: SHADOW }}>&amp;</p>}
              {p2 && <p className={SCRIPT} style={{ fontSize: nameSize, lineHeight: 1.0, textShadow: SHADOW }}>{p2}</p>}
            </div>
            {c.request && <p className={`${SERIF} italic mx-auto`} style={{ fontSize: 21, lineHeight: 1.3, maxWidth: 460, textShadow: SHADOW }}>{c.request}</p>}
            <div aria-hidden className="mx-auto" style={{ width: 120, height: 1, background: 'linear-gradient(90deg, transparent, #E8D49A, transparent)', margin: '16px auto' }} />
            {c.dateText && <p className={SERIF} style={{ fontSize: 'clamp(24px, 6.4vw, 32px)', fontWeight: 700, lineHeight: 1.2, textShadow: SHADOW }}>{c.dateText}</p>}
            {c.timeText && <p className={SERIF} style={{ fontSize: 21, textShadow: SHADOW }}>{c.timeText}</p>}
            {c.venue && <p className={`${SERIF} italic`} style={{ fontSize: 24, marginTop: 8, textShadow: SHADOW }}>{c.venue}</p>}
            {c.address && <p className={SERIF} style={{ fontSize: 17, textShadow: SHADOW, opacity: 0.95 }}>{c.address}</p>}
            {events && (
              <div style={{ marginTop: 18 }}>
                <button type="button" onClick={() => onCal(events.day)} className={SERIF} style={pill(1.25, true)}><Calendar size={20} strokeWidth={2} />Add to calendar</button>
              </div>
            )}
          </motion.div>
          <motion.button type="button" aria-label="Walk down the path" onClick={() => jump(sections[1]?.id || 'details')} className="absolute left-1/2 flex flex-col items-center"
            style={{ bottom: 22, x: '-50%', color: '#FBF6E6', textShadow: SHADOW, opacity: heroO }} animate={{ y: [0, 7, 0] }} transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}>
            <span className={`${SERIF} italic`} style={{ fontSize: 17 }}>Walk down the path</span>
            <ChevronDown size={26} />
          </motion.button>
        </section>

        {/* the long paper */}
        <div style={{ filter: 'drop-shadow(0 -6px 18px rgba(14,22,8,.35))' }}>
          <div className="mx-auto" style={{ maxWidth: 680, clipPath: TORN, background: 'linear-gradient(180deg, #FBF8EC 0%, #F5EFDF 100%)', padding: '56px clamp(20px, 6vw, 48px) 120px', color: INK }}>
            {hasDay && (
              <section data-sec="day" style={{ paddingBottom: 44 }}>
                <Reveal root={sc}>{head('The Day', c.dateText)}</Reveal>
                {events && (
                  <Reveal root={sc}>
                    <p className="text-center" style={{ marginBottom: 26 }}>
                      <button type="button" onClick={() => onCal(events.day)} className={SERIF} style={pill(1.1, true)}><Calendar size={18} strokeWidth={2} />Add the whole day</button>
                    </p>
                  </Reveal>
                )}
                <ol className="relative mx-auto" style={{ margin: 0, padding: 0, listStyle: 'none', maxWidth: 520 }}>
                  <span aria-hidden className="absolute" style={{ left: 86, top: 10, bottom: 10, width: 1.5, background: `linear-gradient(to bottom, ${GOLD}, ${GOLD_SOFT}, ${GOLD})` }} />
                  {rows.map(({ r, i }) => {
                    const ev = events?.moments[i];
                    return (
                      <li key={i}>
                        <Reveal root={sc}>
                          <div className="relative flex items-start" style={{ paddingBottom: 26, gap: 12 }}>
                            <p className={SERIF} style={{ width: 70, textAlign: 'right', fontSize: 18, fontWeight: 700, color: SAGE, lineHeight: 1.2, paddingTop: 2 }}>{r.time}</p>
                            <span aria-hidden className="shrink-0 rounded-full" style={{ marginTop: 6, marginLeft: 3, width: 13, height: 13, background: '#F5EFDF', border: `2px solid ${GOLD}`, zIndex: 1 }} />
                            <div className="flex-1 min-w-0" style={{ paddingLeft: 4 }}>
                              {r.title && <p className={SERIF} style={{ fontSize: 23, fontWeight: 600, lineHeight: 1.15 }}>{r.title}</p>}
                              {r.note && <p className={`${SERIF} italic`} style={{ fontSize: 17, color: MUTED, lineHeight: 1.3 }}>{r.note}</p>}
                            </div>
                            {ev && (
                              <button type="button" onClick={() => onCal(ev)} aria-label={`Add ${r.title} to your calendar`} className="shrink-0 flex items-center justify-center rounded-full"
                                style={{ width: 36, height: 36, color: SAGE, border: `1px solid ${GOLD}`, background: 'rgba(255,252,243,.7)' }}><Plus size={18} strokeWidth={2.2} /></button>
                            )}
                          </div>
                        </Reveal>
                      </li>
                    );
                  })}
                </ol>
                <Sprig />
              </section>
            )}

            {photos.length > 0 && (
              <section data-sec="moments" style={{ paddingBottom: 44 }}>
                <Reveal root={sc}>{head('Our Moments')}</Reveal>
                <div style={{ columnCount: photos.length > 1 ? 2 : 1, columnGap: 16, maxWidth: photos.length > 1 ? undefined : 320, margin: '0 auto' }}>
                  {photos.map((p, i) => (
                    <motion.button key={i} type="button" onClick={() => onPhoto(i)} aria-label={`Open photo ${i + 1}`} className="block w-full text-left"
                      style={{ breakInside: 'avoid', marginBottom: 18, background: '#FDFBF4', padding: '8px 8px 4px', boxShadow: '0 6px 14px rgba(70,56,30,.3), 0 1px 2px rgba(70,56,30,.4)', rotate: TILT[i % 12] }}
                      initial={{ opacity: 0, y: 34, rotate: TILT[i % 12] * 2 }} whileInView={{ opacity: 1, y: 0, rotate: TILT[i % 12] }} viewport={{ once: true, amount: 0.1, root: sc as React.RefObject<Element> }} transition={{ duration: 0.7, ease: [0.25, 0.8, 0.3, 1] }}
                      whileTap={{ scale: 0.98 }}>
                      <img src={p.url} alt={p.caption || ''} loading="lazy" draggable={false} className="block w-full select-none" style={{ height: 'auto', background: '#EFEADB' }} />
                      <span className={`${SCRIPT} block text-center`} style={{ fontSize: 20, lineHeight: '30px', minHeight: 30, color: MUTED }}>{p.caption}</span>
                    </motion.button>
                  ))}
                </div>
                <Sprig />
              </section>
            )}

            <section data-sec="details" className="text-center mx-auto" style={{ maxWidth: 480 }}>
              <Reveal root={sc}>{head('Details')}</Reveal>
              {(c.venue || c.address) && (
                <Reveal root={sc}>
                  <div style={{ marginBottom: 30 }}>
                    {label('Where')}
                    {c.venue && <p className={SERIF} style={{ fontSize: 24, fontWeight: 700, lineHeight: 1.2 }}>{c.venue}</p>}
                    {c.address && <p className={SERIF} style={{ fontSize: 18, color: MUTED, lineHeight: 1.3 }}>{c.address}</p>}
                    <a href={mapUrl} target="_blank" rel="noopener noreferrer" className={SERIF} style={{ ...pill(1.1), marginTop: 12, textDecoration: 'none' }}>Show on the map</a>
                  </div>
                </Reveal>
              )}
              {(phone || c.rsvpBy) && (
                <Reveal root={sc}>
                  <div style={{ marginBottom: 30 }}>
                    <Sprig />
                    <p className={SCRIPT} style={{ fontSize: 40, color: SAGE, lineHeight: 1.1, marginTop: 8 }}>Will you join us?</p>
                    {c.rsvpBy && <p className={`${SERIF} italic`} style={{ fontSize: 18, color: MUTED }}>{c.rsvpBy}</p>}
                    {phone && (
                      <div className="flex flex-wrap justify-center" style={{ gap: 10, marginTop: 14 }}>
                        <a href={wa(true)} target="_blank" rel="noopener noreferrer" className={SERIF} style={{ ...pill(1.1, true), textDecoration: 'none' }}>I will be there</a>
                        <a href={wa(false)} target="_blank" rel="noopener noreferrer" className={SERIF} style={{ ...pill(1.1), textDecoration: 'none' }}>I cannot make it</a>
                      </div>
                    )}
                  </div>
                </Reveal>
              )}
              {c.dressCode && (
                <Reveal root={sc}>
                  <div style={{ marginBottom: 30 }}>
                    {label('Dress code')}
                    <p className={SERIF} style={{ fontSize: 20, lineHeight: 1.35 }}>{c.dressCode}</p>
                  </div>
                </Reveal>
              )}
              {c.welcome && (
                <Reveal root={sc}>
                  <div style={{ marginBottom: 30 }}>
                    <Sprig />
                    {label('A note from us')}
                    <p className={SERIF} style={{ fontSize: 20, lineHeight: 1.45, whiteSpace: 'pre-line' }}><RichText text={c.welcome} strongClassName="font-bold" /></p>
                  </div>
                </Reveal>
              )}
              <p className={`${SCRIPT}`} style={{ fontSize: 34, color: GOLD, marginTop: 8 }}>{[p1, p2].filter(Boolean).join(' & ')}</p>
              <p style={{ marginTop: 18 }}>
                <button type="button" onClick={onReplay} className={`${SERIF} italic underline underline-offset-4`} style={{ fontSize: 17, color: MUTED }}>Walk in again</button>
              </p>
            </section>
          </div>
        </div>
      </div>

      {/* a small pill to jump between the parts */}
      <motion.nav aria-label="Jump to" className="absolute left-0 right-0 flex justify-center" style={{ bottom: 14, opacity: navO, pointerEvents: navOn ? 'auto' : 'none', zIndex: 3 }}>
        <div className="flex items-center rounded-full px-2" style={{ background: 'rgba(250,246,236,.9)', border: `1px solid ${GOLD_SOFT}`, boxShadow: '0 6px 16px rgba(30,24,10,.35)', backdropFilter: 'blur(6px)', WebkitBackdropFilter: 'blur(6px)', height: 42 }}>
          {sections.map((s) => (
            <button key={s.id} type="button" onClick={() => jump(s.id)} className={`${SERIF} italic relative whitespace-nowrap rounded-full`}
              style={{ padding: '0 clamp(8px, 2.6vw, 16px)', height: 38, fontSize: 'clamp(15px, 4vw, 18px)', fontWeight: active === s.id ? 700 : 500, color: active === s.id ? SAGE : MUTED }}>
              {s.label}
              {active === s.id && <span className="absolute left-3 right-3" style={{ bottom: 5, height: 2, background: GOLD, borderRadius: 2 }} />}
            </button>
          ))}
        </div>
      </motion.nav>
    </div>
  );
}

const pill = (u: number, solid = false): React.CSSProperties => ({
  display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 7 * u, padding: `${7 * u}px ${16 * u}px`, borderRadius: 999, fontSize: 17 * u, fontWeight: 700,
  color: solid ? '#FBF7EA' : SAGE, background: solid ? `linear-gradient(180deg, #6b7c5c, ${SAGE})` : 'rgba(255,252,243,.55)', border: solid ? 'none' : `1px solid ${GOLD}`, boxShadow: solid ? '0 4px 10px rgba(60,75,48,.35)' : 'none', cursor: 'pointer',
});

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
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.25 }} onClick={() => setIndex(null)}>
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
