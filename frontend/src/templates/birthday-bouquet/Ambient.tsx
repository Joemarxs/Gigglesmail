import { useEffect, useRef } from 'react';

interface Props { petals: string[]; burst: number; calm?: boolean; flakes?: boolean }
type P = { x: number; y: number; vx: number; vy: number; r: number; vr: number; s: number; c: string; ph: number; kind: 0 | 1 | 2 };

/** Drifting petals, soft light specks, and a confetti burst whenever `burst` changes. One canvas, one loop. */
export function Ambient({ petals, burst, calm, flakes }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const parts = useRef<P[]>([]);
  const last = useRef(burst);
  const size = useRef({ w: 0, h: 0 });
  const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  useEffect(() => {
    const cv = ref.current; if (!cv) return;
    const ctx = cv.getContext('2d'); if (!ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const fit = () => { const w = cv.clientWidth, h = cv.clientHeight; size.current = { w, h }; cv.width = w * dpr; cv.height = h * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); };
    fit(); const ro = new ResizeObserver(fit); ro.observe(cv);
    const rnd = (a: number, b: number) => a + Math.random() * (b - a);
    const spawnPetal = (top: boolean): P => ({ x: rnd(0, size.current.w), y: top ? rnd(-80, -10) : rnd(-20, size.current.h), vx: rnd(-12, 14), vy: rnd(22, 48), r: rnd(0, 6.28), vr: rnd(-1.4, 1.4), s: rnd(7, 15), c: petals[Math.floor(Math.random() * petals.length)], ph: rnd(0, 6.28), kind: 0 });
    const spawnSpeck = (): P => ({ x: rnd(0, size.current.w), y: rnd(0, size.current.h), vx: rnd(-4, 4), vy: rnd(-14, -4), r: 0, vr: 0, s: rnd(1.2, 3.4), c: '#FFF6DC', ph: rnd(0, 6.28), kind: 1 });
    const nPetals = reduced ? 0 : flakes ? 70 : calm ? 10 : 22;
    parts.current = [...Array.from({ length: nPetals }, () => spawnPetal(false)), ...Array.from({ length: reduced ? 6 : 26 }, spawnSpeck)];
    let raf = 0; let t0 = performance.now();
    const draw = (now: number) => {
      const dt = Math.min(0.05, (now - t0) / 1000); t0 = now;
      const { w, h } = size.current; ctx.clearRect(0, 0, w, h);
      if (burst !== last.current) {
        last.current = burst;
        const cols = [...petals, '#F6D98B', '#FFFFFF', '#E9B95A'];
        for (let i = 0; i < 130; i++) { const a = rnd(-2.5, -0.64); const sp = rnd(260, 620); parts.current.push({ x: w / 2, y: h * 0.78, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: rnd(0, 6.28), vr: rnd(-9, 9), s: rnd(5, 10), c: cols[i % cols.length], ph: 0, kind: 2 }); }
      }
      const keep: P[] = [];
      for (const p of parts.current) {
        if (p.kind === 0) { p.ph += dt * 1.3; p.x += (p.vx + Math.sin(p.ph) * 22) * dt; p.y += p.vy * dt; p.r += p.vr * dt; if (p.y > h + 30) Object.assign(p, spawnPetal(true)); }
        else if (p.kind === 1) { p.ph += dt * 1.6; p.x += p.vx * dt; p.y += p.vy * dt; if (p.y < -10) { p.y = h + 10; p.x = rnd(0, w); } }
        else { p.vy += 900 * dt; p.vx *= 0.992; p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.vr * dt; if (p.y > h + 40) continue; }
        keep.push(p);
        ctx.save(); ctx.translate(p.x, p.y);
        if (p.kind === 1) { ctx.globalAlpha = 0.25 + 0.55 * Math.abs(Math.sin(p.ph)); ctx.fillStyle = p.c; ctx.shadowColor = '#FFE9B0'; ctx.shadowBlur = 8; ctx.beginPath(); ctx.arc(0, 0, p.s, 0, 6.28); ctx.fill(); }
        else if (p.kind === 2) { ctx.rotate(p.r); ctx.globalAlpha = 0.95; ctx.fillStyle = p.c; ctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); }
        else if (flakes) { ctx.globalAlpha = 0.55 + 0.4 * Math.abs(Math.sin(p.ph * 0.7)); ctx.fillStyle = '#FFFFFF'; ctx.shadowColor = '#DCE9FF'; ctx.shadowBlur = 5; ctx.beginPath(); ctx.arc(0, 0, p.s * 0.28, 0, 6.28); ctx.fill(); }
        else { ctx.rotate(p.r); ctx.scale(1, 0.55 + 0.45 * Math.abs(Math.sin(p.ph * 1.7))); ctx.globalAlpha = 0.85; ctx.fillStyle = p.c; ctx.beginPath(); ctx.moveTo(0, -p.s); ctx.bezierCurveTo(p.s * 0.9, -p.s * 0.4, p.s * 0.7, p.s * 0.8, 0, p.s); ctx.bezierCurveTo(-p.s * 0.7, p.s * 0.8, -p.s * 0.9, -p.s * 0.4, 0, -p.s); ctx.fill(); }
        ctx.restore();
      }
      parts.current = keep;
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); };
  }, [petals.join(','), calm, reduced, flakes]);

  return <canvas ref={ref} className="absolute inset-0 w-full h-full pointer-events-none z-[5]" aria-hidden />;
}
