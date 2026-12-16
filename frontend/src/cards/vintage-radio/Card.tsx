import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useCardAudio } from '@/templates/shared/audio';
import { RichText } from '@/templates/shared/RichText';


/** The photo is cropped to 1920 x 1170 of the original; these are positions in percent of that crop. */
const KNOB_VOL: [number, number] = [56.7, 64.8];
const KNOB_TUNE: [number, number] = [82.3, 64.8];
const KNOB_SIZE = 9.5;
const BTN_A: [number, number] = [66.0, 72.0];
const BTN_B: [number, number] = [72.3, 72.0];
const DIAL = { left: 51.3, top: 24.8, width: 35.9, height: 26.5 };
const NEEDLE = { from: 55.7, to: 83.9, top: 26, height: 24 };
const GRILLE = { left: 12.8, top: 24.8, width: 33.6, height: 48.3 };
const POS_A = 0.27, POS_B = 0.74;
const SWEEP = 135; // degrees either side of straight up
const INK = '#4a2f1d';
const bell = (d: number) => Math.exp(-Math.pow(d / 0.05, 2));
const clamp = (v: number) => Math.min(1, Math.max(0, v));

/** Hiss, crackle and the odd pop, made in the browser so no file is needed. */
function makeStatic() {
  const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AC();
  const len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
  let b0 = 0, b1 = 0, b2 = 0;
  for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; b0 = 0.99765 * b0 + w * 0.099; b1 = 0.963 * b1 + w * 0.2965; b2 = 0.57 * b2 + w * 1.05; d[i] = (b0 + b1 + b2 + w * 0.18) * 0.22; }
  const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
  const band = ctx.createBiquadFilter(); band.type = 'bandpass'; band.frequency.value = 2400; band.Q.value = 0.45;
  const gain = ctx.createGain(); gain.gain.value = 0;
  src.connect(band); band.connect(gain); gain.connect(ctx.destination); src.start();
  let level = 0, pops = 0;
  const popTimer = window.setInterval(() => { if (level > 0.02 && Math.random() < 0.5) { const t = ctx.currentTime; gain.gain.setTargetAtTime(Math.min(1, level * 2.4), t, 0.002); gain.gain.setTargetAtTime(level, t + 0.03, 0.03); pops++; } }, 260);
  return {
    ctx, get pops() { return pops; },
    set(l: number) { level = l; gain.gain.setTargetAtTime(l, ctx.currentTime, 0.05); },
    resume() { if (ctx.state === 'suspended') void ctx.resume(); },
    close() { window.clearInterval(popTimer); try { src.stop(); } catch { /* already stopped */ } void ctx.close(); },
  };
}

/** A knob you can drag in a circle, wheel, or step with the arrow keys. A plain tap calls onTap. */
function Knob({ src, at, value, onChange, onTap, label, step }: { src: string; at: [number, number]; value: number; onChange: (v: number) => void; onTap?: () => void; label: string; step: number }) {
  const ref = useRef<HTMLButtonElement>(null);
  const drag = useRef<{ last: number; moved: number } | null>(null);
  const angleOf = (e: React.PointerEvent) => { const r = ref.current!.getBoundingClientRect(); return Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2)); };
  return (
    <button ref={ref} type="button" role="slider" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(value * 100)}
      className="absolute rounded-full touch-none cursor-grab active:cursor-grabbing focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#FFD25E]"
      style={{ left: `${at[0]}%`, top: `${at[1]}%`, width: `${KNOB_SIZE}%`, aspectRatio: '1 / 1', transform: 'translate(-50%,-50%)' }}
      onPointerDown={(e) => { ref.current!.setPointerCapture(e.pointerId); drag.current = { last: angleOf(e), moved: 0 }; }}
      onPointerMove={(e) => {
        const d = drag.current; if (!d) return;
        const a = angleOf(e); let da = a - d.last; if (da > Math.PI) da -= 2 * Math.PI; if (da < -Math.PI) da += 2 * Math.PI;
        d.last = a; d.moved += Math.abs(da); onChange(clamp(value + da / ((SWEEP * 2 * Math.PI) / 180)));
      }}
      onPointerUp={() => { const d = drag.current; drag.current = null; if (d && d.moved < 0.35) onTap?.(); }}
      onPointerCancel={() => { drag.current = null; }}
      onWheel={(e) => onChange(clamp(value - Math.sign(e.deltaY) * step))}
      onKeyDown={(e) => { if (e.key === 'ArrowRight' || e.key === 'ArrowUp') { e.preventDefault(); onChange(clamp(value + step)); } if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') { e.preventDefault(); onChange(clamp(value - step)); } if (e.key === 'Enter' || e.key === ' ') onTap?.(); }}>
      <img src={src} alt="" draggable={false} className="w-full h-full select-none pointer-events-none" style={{ transform: `rotate(${-SWEEP + value * SWEEP * 2}deg)`, filter: 'drop-shadow(0 5px 6px rgba(40,20,5,.45))' }} />
    </button>
  );
}

