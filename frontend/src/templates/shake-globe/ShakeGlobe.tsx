import { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { AudioDock, useCardAudio } from '../shared/audio';
import { RichText } from '../shared/RichText';
import { GLOBE, GlobeScene } from './Scene';
import { useSnow } from './useSnow';
import type { ShakeGlobeContent } from './content';

const LIGHTS = [[8, 12, '#ffcf7a'], [22, 6, '#ff7b7b'], [36, 15, '#9be7ff'], [52, 7, '#ffcf7a'], [67, 14, '#8dff9f'], [81, 6, '#ff7b7b'], [93, 13, '#ffcf7a'], [14, 30, '#9be7ff'], [76, 28, '#ffcf7a']] as const;

type MotionPerm = { requestPermission?: () => Promise<'granted' | 'denied'> };

export default function ShakeGlobe({ content }: { content: ShakeGlobeContent }) {
  const audio = useCardAudio();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const letterRef = useRef<HTMLElement>(null);
  const [calm, setCalm] = useState(true);
  const [shaken, setShaken] = useState(false);
  const [settled, setSettled] = useState(false);
  const [letter, setLetter] = useState(false);
  const reduce = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const paras = (content.paragraphs || []).filter(Boolean);

  const onEnergy = useCallback((e: number) => setCalm(e < 0.12), []);
  const { kick, push, totalShakes } = useSnow(canvasRef, { count: reduce ? 120 : 280, onEnergy });

  // Whole-globe wobble: a damped spring so a shake visibly rocks the glass.
  const wob = useRef({ x: 0, vx: 0, r: 0, vr: 0 });
  useEffect(() => {
    let raf = 0, last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000); last = now; const w = wob.current;
      w.vx += (-w.x * 140 - w.vx * 9) * dt; w.x += w.vx * dt;
      w.vr += (-w.r * 120 - w.vr * 8) * dt; w.r += w.vr * dt;
      if (wrapRef.current) wrapRef.current.style.transform = `translate3d(${w.x.toFixed(1)}px,0,0) rotate(${w.r.toFixed(2)}deg)`;
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  const shake = useCallback((strength = 0.9, dir = Math.random() < 0.5 ? -1 : 1) => {
    audio.start();
    kick(strength, dir * 0.8, -0.3);
    if (!reduce) { wob.current.vx += dir * 520 * strength; wob.current.vr += -dir * 90 * strength; }
    if (navigator.vibrate) navigator.vibrate(18);
  }, [audio, kick, reduce]);

  // The message appears once the snow has been stirred properly and then starts to clear.
  useEffect(() => { if (!shaken && totalShakes() >= 0.9) setShaken(true); }, [calm, shaken, totalShakes]);
  useEffect(() => { if (shaken && calm && !settled) { const id = window.setTimeout(() => setSettled(true), 900); return () => clearTimeout(id); } }, [shaken, calm, settled]);

  // Phone shake.
  const listening = useRef(false);
  const startMotion = useCallback(async () => {
    if (listening.current || typeof DeviceMotionEvent === 'undefined') return;
    const ask = (DeviceMotionEvent as unknown as MotionPerm).requestPermission;
    try { if (ask && (await ask.call(DeviceMotionEvent)) !== 'granted') return; } catch { return; }
    listening.current = true;
    let lastShake = 0;
    window.addEventListener('devicemotion', (e) => {
      const a = e.acceleration; if (!a) return;
      const mag = Math.hypot(a.x || 0, a.y || 0, a.z || 0), now = Date.now();
      if (mag > 11 && now - lastShake > 220) { lastShake = now; shake(Math.min(1, mag / 28), (a.x || 0) > 0 ? 1 : -1); }
    });
  }, [shake]);

  // Dragging the globe pushes the water around; a plain tap is a shake.
  const drag = useRef<{ id: number; x: number; y: number; moved: number } | null>(null);
  const onDown = (e: React.PointerEvent) => { drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: 0 }; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); void startMotion(); };
  const onMove = (e: React.PointerEvent) => {
    const d = drag.current; if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.x, dy = e.clientY - d.y; d.x = e.clientX; d.y = e.clientY; d.moved += Math.abs(dx) + Math.abs(dy);
    const w = wob.current; if (!reduce) { w.x = Math.max(-26, Math.min(26, w.x + dx * 0.5)); w.r = Math.max(-5, Math.min(5, w.r + dx * 0.06)); }
    push(-dx / 6, -dy / 6);
    if (Math.abs(dx) + Math.abs(dy) > 14) { audio.start(); kick(0.07 + Math.min(0.18, (Math.abs(dx) + Math.abs(dy)) / 260)); }
  };
  const onUp = (e: React.PointerEvent) => { const d = drag.current; drag.current = null; if (d && d.moved < 8 && e.type === 'pointerup') shake(); };

  const open = () => { setLetter(true); window.setTimeout(() => letterRef.current?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' }), 80); };

  const size = 'min(90vw, 540px, calc((100dvh - 170px) * 0.915))';
  const { w, h } = GLOBE;

  return (
    <div className="relative w-full min-h-[100dvh] overflow-x-hidden" style={{ background: 'linear-gradient(180deg,#070d22 0%,#101c3f 38%,#1f1a26 62%,#2b1b12 100%)' }}>
      <style>{`
        @keyframes sg-tw{0%,100%{opacity:.35}50%{opacity:1}}
        @keyframes sg-fl{0%,100%{opacity:1}45%{opacity:.82}70%{opacity:.95}}
        @keyframes sg-sm{0%{transform:translateY(0);opacity:0}30%{opacity:1}100%{transform:translateY(-34px);opacity:0}}
        @keyframes sg-bo{0%,100%{opacity:.5;transform:scale(1)}50%{opacity:.95;transform:scale(1.15)}}
        .sg-twinkle{animation:sg-tw 2.6s ease-in-out infinite}.sg-flicker{animation:sg-fl 3.4s ease-in-out infinite}.sg-smoke{animation:sg-sm 4.5s ease-out infinite}
        @media (prefers-reduced-motion: reduce){.sg-twinkle,.sg-flicker,.sg-smoke{animation:none}}
      `}</style>

      {/* warm room: out-of-focus tree lights and a wooden table */}
      <div className="sg-backdrop absolute inset-0 pointer-events-none" aria-hidden>
        {LIGHTS.map(([x, y, c], i) => (
          <span key={i} className="absolute rounded-full blur-[14px]" style={{ left: `${x}%`, top: `${y}%`, width: 40 + (i % 3) * 16, height: 40 + (i % 3) * 16, background: c, opacity: 0.4, animation: reduce ? undefined : `sg-bo ${3 + (i % 4)}s ease-in-out ${i * 0.4}s infinite` }} />
        ))}
        <div className="absolute inset-x-0 bottom-0 h-[34%]" style={{ background: 'linear-gradient(180deg,rgba(43,27,18,0) 0%,#3a2416 22%,#24150d 100%)' }} />
      </div>

      <section className="relative min-h-[100dvh] flex flex-col items-center justify-center px-3 pt-8 pb-6">
        <p className="font-['Great_Vibes'] text-3xl sm:text-4xl text-[#ffe7b8] drop-shadow mb-2 text-center">A little snow for {content.recipient}</p>

        <div style={{ width: size, aspectRatio: `${w} / ${h}` }} className="relative select-none touch-none">
          {/* contact shadow on the table */}
          <div className="absolute rounded-[50%] bg-black/60 blur-xl" style={{ left: '12%', right: '10%', bottom: '1.5%', height: '5%' }} aria-hidden />
          <div ref={wrapRef} className="absolute inset-0" style={{ transformOrigin: '50% 94%', willChange: 'transform' }}
            role="button" tabIndex={0} aria-label="Shake the snow globe"
            onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); void startMotion(); shake(); } }}>
            <GlobeScene scene={content.scene} />

            {/* the message, written on the glass as the snow clears */}
            <motion.div className="absolute text-center pointer-events-none" style={{ left: '22%', right: '22%', top: `${((GLOBE.cy - 150) / h) * 100}%` }}
              initial={{ opacity: 0, y: 8 }} animate={{ opacity: settled ? 1 : 0, y: settled ? 0 : 8 }} transition={{ duration: 1.6 }}>
              <p className="font-['Great_Vibes'] text-[clamp(28px,7.4vw,48px)] leading-[1.05] text-[#fff3da]" style={{ textShadow: '0 2px 12px rgba(5,12,35,.9), 0 0 24px rgba(255,214,140,.35)' }}>{content.title}</p>
            </motion.div>

            <canvas ref={canvasRef} className="absolute inset-0 w-full h-full pointer-events-none" aria-hidden />
            <img src="/globe/globe.webp" alt="" draggable={false} className="absolute inset-0 w-full h-full pointer-events-none" />
          </div>
        </div>

        <div className="mt-3 min-h-[60px] flex flex-col items-center">
          {!settled ? (
            <motion.p key="hint" animate={{ opacity: shaken ? 0.5 : [0.55, 1, 0.55] }} transition={{ duration: 2.2, repeat: shaken ? 0 : Infinity }} className="text-[#ffe7b8] text-lg font-['Cormorant_Garamond'] italic tracking-wide">
              {shaken ? 'Watch it settle…' : content.hint === 'Shake it, or your phone' ? 'Tap to shake' : content.hint}
            </motion.p>
          ) : (
            <motion.button type="button" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} onClick={open}
              className="rounded-full bg-[#ffe7b8] text-[#3a2416] px-7 py-3 font-semibold shadow-[0_8px_24px_rgba(0,0,0,.45)] hover:bg-white focus:outline-none focus-visible:ring-4 focus-visible:ring-[#ffe7b8]/50">
              {letter ? 'Read it again' : 'Read your letter'}
            </motion.button>
          )}
          {settled && <button type="button" onClick={() => shake(1)} className="mt-2 text-sm text-[#ffe7b8]/80 underline underline-offset-4 hover:text-white">Shake it again</button>}
        </div>
      </section>

      {letter && (
        <section ref={letterRef} className="relative min-h-[100dvh] px-5 py-16 flex items-center">
          <motion.div initial={{ opacity: 0, y: 36 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9 }}
            className="max-w-md mx-auto w-full rounded-xl bg-[#FFFDF6] px-7 py-9 shadow-2xl border-4 border-double border-[#C9A04A]">
            <h2 className="font-['Great_Vibes'] text-5xl text-[#9B2335]">{content.greeting}</h2>
            <div className="mt-4 space-y-4 font-['Cormorant_Garamond'] text-[21px] leading-[1.5] text-[#3C2E2A]">{paras.map((p, i) => <p key={i}><RichText text={p} /></p>)}</div>
            <p className="font-['Cormorant_Garamond'] italic text-xl mt-5 text-[#6B5650]">{content.closing}</p>
            <p className="font-['Great_Vibes'] text-4xl text-[#9B2335]">{content.signature}</p>
          </motion.div>
        </section>
      )}
      <AudioDock variant="velvet" />
    </div>
  );
}
