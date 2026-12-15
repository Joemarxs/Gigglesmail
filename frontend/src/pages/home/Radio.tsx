import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, animate, motion, useMotionValue } from 'framer-motion';
import { Volume2, VolumeX } from 'lucide-react';
import { useTemplates } from '../../lib/hooks';

interface Station { key: string; name: string; freq: string; line: string; glow: string }
const STATIONS: Station[] = [
  { key: 'birthday', name: 'Birthday', freq: '88.1', line: 'Candles, balloons and a room that goes quiet before the cake.', glow: '#F6A93B' },
  { key: 'love', name: 'Love', freq: '91.5', line: 'Wax-sealed letters and the words that are hard to say out loud.', glow: '#D6406A' },
  { key: 'flowers', name: 'Flowers', freq: '94.7', line: 'Notes tucked into a bouquet, from someone thinking of you.', glow: '#E58DB4' },
  { key: 'wedding', name: 'Wedding', freq: '98.3', line: 'An arch, a ring and the day everyone has been waiting for.', glow: '#E7D29A' },
  { key: 'surprise', name: 'Surprise', freq: '101.9', line: 'Doors that open, chests that creak and a gift at the bottom.', glow: '#8C7BF5' },
  { key: 'christmas', name: 'Christmas', freq: '105.5', line: 'Snow globes, crackers and a tree that lights up when you touch it.', glow: '#E0533F' },
];
const N = STATIONS.length;
const SPAN = 150;                          // the dial turns from -75 to +75 degrees
const angleOf = (i: number) => -SPAN / 2 + (i * SPAN) / (N - 1);
const nearest = (deg: number) => Math.max(0, Math.min(N - 1, Math.round(((deg + SPAN / 2) / SPAN) * (N - 1))));

// where things sit on the cut-out radio picture (fractions of its width)
const DIAL = { cx: 0.3292, cy: 0.2668, r: 0.1574 };
const ASPECT = 1400 / 987;

