import { useCallback, useEffect, useRef } from 'react';
import { GLOBE } from './Scene';

interface Flake { x: number; y: number; vx: number; vy: number; r: number; fall: number; ph: number; a: number; live: boolean }

/**
 * Snow that behaves like the real thing: a shake throws it up and around, it drifts down slowly on a swirl,
 * and whatever lands melts into the hill so the next shake can stir it up again.
 */
export function useSnow(canvasRef: React.RefObject<HTMLCanvasElement | null>, opts: { count: number; onEnergy?: (e: number) => void }) {
  const state = useRef({ energy: 0, flakes: [] as Flake[], shakes: 0, onEnergy: opts.onEnergy });
  state.current.onEnergy = opts.onEnergy;

  const kick = useCallback((strength: number, dx = 0, dy = 0) => {
    const s = state.current;
    s.energy = Math.min(1.6, s.energy + strength);
    s.shakes += strength;
    for (const f of s.flakes) {
      if (!f.live) { // lift settled snow off the hill
        f.live = true; f.a = 0.0;
        const ang = Math.random() * Math.PI * 2, rad = Math.sqrt(Math.random()) * (GLOBE.r - 40);
        f.x = GLOBE.cx + Math.cos(ang) * rad * 0.8; f.y = GLOBE.plate.cy - Math.random() * 200;
        f.vx = 0; f.vy = 0;
      }
      f.vx += (Math.random() - 0.5) * 900 * strength + dx * 520;
      f.vy += (Math.random() - 0.7) * 1000 * strength + dy * 520;
    }
  }, []);
  const push = useCallback((dx: number, dy: number) => { for (const f of state.current.flakes) { f.vx += dx * 120 * (0.5 + f.r / 4); f.vy += dy * 120 * (0.5 + f.r / 4); } }, []);

  useEffect(() => {
    const canvas = canvasRef.current; if (!canvas) return;
    const ctx = canvas.getContext('2d'); if (!ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = GLOBE.w * dpr; canvas.height = GLOBE.h * dpr;
    ctx.scale(dpr, dpr);
    const s = state.current;
    // Start with the snow already resting on the hill so the first shake has something to throw.
    s.flakes = Array.from({ length: opts.count }, () => ({ x: GLOBE.cx, y: GLOBE.plate.cy, vx: 0, vy: 0, r: 1.3 + Math.random() * Math.random() * 3.6, fall: 55 + Math.random() * 60, ph: Math.random() * 6.28, a: 0, live: false }));

    const sprite = document.createElement('canvas'); sprite.width = sprite.height = 32;
    const sc = sprite.getContext('2d')!; const g = sc.createRadialGradient(16, 16, 0, 16, 16, 16);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.45, 'rgba(255,255,255,.85)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    sc.fillStyle = g; sc.fillRect(0, 0, 32, 32);

    let last = performance.now(), t = 0, raf = 0, lastReport = 0;
    const R = GLOBE.r - 10;
    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
      s.energy *= Math.exp(-dt / 2.4);
      ctx.clearRect(0, 0, GLOBE.w, GLOBE.h);
      ctx.save(); ctx.beginPath(); ctx.arc(GLOBE.cx, GLOBE.cy, GLOBE.r - 4, 0, Math.PI * 2); ctx.clip();
      for (const f of s.flakes) {
        if (!f.live) continue;
        // drag pulls the flake toward a slow fall with a gentle sideways swirl; the swirl is stronger while the water is still moving
        const swirl = Math.sin(t * 1.3 + f.ph + f.y * 0.012) * (14 + 90 * s.energy);
        const turb = s.energy * 360;
        f.vx += ((swirl - f.vx) * 1.6 + (Math.sin(t * 7 + f.ph * 3) * turb)) * dt;
        f.vy += ((f.fall - f.vy) * 1.1 + (Math.cos(t * 6 + f.ph * 2) * turb)) * dt;
        f.x += f.vx * dt; f.y += f.vy * dt;
        // the glass wall
        const dx = f.x - GLOBE.cx, dy = f.y - GLOBE.cy, d = Math.hypot(dx, dy);
        if (d > R) { const nx = dx / d, ny = dy / d; f.x = GLOBE.cx + nx * R; f.y = GLOBE.cy + ny * R; const vn = f.vx * nx + f.vy * ny; if (vn > 0) { f.vx -= 1.5 * vn * nx; f.vy -= 1.5 * vn * ny; } }
        // landing on the hill
        const hill = GLOBE.plate.cy - 40 + 12 * Math.sin((f.x - GLOBE.cx) / 60);
        if (f.y > hill && f.vy >= 0 && Math.abs(f.x - GLOBE.cx) < GLOBE.plate.rx + 30) { f.a -= dt * 3; if (f.a <= 0) { f.live = false; continue; } }
        else if (f.y > GLOBE.plate.cy + 40) { f.live = false; continue; }
        else f.a = Math.min(1, f.a + dt * 3);
        const size = f.r * 5;
        ctx.globalAlpha = Math.max(0, f.a) * (0.55 + f.r / 8);
        ctx.drawImage(sprite, f.x - size / 2, f.y - size / 2, size, size);
      }
      ctx.restore(); ctx.globalAlpha = 1;
      if (now - lastReport > 120) { lastReport = now; s.onEnergy?.(s.energy); }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canvasRef, opts.count]);

  return { kick, push, totalShakes: () => state.current.shakes };
}
