import { useEffect, useMemo, useState } from 'react';

export interface PetalSprite { x: number; y: number; w: number; h: number; kind: 'petal' | 'bloom' | 'stem' }

let cache: PetalSprite[] | null = null;
/** The cut-out petals, blooms and stems from one sprite sheet (public/landing/petals.png). */
export function usePetalSprites() {
  const [list, setList] = useState<PetalSprite[]>(cache || []);
  useEffect(() => {
    if (cache) return;
    fetch('/landing/petals.json').then((r) => r.json()).then((d: PetalSprite[]) => { cache = d; setList(d); }).catch(() => {});
  }, []);
  return list;
}

export function Sprite({ s, size, className = '', style }: { s: PetalSprite; size: number; className?: string; style?: React.CSSProperties }) {
  // size = rendered width of the longest side
  const k = size / Math.max(s.w, s.h);
  return (
    <span aria-hidden className={`block ${className}`}
      style={{ width: s.w * k, height: s.h * k, backgroundImage: 'url(/landing/petals.png)', backgroundRepeat: 'no-repeat',
        backgroundSize: `${1400 * k}px auto`, backgroundPosition: `${-s.x * k}px ${-s.y * k}px`, ...style }} />
  );
}

function rng(seed: number) { let t = seed; return () => { t = (t * 1664525 + 1013904223) % 4294967296; return t / 4294967296; }; }

/** Soft petals falling slowly behind the page, pure CSS so it costs almost nothing. */
export function PetalRain({ count = 14, tone = 'all' }: { count?: number; tone?: 'all' | 'petal' }) {
  const sprites = usePetalSprites();
  const items = useMemo(() => {
    if (!sprites.length) return [];
    const pool = sprites.filter((s) => s.kind === 'petal' || (tone === 'all' && s.kind === 'bloom'));
    const r = rng(7);
    return Array.from({ length: count }, (_, i) => ({
      s: pool[Math.floor(r() * pool.length)], left: r() * 100, size: 20 + r() * 26, dur: 16 + r() * 16, delay: -r() * 30, sway: 20 + r() * 50, spin: 180 + r() * 360, i,
    }));
  }, [sprites, count, tone]);
  return (
    <div className="petal-rain pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
      {items.map((p) => (
        <span key={p.i} className="petal-fall absolute top-0 block"
          style={{ left: `${p.left}%`, animationDuration: `${p.dur}s`, animationDelay: `${p.delay}s`, ['--sway' as string]: `${p.sway}px`, ['--spin' as string]: `${p.spin}deg` }}>
          <Sprite s={p.s} size={p.size} style={{ opacity: 0.85, filter: 'drop-shadow(0 6px 8px rgba(0,0,0,.45))' }} />
        </span>
      ))}
    </div>
  );
}