export function Radio() {
  const { templates } = useTemplates();
  const [idx, setIdx] = useState(0);
  const [sound, setSound] = useState(false);
  const [dragging, setDragging] = useState(false);
  const rot = useMotionValue(angleOf(0));
  const disc = useRef<HTMLDivElement>(null);
  const audio = useRef<HTMLAudioElement | null>(null);
  const st = STATIONS[idx];

  const goTo = (i: number) => {
    const n = ((i % N) + N) % N; setIdx(n);
    animate(rot, angleOf(n), { type: 'spring', stiffness: 130, damping: 15 });
  };

  /* dragging the dial */
  const drag = useRef<{ a0: number; r0: number; x: number; y: number; moved: boolean } | null>(null);
  const pointerAngle = (e: React.PointerEvent) => {
    const b = disc.current!.getBoundingClientRect();
    return (Math.atan2(e.clientY - (b.top + b.height / 2), e.clientX - (b.left + b.width / 2)) * 180) / Math.PI;
  };
  const down = (e: React.PointerEvent) => {
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    rot.stop(); drag.current = { a0: pointerAngle(e), r0: rot.get(), x: e.clientX, y: e.clientY, moved: false }; setDragging(true);
  };
  const move = (e: React.PointerEvent) => {
    const d = drag.current; if (!d) return;
    if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 5) d.moved = true;
    if (!d.moved) return;
    let delta = pointerAngle(e) - d.a0; if (delta > 180) delta -= 360; if (delta < -180) delta += 360;
    const v = Math.max(-SPAN / 2, Math.min(SPAN / 2, d.r0 + delta)); rot.set(v); setIdx(nearest(v));
  };
  const up = () => {
    const d = drag.current; drag.current = null; setDragging(false); if (!d) return;
    goTo(d.moved ? nearest(rot.get()) : idx + 1);   // a tap on the dial moves to the next station
  };
  const key = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') { e.preventDefault(); goTo(Math.min(N - 1, idx + 1)); }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') { e.preventDefault(); goTo(Math.max(0, idx - 1)); }
  };

  /* music: only the Christmas station has a tune, and only once sound is switched on */
  useEffect(() => {
    if (!audio.current) { audio.current = new Audio('/audio/christmas-default.mp3'); audio.current.loop = true; audio.current.volume = 0.35; }
    const a = audio.current;
    if (sound && st.key === 'christmas') a.play().catch(() => {}); else a.pause();
  }, [sound, st.key]);
  useEffect(() => () => { audio.current?.pause(); }, []);

  const picks = useMemo(() => (templates || []).filter((t) => (t.categories || [t.category]).includes(st.key)).slice(0, 3), [templates, st.key]);
  const total = useMemo(() => (templates || []).filter((t) => (t.categories || [t.category]).includes(st.key)).length, [templates, st.key]);

  const pct = (v: number) => `${(v * 100).toFixed(3)}%`;
  const D = DIAL.r * 2;
  return (
    <section id="radio" className="relative overflow-hidden bg-[#0A0F1E] text-white py-20 sm:py-28">
      <div aria-hidden className="absolute left-[8%] top-[18%] w-[70vmin] h-[70vmin] rounded-full blur-[90px] opacity-35 transition-colors duration-700" style={{ backgroundColor: st.glow }} />
      <div className="relative max-w-6xl mx-auto px-4 sm:px-6 grid lg:grid-cols-[1.12fr_0.88fr] gap-12 lg:gap-16 items-center">
        <div>
          <div className="relative mx-auto w-full max-w-[660px]" style={{ aspectRatio: String(ASPECT) }}>
            <img src="/landing/radio.webp" alt="" className="absolute inset-0 w-full h-full select-none" draggable={false}
              style={{ filter: 'drop-shadow(0 40px 40px rgba(0,0,0,.65))' }} />
            {/* the dial: a copy of the dial face that turns */}
            <div ref={disc} role="slider" tabIndex={0} aria-label="Tuning dial" aria-valuemin={0} aria-valuemax={N - 1} aria-valuenow={idx} aria-valuetext={st.name}
              onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onKeyDown={key}
              className={`absolute rounded-full overflow-hidden touch-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#F4C77E] ${dragging ? 'cursor-grabbing' : 'cursor-grab'}`}
              style={{ left: pct(DIAL.cx), top: pct(DIAL.cy * ASPECT), width: pct(D), aspectRatio: '1', transform: 'translate(-50%,-50%)' }}>
              <motion.div className="absolute inset-0" style={{ rotate: rot }}>
                <img src="/landing/radio.webp" alt="" draggable={false} className="absolute max-w-none select-none"
                  style={{ width: `${100 / D}%`, left: `${-((DIAL.cx - DIAL.r) / D) * 100}%`, top: `${-((DIAL.cy * 1 - DIAL.r) / D) * 100}%` }} />
              </motion.div>
              <span aria-hidden className="absolute left-1/2 top-[2%] -translate-x-1/2 w-[3px] h-[11%] rounded-full bg-[#b3261e] shadow-[0_0_6px_rgba(179,38,30,.8)]" />
            </div>
            {/* station name, lit in the speaker cloth */}
            <div className="absolute pointer-events-none flex flex-col items-start justify-center" style={{ left: '56%', top: '31%', width: '34%', height: '20%' }}>
              <AnimatePresence mode="wait">
                <motion.div key={st.key} className="rounded-[3px] px-3 py-1.5" style={{ background: 'rgba(250,240,218,.9)', boxShadow: '0 0 0 1px rgba(120,84,30,.45), 0 0 22px 4px rgba(255,200,110,.45)' }}
                  initial={{ opacity: 0, filter: 'blur(3px)' }} animate={{ opacity: 1, filter: 'blur(0px)' }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}>
                  <p className="font-serif-elegant italic font-semibold text-[#3a2410] leading-none text-[clamp(20px,4.6vw,38px)]" style={{ textShadow: '0 1px 0 rgba(255,240,210,.7)' }}>{st.name}</p>
                  <p className="font-hand text-[#6b4a22] text-[clamp(13px,2.4vw,20px)] leading-none mt-1">{st.freq} on the dial</p>
                </motion.div>
              </AnimatePresence>
            </div>
            {/* the two knobs step through the stations */}
            <button type="button" onClick={() => goTo(Math.max(0, idx - 1))} aria-label="Previous station" disabled={idx === 0}
              className="absolute rounded-full hover:bg-white/15 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#F4C77E] disabled:cursor-default"
              style={{ left: '20.8%', top: '85.6%', width: '11%', aspectRatio: '1', transform: 'translate(-50%,-50%)' }} />
            <button type="button" onClick={() => goTo(Math.min(N - 1, idx + 1))} aria-label="Next station" disabled={idx === N - 1}
              className="absolute rounded-full hover:bg-white/15 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#F4C77E] disabled:cursor-default"
              style={{ left: '86.6%', top: '85.6%', width: '11%', aspectRatio: '1', transform: 'translate(-50%,-50%)' }} />
          </div>
          <p className="text-center font-hand text-2xl text-white/60 mt-3">turn the dial, or tap it</p>
        </div>

        <div>
          <p className="font-hand text-3xl text-[#F4C77E]">Tune in to an occasion</p>
          <AnimatePresence mode="wait">
            <motion.div key={st.key} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.28 }}>
              <h2 className="font-serif-elegant italic font-semibold text-[clamp(44px,7vw,76px)] leading-[0.95] mt-2">{st.name}</h2>
              <p className="text-white/75 text-lg leading-relaxed mt-4 max-w-md">{st.line}</p>
              {picks.length > 0 && (
                <ul className="grid grid-cols-3 gap-3 mt-7 max-w-md">
                  {picks.map((t) => (
                    <li key={t.key}>
                      <Link to={`/designs/${t.key}`} className="group block">
                        <span className="relative block aspect-[8/5] rounded-md overflow-hidden ring-1 ring-white/15 group-hover:ring-[#F4C77E] transition" style={{ backgroundColor: t.paper }}>
                          <span aria-hidden className="absolute inset-0 grid place-items-center px-2 text-center font-serif-elegant italic font-semibold text-[15px] leading-tight" style={{ color: t.accent }}>{t.name}</span>
                          <img src={`/thumbs/${t.key}.png`} alt="" loading="lazy" className="relative w-full h-full object-cover"
                            onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }} />
                        </span>
                        <span className="block text-[13px] font-semibold mt-1.5 leading-tight group-hover:text-[#F4C77E]">{t.name}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
              <Link to={`/designs?category=${st.key}`} className="inline-block mt-6 font-semibold text-[#F4C77E] hover:underline underline-offset-4">
                {total > 0 ? `See all ${total} ${st.name.toLowerCase()} designs` : 'See all designs'}
              </Link>
            </motion.div>
          </AnimatePresence>

          <div className="mt-8 flex flex-wrap gap-2" role="group" aria-label="Stations">
            {STATIONS.map((s, i) => (
              <button key={s.key} type="button" onClick={() => goTo(i)} aria-pressed={i === idx}
                className={`px-3.5 py-1.5 rounded-full text-sm font-medium border transition ${i === idx ? 'bg-white text-ink border-white' : 'border-white/25 text-white/75 hover:text-white hover:border-white/60'}`}>
                {s.name}
              </button>
            ))}
          </div>
          <button type="button" onClick={() => setSound((v) => !v)} aria-pressed={sound}
            className="mt-5 inline-flex items-center gap-2 text-sm text-white/65 hover:text-white">
            {sound ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            {sound ? 'Sound on. The Christmas station has a tune.' : 'Sound off. Turn it on for the Christmas station.'}
          </button>
        </div>
      </div>
    </section>
  );
}
