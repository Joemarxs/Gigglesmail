import { useRef, useState } from 'react';

const GAP = 112; // px between station names on the scale

/** A little bakelite radio. Slide the glass scale (drag, tap a name, arrow keys) and the name under the red needle is the occasion. */
export function CategoryDial({ options, value, onChange }: { options: { key: string; label: string }[]; value: string; onChange: (key: string) => void }) {
  const n = options.length;
  const clampIdx = (i: number) => Math.max(0, Math.min(n - 1, i));
  const idxOf = (k: string) => Math.max(0, options.findIndex((o) => o.key === k));
  const [off, setOff] = useState(() => -idxOf(value) * GAP);
  const [dragging, setDragging] = useState(false);
  const drag = useRef<{ x: number; start: number; moved: number; k: number | null } | null>(null);

  const cur = clampIdx(Math.round(-off / GAP));
  const apply = (o: number, snap = false) => {
    const lo = -(n - 1) * GAP;
    const v = Math.max(lo, Math.min(0, snap ? Math.round(o / GAP) * GAP : o));
    setOff(v);
    const opt = options[clampIdx(Math.round(-v / GAP))];
    if (opt && opt.key !== value) onChange(opt.key);
  };

  const down = (e: React.PointerEvent) => {
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    const el = (e.target as Element).closest('[data-k]');
    drag.current = { x: e.clientX, start: off, moved: 0, k: el ? Number(el.getAttribute('data-k')) : null };
    setDragging(true);
  };
  const move = (e: React.PointerEvent) => {
    const d = drag.current; if (!d) return;
    const dx = e.clientX - d.x; d.moved = Math.max(d.moved, Math.abs(dx));
    if (d.moved > 4) apply(d.start + dx);
  };
  const up = () => {
    const d = drag.current; drag.current = null; setDragging(false);
    if (!d) return;
    if (d.moved <= 4 && d.k !== null) apply(-d.k * GAP, true); else apply(off, true);
  };
  const key = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') { e.preventDefault(); apply(-clampIdx(cur + 1) * GAP, true); }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') { e.preventDefault(); apply(-clampIdx(cur - 1) * GAP, true); }
  };

  const ease = dragging ? 'none' : 'transform .45s cubic-bezier(.25,1.25,.4,1)';
  const knob = (flip: number) => (
    <div aria-hidden className="relative w-[58px] h-[58px] rounded-full shrink-0" style={{ background: 'radial-gradient(circle at 35% 30%, #fffaf0, #e7dcc4 70%, #cbbd9f)', boxShadow: '0 6px 10px rgba(0,0,0,.4), inset 0 0 0 3px #efe5cf' }}>
      <div className="absolute inset-[9px] rounded-full" style={{ transform: `rotate(${off * 0.9 * flip}deg)`, transition: ease, background: 'radial-gradient(circle at 35% 30%, #f6dc9c, #b98a34 65%, #7a5718)', boxShadow: 'inset 0 0 0 2px #8a6320' }}>
        <span className="absolute left-1/2 top-[3px] -translate-x-1/2 w-[3px] h-[9px] rounded-full bg-[#2b2118]" />
      </div>
    </div>
  );

  return (
    <div className="relative mx-auto w-[min(440px,92vw)] rounded-[28px] px-5 pt-5 pb-4 select-none" role="group" aria-label="Occasion"
      style={{ background: 'linear-gradient(180deg, #f7efdc, #e6d9bb)', boxShadow: '0 20px 40px rgba(0,0,0,.65), inset 0 0 0 2px #fbf5e6, inset 0 -6px 10px rgba(120,90,40,.25)' }}>
      {/* brass frame + glass scale */}
      <div className="rounded-xl p-[5px]" style={{ background: 'linear-gradient(135deg, #f3d68f, #a87a2a 50%, #e8c06c)', boxShadow: '0 3px 6px rgba(0,0,0,.35)' }}>
        <div role="slider" tabIndex={0} aria-label="Occasion" aria-valuemin={0} aria-valuemax={n - 1} aria-valuenow={cur} aria-valuetext={options[cur]?.label}
          onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onKeyDown={key}
          className="relative h-[96px] rounded-[7px] overflow-hidden cursor-grab active:cursor-grabbing touch-none outline-none focus-visible:ring-2 focus-visible:ring-[#d0182f]"
          style={{ background: 'radial-gradient(ellipse at 50% 40%, #ffeab8, #f0c77a 60%, #c98f3c)' }}>
          {/* the strip that slides */}
          <div className="absolute inset-y-0 left-1/2 w-0" style={{ transform: `translateX(${off}px)`, transition: ease }}>
            <div aria-hidden className="absolute top-0 h-full" style={{ left: -GAP * 2, width: (n - 1) * GAP + GAP * 4, backgroundImage: `repeating-linear-gradient(90deg, rgba(74,47,18,.55) 0 1.5px, transparent 1.5px ${GAP / 8}px)`, backgroundPosition: `${GAP * 2 - 0.75}px 0`, maskImage: 'linear-gradient(transparent 0, #000 0, #000 100%)' }} />
            {/* only keep short ticks along the top and bottom */}
            <div aria-hidden className="absolute inset-x-0 top-[22px] h-[52px]" style={{ left: -GAP * 2, width: (n - 1) * GAP + GAP * 4, background: 'radial-gradient(ellipse at 50% 40%, #ffeab8, #f0c77a 60%, #c98f3c)' }} />
            {options.map((o, i) => (
              <button key={o.key} type="button" data-k={i} tabIndex={-1} aria-hidden
                className={`absolute top-1/2 -translate-x-1/2 -translate-y-1/2 font-hand font-bold leading-none whitespace-nowrap transition-[font-size,color] duration-300 ${i === cur ? 'text-[34px] text-[#2b1608]' : 'text-[24px] text-[#6a4720]'}`}
                style={{ left: i * GAP }}>{o.label}</button>
            ))}
          </div>
          {/* soft edges, glass shine, needle */}
          <div aria-hidden className="absolute inset-0 pointer-events-none" style={{ background: 'linear-gradient(90deg, rgba(150,100,35,.55), transparent 22%, transparent 78%, rgba(150,100,35,.55))' }} />
          <div aria-hidden className="absolute inset-x-0 top-0 h-1/2 pointer-events-none" style={{ background: 'linear-gradient(180deg, rgba(255,255,255,.4), transparent)' }} />
          <span aria-hidden className="absolute left-1/2 inset-y-0 -translate-x-1/2 w-[3px] pointer-events-none" style={{ background: "linear-gradient(180deg, #d0182f 0 26%, rgba(208,24,47,.25) 26% 74%, #d0182f 74% 100%)" }} />
        </div>
      </div>
      {/* the two knobs */}
      <div className="mt-4 flex items-center justify-between px-3">
        {knob(1)}
        <span aria-hidden className="h-[10px] w-24 rounded-full" style={{ background: 'linear-gradient(180deg, #f3d68f, #a87a2a)', boxShadow: '0 2px 3px rgba(0,0,0,.35)' }} />
        {knob(-1)}
      </div>
    </div>
  );
}
