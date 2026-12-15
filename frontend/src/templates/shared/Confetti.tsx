import { useMemo } from 'react';
import { motion } from 'framer-motion';

/** A one-off burst of paper confetti from a point (percent of the parent). */
export function Confetti({ colors, count = 60, x = 50, y = 60 }: { colors: string[]; count?: number; x?: number; y?: number }) {
  const bits = useMemo(() => Array.from({ length: count }, (_, i) => ({
    c: colors[i % colors.length], dx: ((i * 37) % 100) - 50, up: 160 + ((i * 53) % 240), r: (i * 47) % 360, w: 6 + (i % 4) * 2, d: (i % 10) * 0.02,
  })), [colors, count]);
  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden" aria-hidden>
      {bits.map((b, i) => (
        <motion.span key={i} className="absolute rounded-[2px]" style={{ left: `${x}%`, top: `${y}%`, width: b.w, height: b.w * 0.55, background: b.c }}
          initial={{ x: 0, y: 0, opacity: 1, rotate: 0 }} animate={{ x: b.dx * 5, y: [0, -b.up, 420], opacity: [1, 1, 0], rotate: b.r * 3 }}
          transition={{ duration: 2.6, delay: b.d, ease: 'easeOut', y: { times: [0, 0.45, 1], duration: 2.6, delay: b.d } }} />
      ))}
    </div>
  );
}
