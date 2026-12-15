import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AudioDock, useCardAudio } from '../shared/audio';
import { RichText } from '../shared/RichText';
import { LULLABY, playNote } from './notes';
import type { MusicBoxContent } from './content';

/** Geometry of the photo (1000 x 1083): where each key sits, and where the velvet lining is. */
const W = 1000, H = 1083;
const KEYS: [number, number, number, number][] = [[141.7, 720.8, 54.2, 98.3], [201.7, 720.8, 52.5, 98.3], [261.7, 720.8, 52.5, 98.3], [321.7, 720.8, 52.5, 98.3], [381.7, 720.8, 51.7, 98.3], [441.7, 720.8, 51.7, 98.3], [501.7, 720.8, 52.5, 98.3], [561.7, 720.8, 52.5, 98.3], [622.5, 720.8, 51.7, 98.3], [682.5, 720.8, 51.7, 98.3], [741.7, 720.8, 53.3, 98.3], [800.8, 720.8, 54.2, 98.3]];
const LID_SPLIT = 552;   // the hinge line in the photo
const PRESS = 9;         // how far a key sinks, in photo pixels
const pct = (v: number, of: number) => `${(v / of) * 100}%`;
const GAP_MS = 2600;     // a new line never replaces the last one faster than this

export default function MusicBox({ content }: { content: MusicBoxContent }) {
  const audio = useCardAudio();
  const [open, setOpen] = useState(false);
  const [down, setDown] = useState<number[]>([]);
  const [line, setLine] = useState(-1);
  const [playing, setPlaying] = useState(false);
  const [sparks, setSparks] = useState<{ id: number; x: number; k: number }[]>([]);
  const lines = (content.lines || []).filter(Boolean);
  const done = line >= lines.length;
  const lastLine = useRef(0);
  const sparkId = useRef(0);
  const timers = useRef<number[]>([]);
  const lineRef = useRef(line); lineRef.current = line;

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  // once the last line has been read, the closing words arrive on their own
  useEffect(() => { if (line >= 0 && line === lines.length - 1) { const id = window.setTimeout(() => setLine(lines.length), 4200); return () => clearTimeout(id); } }, [line, lines.length]);

  const advance = useCallback(() => {
    const now = Date.now();
    if (lineRef.current >= lines.length) return;
    if (lineRef.current < 0 || now - lastLine.current > GAP_MS) { lastLine.current = now; setLine((l) => l + 1); }
  }, [lines.length]);

  const press = useCallback((i: number) => {
    playNote(i);
    setDown((d) => (d.includes(i) ? d : [...d, i]));
    const id = ++sparkId.current;
    setSparks((s) => [...s.slice(-14), { id, x: KEYS[i][0] + KEYS[i][2] / 2, k: i }]);
    window.setTimeout(() => setSparks((s) => s.filter((p) => p.id !== id)), 1600);
    if (navigator.vibrate) navigator.vibrate(6);
    advance();
  }, [advance]);
  const release = useCallback((i: number) => setDown((d) => d.filter((x) => x !== i)), []);

  const openBox = () => { if (open) return; audio.start(); setOpen(true); };

  // Fingers (and the mouse) can play several keys at once and slide across them.
  const touches = useRef(new Map<number, number>());
  const keyAt = (e: React.PointerEvent) => {
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * W;
    return KEYS.findIndex(([kx, , kw]) => x >= kx - 4 && x <= kx + kw + 4);
  };
  const onDown = (e: React.PointerEvent) => { e.preventDefault(); (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); const k = keyAt(e); if (k >= 0) { touches.current.set(e.pointerId, k); press(k); } };
  const onMove = (e: React.PointerEvent) => {
    if (!touches.current.has(e.pointerId)) return;
    const k = keyAt(e), prev = touches.current.get(e.pointerId)!;
    if (k !== prev) { release(prev); if (k >= 0) { touches.current.set(e.pointerId, k); press(k); } else touches.current.delete(e.pointerId); }
  };
  const onUp = (e: React.PointerEvent) => { const k = touches.current.get(e.pointerId); touches.current.delete(e.pointerId); if (k !== undefined) release(k); };

  const playTune = () => {
    if (playing) return; audio.start(); setPlaying(true);
    let t = 250; const beat = 430;
    LULLABY.forEach(([k, beats]) => {
      timers.current.push(window.setTimeout(() => press(k), t));
      timers.current.push(window.setTimeout(() => release(k), t + Math.min(220, beats * beat * 0.6)));
      t += beats * beat;
    });
    timers.current.push(window.setTimeout(() => setPlaying(false), t + 600));
  };

  const size = 'min(94vw, 760px, calc((100dvh - 150px) * 0.923))';

  return (
    <div className="relative w-full min-h-[100dvh] overflow-hidden flex flex-col items-center justify-center px-2 py-6"
      style={{ background: 'radial-gradient(ellipse 70% 55% at 50% 38%, #4a3020 0%, #24160f 55%, #120a07 100%)' }}>
      <div className="absolute inset-x-0 bottom-0 h-[30%] pointer-events-none" style={{ background: 'linear-gradient(180deg,rgba(0,0,0,0),rgba(0,0,0,.55))' }} aria-hidden />

      <p className="relative font-['Great_Vibes'] text-3xl sm:text-4xl text-[#FFE9C8] mb-3 text-center drop-shadow">{content.title}</p>

      <div className="relative select-none" style={{ width: size, aspectRatio: `${W} / ${H}` }}>
        <div className="absolute rounded-[50%] bg-black/70 blur-2xl" style={{ left: '6%', right: '6%', bottom: '-1%', height: '5%' }} aria-hidden />

        {/* closed: the lid is a plain button until it is tapped */}
        <motion.button type="button" onClick={openBox} aria-label="Open the music box" disabled={open}
          className="absolute inset-0 w-full h-full cursor-pointer focus:outline-none focus-visible:ring-4 focus-visible:ring-[#FFE9C8]/60 rounded-lg"
          animate={{ opacity: open ? 0 : 1 }} transition={{ duration: 0.55, delay: open ? 0.25 : 0 }} style={{ pointerEvents: open ? 'none' : 'auto' }}
          whileTap={{ scale: 0.99 }}>
          <img src="/music-box/closed.webp" alt="" draggable={false} className="w-full h-full block" />
        </motion.button>

        {/* open: the body is always there under the closed photo; the lid swings up from the hinge */}
        <div className="absolute inset-0 pointer-events-none" style={{ clipPath: `inset(${pct(LID_SPLIT, H)} 0 0 0)`, opacity: open ? 1 : 0, transition: 'opacity .3s .15s' }}>
          <img src="/music-box/open.webp" alt="" draggable={false} className="w-full h-full block" />
        </div>
        <motion.div className="absolute inset-0 pointer-events-none" style={{ clipPath: `inset(0 0 ${pct(H - LID_SPLIT, H)} 0)`, transformOrigin: `50% ${pct(LID_SPLIT, H)}` }}
          initial={false} animate={{ scaleY: open ? 1 : 0.08, opacity: open ? 1 : 0 }} transition={{ duration: 0.9, delay: open ? 0.15 : 0, ease: [0.2, 0.8, 0.2, 1] }}>
          <img src="/music-box/open.webp" alt="" draggable={false} className="w-full h-full block" />
        </motion.div>

        {/* words on the velvet lining */}
        {open && (
          <div className="absolute flex items-center justify-center text-center px-[3%]" style={{ left: pct(120, W), right: pct(120, W), top: pct(76, H), height: pct(414, H) }}>
            <AnimatePresence mode="wait">
              {line < 0 && <motion.p key="hint" initial={{ opacity: 0 }} animate={{ opacity: [0.4, 0.9, 0.4] }} transition={{ duration: 2.4, repeat: Infinity, delay: 1 }} className="font-['Cormorant_Garamond'] italic text-[clamp(16px,3.4vw,26px)] text-[#E9D3A6]">Press a key</motion.p>}
              {line >= 0 && !done && (
                <motion.p key={line} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.8 }}
                  className="font-['Great_Vibes'] text-[clamp(22px,5.4vw,44px)] leading-[1.15] text-[#FFF1D8]" style={{ textShadow: '0 0 18px rgba(255,205,120,.35)' }}><RichText text={lines[line]} /></motion.p>
              )}
              {done && (
                <motion.div key="end" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 1 }}>
                  <p className="font-['Great_Vibes'] text-[clamp(26px,6.6vw,52px)] leading-tight text-[#FFE2A8]">{content.finalTitle}</p>
                  <p className="font-['Cormorant_Garamond'] italic text-[clamp(14px,3vw,22px)] mt-2 text-[#E9D3A6]">{content.closing}</p>
                  <p className="font-['Great_Vibes'] text-[clamp(22px,5vw,38px)] text-[#FFF1D8]">{content.signature}</p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}

        {/* the keys: each one is its own photo that sinks when pressed */}
        {open && KEYS.map(([x, y, w, h], i) => (
          <img key={i} src={`/music-box/key${String(i + 1).padStart(2, '0')}.webp`} alt="" draggable={false} className="absolute pointer-events-none"
            style={{ left: pct(x, W), top: pct(y, H), width: pct(w, W), height: pct(h, H), transform: `translateY(${down.includes(i) ? (PRESS / h) * 100 : 0}%)`, filter: down.includes(i) ? 'brightness(.9) drop-shadow(0 1px 1px rgba(0,0,0,.4))' : undefined, transition: 'transform 70ms ease-out' }} />
        ))}

        {/* tiny sparks lift off the comb */}
        {sparks.map((s) => (
          <motion.span key={s.id} className="absolute rounded-full pointer-events-none" aria-hidden
            style={{ left: pct(s.x, W), top: pct(700, H), width: 7, height: 7, background: '#FFD98A', boxShadow: '0 0 10px 3px rgba(255,205,120,.7)' }}
            initial={{ opacity: 0.95, y: 0, x: 0 }} animate={{ opacity: 0, y: -90 - (s.k % 4) * 22, x: ((s.k % 3) - 1) * 22 }} transition={{ duration: 1.5, ease: 'easeOut' }} />
        ))}

        {/* the playable surface: a transparent layer over the keys, with real buttons for the keyboard */}
        {open && (
          <div className="absolute touch-none cursor-pointer" style={{ left: pct(130, W), width: pct(740, W), top: pct(700, H), height: pct(150, H) }}
            onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
            {KEYS.map(([x, , w], i) => (
              <button key={i} type="button" aria-label={`Key ${i + 1}`} className="absolute top-0 h-full opacity-0 focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-[#FFE9C8] rounded"
                style={{ left: pct(x - 130, 740), width: pct(w, 740) }}
                onKeyDown={(e) => { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); press(i); } }} onKeyUp={(e) => { if (e.key === 'Enter' || e.key === ' ') release(i); }} />
            ))}
          </div>
        )}
      </div>

      <div className="relative mt-4 min-h-[56px] flex flex-col items-center gap-2">
        {!open ? (
          <motion.p animate={{ opacity: [0.5, 1, 0.5] }} transition={{ duration: 2.4, repeat: Infinity }} className="font-['Cormorant_Garamond'] italic text-lg text-[#FFE9C8]">{content.sealHint || 'Tap the lid to open the music box'}</motion.p>
        ) : (
          <button type="button" onClick={playTune} disabled={playing}
            className="rounded-full bg-[#FFE9C8] text-[#3a2416] px-6 py-2.5 font-semibold shadow-[0_8px_24px_rgba(0,0,0,.45)] hover:bg-white disabled:opacity-60 focus:outline-none focus-visible:ring-4 focus-visible:ring-[#FFE9C8]/50">
            {playing ? 'Playing…' : 'Play me a lullaby'}
          </button>
        )}
      </div>
      <AudioDock variant="velvet" />
    </div>
  );
}