interface VintageRadioContent {
  recipient: string; sender: string; title: string; sealHint: string;
  musicLabel: string; voiceLabel: string;
  messagesTitle: string; messages: string[]; closing: string; signature: string;
}

export default function VintageRadio({ content }: { content: VintageRadioContent }) {
  const card = useCardAudio();
  const [on, setOn] = useState(false);
  const [tune, setTune] = useState(0.5);
  const [vol, setVol] = useState(0.6);
  const [shown, setShown] = useState(0);
  const [pressed, setPressed] = useState<0 | 1 | 2>(0);
  const eng = useRef<{ stat: ReturnType<typeof makeStatic>; music: HTMLAudioElement | null; voice: HTMLAudioElement | null } | null>(null);
  const grille = useRef<HTMLDivElement>(null);
  const live = useRef({ on, tune, vol }); live.current = { on, tune, vol };
  const tween = useRef<number>();
  const messages = (content.messages || []).filter(Boolean);
  const sA = card.hasMusic ? bell(tune - POS_A) : 0, sB = card.voiceUrl ? bell(tune - POS_B) : 0;

  const glideTo = (target: number) => {
    window.cancelAnimationFrame(tween.current ?? 0);
    const from = live.current.tune, t0 = performance.now();
    const step = (now: number) => { const p = Math.min(1, (now - t0) / 900), e = 1 - Math.pow(1 - p, 3); setTune(from + (target - from) * e); if (p < 1) tween.current = requestAnimationFrame(step); };
    tween.current = requestAnimationFrame(step);
  };
  const offAt = useRef(0);

  const powerOn = useCallback(() => {
    if (!eng.current) {
      const stat = makeStatic();
      const music = card.musicUrl ? Object.assign(new Audio(card.musicUrl), { loop: true, volume: 0 }) : null;
      const voice = card.voiceUrl ? Object.assign(new Audio(card.voiceUrl), { loop: true, volume: 0 }) : null;
      eng.current = { stat, music, voice };
    }
    eng.current.stat.resume(); eng.current.music?.play().catch(() => {});
    if (card.isYoutube) card.start();   // a YouTube song needs its hidden player started by this tap
    setOn(true);
    // Switching on finds the song by itself: a moment of static, then the dial glides to your music (or your voice note)
    if (card.hasMusic || card.voiceUrl) window.setTimeout(() => { if (live.current.on) glideTo(card.hasMusic ? POS_A : POS_B); }, 700);
  }, [card.musicUrl, card.voiceUrl, card.hasMusic, card.isYoutube]); // eslint-disable-line react-hooks/exhaustive-deps
  const powerOff = useCallback(() => { offAt.current = Date.now(); setOn(false); eng.current?.music?.pause(); eng.current?.voice?.pause(); eng.current?.stat.set(0); }, []);
  useEffect(() => () => { eng.current?.music?.pause(); eng.current?.voice?.pause(); eng.current?.stat.close(); eng.current = null; window.cancelAnimationFrame(tween.current ?? 0); }, []);

  // Everything you hear follows the dial and the volume knob.
  const setLevel = card.setLevel;
  useEffect(() => {
    const e = eng.current; if (!e) return;
    const a = card.hasMusic ? bell(tune - POS_A) : 0, b = card.voiceUrl ? bell(tune - POS_B) : 0, v = on ? vol : 0;
    if (card.isYoutube) setLevel(clamp(v * a));
    if (e.music) { e.music.volume = clamp(v * a); if (on && e.music.paused) e.music.play().catch(() => {}); }
    if (e.voice) {
      e.voice.volume = clamp(v * b);
      if (on && b > 0.02) { if (e.voice.paused) e.voice.play().catch(() => {}); } else if (!e.voice.paused) e.voice.pause();
    }
    const off = 1 - Math.max(a, b);
    e.stat.set(on ? v * (0.03 + 0.5 * Math.pow(off, 1.3)) : 0);
  }, [tune, vol, on, card.musicUrl, card.voiceUrl, card.hasMusic, card.isYoutube, setLevel]);

  // a YouTube song stays silent until the radio is on and tuned to it
  useEffect(() => { if (card.isYoutube) setLevel(0); }, [card.isYoutube, setLevel]);

  // The cloth of the speaker swells with the sound.
  useEffect(() => {
    let raf = 0, t = 0;
    const loop = () => {
      t += 0.05; const { on: o, tune: tu, vol: vo } = live.current;
      const a = card.hasMusic ? bell(tu - POS_A) : 0, b = card.voiceUrl ? bell(tu - POS_B) : 0;
      const sig = o ? vo * (0.4 + 0.6 * Math.abs(Math.sin(t * 2.3) * Math.sin(t * 0.9 + 1))) * (a * 1 + b * 0.7) + vo * (1 - Math.max(a, b)) * 0.25 * Math.random() : 0;
      if (grille.current) grille.current.style.transform = `scale(${1 + sig * 0.022})`;
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop); return () => cancelAnimationFrame(raf);
  }, [card.hasMusic, card.voiceUrl]);

  // Notes arrive one after another once the radio is on.
  useEffect(() => {
    if (!on || shown >= messages.length) return;
    const id = window.setTimeout(() => setShown((s) => s + 1), shown === 0 ? 900 : 3800); return () => clearTimeout(id);
  }, [on, shown, messages.length]);

  const press = (n: 1 | 2) => { if (!on) powerOn(); setPressed(n); window.setTimeout(() => setPressed(0), 220); glideTo(n === 1 ? POS_A : POS_B); };
  const changeTune = (v: number) => { if (!on) powerOn(); window.cancelAnimationFrame(tween.current ?? 0); setTune(v); };
  const changeVol = (v: number) => { if (!on) powerOn(); setVol(v); };

  const needle = NEEDLE.from + tune * (NEEDLE.to - NEEDLE.from);
  const label = !on ? '' : sA > 0.6 ? content.musicLabel : sB > 0.6 ? content.voiceLabel : 'tuning…';
  const lit = on;

  return (
    <div className="tpl-radio relative w-full h-screen h-[100dvh] overflow-y-auto overflow-x-hidden overscroll-contain lg:overflow-hidden lg:flex" style={{ background: 'linear-gradient(180deg,#E9E6E0 0%,#E4E0D8 55%,#D3CEC4 100%)' }}>
      <div className="sticky top-0 z-30 pt-3 pb-2 lg:static lg:w-[58%] lg:h-full lg:shrink-0 lg:flex lg:flex-col lg:justify-center" style={{ background: '#E7E4DD', boxShadow: '0 8px 14px -6px rgba(70,45,20,.28)' }}>
        <p className="text-center font-hand text-xl leading-none" style={{ color: INK }}>for {content.recipient}, from {content.sender}</p>
        <div className="relative mx-auto w-[min(100%,calc(36dvh*1.64))] lg:w-[min(100%,calc((100dvh-130px)*1.64))]" style={{ aspectRatio: '1920 / 1170' }}>
          <img src="/pack/vintage-radio/radio.webp" alt="A vintage wooden radio" draggable={false} className="absolute inset-0 w-full h-full select-none pointer-events-none"
            style={{ WebkitMaskImage: 'linear-gradient(to right,transparent,#000 6%,#000 94%,transparent),linear-gradient(to bottom,transparent,#000 6%,#000 92%,transparent)', WebkitMaskComposite: 'source-in', maskImage: 'linear-gradient(to right,transparent,#000 6%,#000 94%,transparent),linear-gradient(to bottom,transparent,#000 6%,#000 92%,transparent)', maskComposite: 'intersect' } as never} />
          {/* the speaker cloth, a copy of the photo that swells a little with the sound */}
          <div className="absolute overflow-hidden pointer-events-none" style={{ left: `${GRILLE.left}%`, top: `${GRILLE.top}%`, width: `${GRILLE.width}%`, height: `${GRILLE.height}%`, borderRadius: '2%' }}>
            <div ref={grille} className="absolute inset-0" style={{ transition: 'transform 60ms linear' }}>
              <img src="/pack/vintage-radio/radio.webp" alt="" draggable={false} className="absolute max-w-none select-none" style={{ width: `${10000 / GRILLE.width}%`, left: `${-GRILLE.left * 100 / GRILLE.width}%`, top: `${-GRILLE.top * 100 / GRILLE.height}%`, height: `${10000 / GRILLE.height}%` }} />
            </div>
          </div>
          {/* the dial lights up */}
          <div className="absolute pointer-events-none rounded-[1.5%]" style={{ left: `${DIAL.left}%`, top: `${DIAL.top}%`, width: `${DIAL.width}%`, height: `${DIAL.height}%`, overflow: 'hidden' }}>
            <motion.div className="absolute inset-0" initial={false} animate={{ opacity: lit ? 1 : 0 }} transition={{ duration: lit ? 1.6 : 0.5 }}
              style={{ background: 'radial-gradient(ellipse 80% 100% at 50% -5%,rgba(255,205,100,.95),rgba(255,170,60,.55) 45%,rgba(255,150,40,.18) 80%)', mixBlendMode: 'screen' }} />
            <motion.div className="absolute inset-0" initial={false} animate={{ opacity: lit ? 0 : 0.18 }} style={{ background: '#2a1a0e' }} />
          </div>
          <div className="absolute pointer-events-none rounded-full" style={{ left: `${needle}%`, top: `${NEEDLE.top}%`, width: '0.28%', minWidth: 2, height: `${NEEDLE.height}%`, background: '#CF3A2B', opacity: lit ? 1 : 0.55, boxShadow: lit ? '0 0 9px 2px rgba(255,90,50,.65)' : 'none', transform: 'translateX(-50%)', transition: 'opacity .6s' }} />
          <p className="absolute pointer-events-none text-center font-['Cormorant_Garamond'] font-bold whitespace-nowrap" style={{ left: `${DIAL.left + DIAL.width / 2}%`, top: '54%', transform: 'translateX(-50%)', color: '#5a3a1e', fontSize: 'clamp(11px, 2.3vw, 24px)' }}>{label}</p>

          <Knob src="/pack/vintage-radio/knob_a.webp" at={KNOB_VOL} value={vol} onChange={changeVol} onTap={() => (on ? powerOff() : powerOn())} label="Volume. Tap to switch the radio on or off" step={0.05} />
          <Knob src="/pack/vintage-radio/knob_b.webp" at={KNOB_TUNE} value={tune} onChange={changeTune} label="Tuning" step={0.02} />
          {([[BTN_A, 1], [BTN_B, 2]] as const).map(([p, n]) => (
            <button key={n} type="button" onClick={() => press(n)} aria-label={n === 1 ? `Tune to ${content.musicLabel}` : `Tune to ${content.voiceLabel}`} className="absolute rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#FFD25E]"
              style={{ left: `${p[0]}%`, top: `${p[1]}%`, width: '4.6%', aspectRatio: '1 / 1', transform: 'translate(-50%,-50%)', background: pressed === n ? 'radial-gradient(circle,rgba(70,40,10,.4),transparent 70%)' : 'transparent' }} />
          ))}
          {!on && <button type="button" onClick={() => { if (Date.now() - offAt.current > 700) powerOn(); }} aria-label="Switch the radio on" className="absolute inset-[12%] rounded-3xl" />}
        </div>
        <div className="flex items-center justify-center gap-3 mt-1 px-4 text-sm font-semibold" style={{ color: INK }}>
          <button type="button" onClick={() => (on ? powerOff() : powerOn())} aria-pressed={on} aria-label={on ? 'Switch the radio off' : 'Switch the radio on'} className="h-9 px-4 rounded-full shadow active:scale-95 font-semibold" style={{ background: on ? '#B5692E' : 'rgba(255,255,255,.7)', color: on ? '#fff' : INK }}>{on ? 'Off' : 'On'}</button>
          <span className="w-2" />
          <span className="opacity-70">Volume</span>
          <button type="button" className="w-9 h-9 rounded-full bg-white/70 shadow active:scale-95" aria-label="Volume down" onClick={() => changeVol(clamp(vol - 0.1))}>−</button>
          <button type="button" className="w-9 h-9 rounded-full bg-white/70 shadow active:scale-95" aria-label="Volume up" onClick={() => changeVol(clamp(vol + 0.1))}>+</button>
          <span className="w-4" />
          <span className="opacity-70">Tune</span>
          <button type="button" className="w-9 h-9 rounded-full bg-white/70 shadow active:scale-95" aria-label="Tune down" onClick={() => changeTune(clamp(tune - 0.03))}>◀</button>
          <button type="button" className="w-9 h-9 rounded-full bg-white/70 shadow active:scale-95" aria-label="Tune up" onClick={() => changeTune(clamp(tune + 0.03))}>▶</button>
        </div>
      </div>

      <div className="lg:flex-1 lg:h-full lg:overflow-y-auto lg:overscroll-contain" style={{ background: '#DDD8CE' }}>
      <div className="max-w-md mx-auto px-5 pb-28 pt-8 min-h-[60dvh] lg:pt-14">
        {!on && <motion.p className="text-center font-['Great_Vibes'] text-3xl mt-6" style={{ color: INK }} animate={{ opacity: [0.5, 1, 0.5] }} transition={{ duration: 2.2, repeat: Infinity }}>{content.sealHint}</motion.p>}
        {on && (
          <>
            <h1 className="text-center font-['Great_Vibes'] text-5xl leading-none" style={{ color: INK }}>{content.title}</h1>
            <p className="text-center font-['Cormorant_Garamond'] italic text-xl mt-2" style={{ color: '#7a5a3a' }}>{content.messagesTitle}</p>
            <ul className="mt-6 space-y-5 list-none p-0">
              <AnimatePresence>
                {messages.slice(0, shown).map((m, i) => (
                  <motion.li key={i} initial={{ opacity: 0, y: 30, rotate: 0 }} animate={{ opacity: 1, y: 0, rotate: (i % 2 ? 1 : -1) * (0.8 + (i % 3) * 0.5) }} transition={{ type: 'spring', stiffness: 90, damping: 14 }}
                    className="relative rounded-sm bg-[#FFFBF0] px-6 py-5 shadow-[0_10px_24px_rgba(70,45,20,.22)] border border-[#E8DCC4]">
                    <span className="absolute -top-2 left-1/2 -translate-x-1/2 w-16 h-4 rounded-sm bg-[#E9D4A0]/80 rotate-[-2deg]" aria-hidden />
                    <p className="font-['Cormorant_Garamond'] text-[21px] leading-[1.45] text-[#3C2E22]"><RichText text={m} strongClassName="font-bold" /></p>
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
            {shown >= messages.length && (
              <motion.div className="text-center mt-8" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.6 }}>
                <p className="font-['Cormorant_Garamond'] italic text-xl" style={{ color: '#7a5a3a' }}>{content.closing}</p>
                <p className="font-['Great_Vibes'] text-4xl" style={{ color: INK }}>{content.signature}</p>
              </motion.div>
            )}
          </>
        )}
      </div>
      </div>
    </div>
  );
}
