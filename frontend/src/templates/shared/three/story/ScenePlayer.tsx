import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Stage, type Rig, type RigFactory } from '../stage';

export interface Cam { pos: [number, number, number]; target: [number, number, number] }
export interface Beat {
  /** show a line and wait long enough to read it */
  say(text: string, minMs?: number): Promise<void>;
  wait(ms: number): Promise<void>;
  /** glide the camera to a new position over `sec` seconds */
  dolly(to: Partial<Cam>, sec?: number): Promise<void>;
}
export interface SceneDef {
  key: string;
  make: RigFactory;
  /** colours of the sky/backdrop behind the 3D scene (top, bottom) */
  sky: [string, string];
  ink?: string;
  /** optional real photo to use as the backdrop: put it in public/scenes/<key>.jpg and pass '/scenes/<key>.jpg' */
  photo?: string;
  /** the scene's script. Runs on its own once the scene is on screen; the next scene starts when it ends. */
  play: (rig: Rig, beat: Beat) => Promise<void>;
}
export interface TitleCard { kicker: string; name: string; from: string; button?: string }

const readMs = (t: string, min = 2200) => Math.max(min, 900 + t.length * 52);
const cancelled = new Error('cancelled');

/** Plays 3D scenes as a short film. A title card unlocks sound, then every scene runs on its own. */
export function ScenePlayer({ scenes, title, onStart, onDone }: { scenes: SceneDef[]; title: TitleCard; onStart?: () => void; onDone: () => void }) {
  const [phase, setPhase] = useState<'title' | 'play'>('title');
  const [i, setI] = useState(0);
  const [line, setLine] = useState('');
  const [veil, setVeil] = useState(true);
  const rig = useRef<Rig | null>(null);
  const token = useRef(0);
  const sc = scenes[i];
  const ink = sc.ink || '#FFF1D9';
  const goNext = useRef<() => void>(() => {});

  const run = useCallback(async (idx: number, r: Rig) => {
    const my = ++token.current; const ok = () => { if (token.current !== my) throw cancelled; };
    const sleep = (ms: number) => new Promise<void>((res) => window.setTimeout(res, ms));
    const cam = r.camera!; const base = { pos: [...cam.pos] as Cam['pos'], target: [...cam.target] as Cam['target'] };
    // every scene begins a little wide and eases in
    cam.pos = [base.pos[0], base.pos[1] + 0.25, base.pos[2] * 1.1];
    const glide = (to: Partial<Cam>, sec: number) => new Promise<void>((res) => {
      const f = { pos: [...cam.pos] as Cam['pos'], target: [...cam.target] as Cam['target'] }; const t0 = performance.now();
      const step = () => {
        if (token.current !== my) { res(); return; }
        const k = Math.min((performance.now() - t0) / (sec * 1000), 1); const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
        for (let a = 0; a < 3; a++) { if (to.pos) cam.pos[a] = f.pos[a] + (to.pos[a] - f.pos[a]) * e; if (to.target) cam.target[a] = f.target[a] + (to.target[a] - f.target[a]) * e; }
        if (k < 1) requestAnimationFrame(step); else res();
      };
      requestAnimationFrame(step);
    });
    void glide({ pos: base.pos }, 3.2);
    const beat: Beat = {
      say: async (t, min) => { ok(); setLine(t); await sleep(readMs(t, min)); ok(); },
      wait: async (ms) => { ok(); await sleep(ms); ok(); },
      dolly: async (to, sec = 2) => { ok(); await glide(to, sec); ok(); },
    };
    try {
      await sleep(700); ok(); setVeil(false); await sleep(500); ok();
      await scenes[idx].play(r, beat); ok();
      await sleep(900); ok();
      setLine(''); setVeil(true); await sleep(750); ok();
      if (idx + 1 >= scenes.length) { onDone(); return; }
      rig.current = null; setI(idx + 1);
    } catch (e) { if (e !== cancelled) throw e; }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scenes]);
  goNext.current = () => { token.current++; setLine(''); setVeil(true); window.setTimeout(() => { if (i + 1 >= scenes.length) onDone(); else { rig.current = null; setI(i + 1); } }, 500); };

  const ready = useCallback((r: Rig) => { rig.current = r; if (phase === 'play') void run(i, r); }, [phase, i, run]);
  useEffect(() => { if (phase === 'play' && rig.current) void run(i, rig.current); /* eslint-disable-next-line */ }, [phase]);
  useEffect(() => () => { token.current++; }, []);

  return (
    <div className="absolute inset-0 overflow-hidden bg-black">
      <Stage key={sc.key} make={sc.make} cinematic sky={sc.sky} photo={sc.photo} className="absolute inset-0" onReady={ready} />
      <div className="absolute inset-x-0 bottom-0 z-20 px-7 pb-10 pt-24 text-center min-h-48 flex items-end justify-center pointer-events-none" style={{ background: 'linear-gradient(0deg,rgba(0,0,0,0.62),transparent)' }}>
        <AnimatePresence mode="wait">
          {line && (
            <motion.p key={line} role="status" className={`${line.length > 70 ? "font-['Cormorant_Garamond'] font-semibold text-[21px] leading-[1.4]" : "font-['Great_Vibes'] text-[34px] leading-snug"} max-w-sm`} style={{ color: ink, textShadow: '0 2px 14px rgba(0,0,0,0.6)' }}
              initial={{ opacity: 0, y: 12, filter: 'blur(6px)' }} animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }} exit={{ opacity: 0, filter: 'blur(4px)' }} transition={{ duration: 0.9 }}>{line}</motion.p>
          )}
        </AnimatePresence>
      </div>
      {phase === 'play' && (
        <>
          <div className="absolute top-4 inset-x-0 flex justify-center gap-1.5 z-20" aria-hidden>
            {scenes.map((_, k) => <span key={k} className="h-1 rounded-full transition-all duration-700" style={{ width: k === i ? 26 : 8, background: ink, opacity: k <= i ? 0.85 : 0.28 }} />)}
          </div>
          <button type="button" onClick={() => goNext.current()} className="absolute top-3 right-4 z-30 rounded-full px-3 py-1 text-xs font-semibold text-white/80 bg-black/30 backdrop-blur">Skip</button>
        </>
      )}
      <motion.div className="absolute inset-0 z-30 bg-black pointer-events-none" initial={false} animate={{ opacity: veil ? 1 : 0 }} transition={{ duration: 0.8, ease: 'easeInOut' }} />
      <AnimatePresence>
        {phase === 'title' && (
          <motion.div key="title" className="absolute inset-0 z-40 grid place-items-center text-center px-8" style={{ background: `radial-gradient(ellipse at 50% 40%, ${sc.sky[1]} 0%, ${sc.sky[0]} 75%)` }} exit={{ opacity: 0 }} transition={{ duration: 1.1 }}>
            <div>
              <motion.p initial={{ opacity: 0, y: 8 }} animate={{ opacity: 0.85, y: 0 }} transition={{ delay: 0.3, duration: 1 }} className="font-['Cormorant_Garamond'] italic text-xl" style={{ color: ink }}>{title.kicker}</motion.p>
              <motion.h1 initial={{ opacity: 0, y: 12, filter: 'blur(8px)' }} animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }} transition={{ delay: 0.7, duration: 1.2 }} className="font-['Great_Vibes'] text-7xl leading-none mt-3" style={{ color: ink, textShadow: '0 4px 30px rgba(0,0,0,0.4)' }}>{title.name}</motion.h1>
              <motion.p initial={{ opacity: 0 }} animate={{ opacity: 0.8 }} transition={{ delay: 1.4, duration: 1 }} className="font-hand text-2xl mt-4" style={{ color: ink }}>from {title.from}</motion.p>
              <motion.button type="button" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 2, duration: 0.8 }}
                onClick={() => { onStart?.(); setPhase('play'); }} className="mt-10 rounded-full px-9 py-3.5 font-semibold text-[#2a1a2a] bg-white/95 shadow-2xl">{title.button || 'Play'}</motion.button>
              <p className="mt-3 text-xs opacity-60" style={{ color: ink }}>Sound on for the full story</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
