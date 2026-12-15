import { useId } from 'react';
import { motion } from 'framer-motion';

/**
 * Hand-drawn style flowers shared by the bouquet designs. All shapes are original SVG:
 * layered petals, a soft paper-edge wobble (filter) and gradients per flower.
 * Every glyph is drawn in a -50..50 box so it can be placed anywhere.
 */

export type FlowerKind = 'rose' | 'peony' | 'daisy' | 'tulip' | 'lily';
export type PaletteKey = 'blush' | 'sunset' | 'lavender' | 'sage';

export const FLOWER_OPTIONS: { value: FlowerKind; label: string }[] = [
  { value: 'rose', label: 'Rose' }, { value: 'peony', label: 'Peony' }, { value: 'daisy', label: 'Daisy' },
  { value: 'tulip', label: 'Tulip' }, { value: 'lily', label: 'Lily' },
];

export const PALETTE_OPTIONS: { value: PaletteKey; label: string }[] = [
  { value: 'blush', label: 'Blush pink and cream' }, { value: 'sunset', label: 'Sunset coral and gold' },
  { value: 'lavender', label: 'Lavender and lilac' }, { value: 'sage', label: 'Sage and white' },
];

interface Tone { a: string; b: string; core: string }
const TONES: Record<PaletteKey, Record<FlowerKind, Tone>> = {
  blush: {
    rose: { a: '#F4A6B7', b: '#E26D8C', core: '#C94A6C' }, peony: { a: '#FFE3E8', b: '#F7B6C4', core: '#E98BA2' },
    daisy: { a: '#FFFFFF', b: '#F3EEE6', core: '#F2B63C' }, tulip: { a: '#FFD2DA', b: '#F08FA6', core: '#D95F7E' },
    lily: { a: '#FFF8F2', b: '#F3D9D2', core: '#E1A15C' },
  },
  sunset: {
    rose: { a: '#FFB48A', b: '#F0745A', core: '#C94F3E' }, peony: { a: '#FFE2B5', b: '#FFB36B', core: '#F08A3C' },
    daisy: { a: '#FFF2C4', b: '#FFD66E', core: '#E2861F' }, tulip: { a: '#FFC1A0', b: '#F2775C', core: '#D4513B' },
    lily: { a: '#FFE9CF', b: '#FFC48A', core: '#D8782E' },
  },
  lavender: {
    rose: { a: '#D6C2F5', b: '#A68AE0', core: '#7B5CC4' }, peony: { a: '#F3E7FF', b: '#D9BDF5', core: '#B68AE0' },
    daisy: { a: '#FFFFFF', b: '#EADCF8', core: '#F5C94C' }, tulip: { a: '#E4D3FA', b: '#B496E8', core: '#8362CC' },
    lily: { a: '#F8F1FF', b: '#E1CCF3', core: '#C98AC0' },
  },
  sage: {
    rose: { a: '#FFFFFF', b: '#E8E4D6', core: '#C9BE9A' }, peony: { a: '#FFFFFF', b: '#F0ECE0', core: '#D4C8A6' },
    daisy: { a: '#FFFFFF', b: '#EEF1E6', core: '#E9B949' }, tulip: { a: '#F4F7EC', b: '#CFDAB8', core: '#8FA56E' },
    lily: { a: '#FFFFFF', b: '#E3EBD3', core: '#B7C48F' },
  },
};

/** Render once near the root of a card: the paper-edge wobble the flowers refer to. */
export function FlowerDefs() {
  return (
    <svg width="0" height="0" aria-hidden style={{ position: 'absolute' }}>
      <defs>
        <filter id="dl-wobble" x="-10%" y="-10%" width="120%" height="120%">
          <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="4" result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="2.6" />
        </filter>
      </defs>
    </svg>
  );
}

const PETAL = 'M0 0 C-17 -7 -21 -27 0 -35 C21 -27 17 -7 0 0Z';

function Rose({ t, id }: { t: Tone; id: string }) {
  return (
    <g>
      <defs>
        <radialGradient id={id} cx="50%" cy="60%" r="65%">
          <stop offset="0" stopColor={t.core} /><stop offset="0.45" stopColor={t.b} /><stop offset="1" stopColor={t.a} />
        </radialGradient>
      </defs>
      {[0, 1, 2, 3, 4].map((i) => <path key={`o${i}`} d={PETAL} transform={`rotate(${i * 72}) translate(0 -2)`} fill={`url(#${id})`} stroke={t.core} strokeOpacity=".35" strokeWidth=".8" />)}
      {[0, 1, 2, 3, 4].map((i) => <path key={`m${i}`} d={PETAL} transform={`rotate(${i * 72 + 36}) scale(.72)`} fill={t.b} fillOpacity=".9" stroke={t.core} strokeOpacity=".4" strokeWidth=".8" />)}
      {[0, 1, 2].map((i) => <path key={`i${i}`} d={PETAL} transform={`rotate(${i * 120 + 12}) scale(.42)`} fill={t.a} stroke={t.core} strokeOpacity=".5" strokeWidth=".8" />)}
      <path d="M0 0 m-3 0 a3 3 0 1 1 6 0 a5 5 0 1 1 -9 -1" fill="none" stroke={t.core} strokeOpacity=".7" strokeWidth="1.2" strokeLinecap="round" />
    </g>
  );
}

function Peony({ t, id }: { t: Tone; id: string }) {
  const ring = (n: number, s: number, off: number, fill: string, op = 1) =>
    Array.from({ length: n }, (_, i) => (
      <path key={`${s}-${i}`} d={PETAL} transform={`rotate(${(360 / n) * i + off}) translate(0 -3) scale(${s})`} fill={fill} fillOpacity={op} stroke={t.core} strokeOpacity=".28" strokeWidth=".7" />
    ));
  return (
    <g>
      <defs>
        <radialGradient id={id} cx="50%" cy="50%" r="60%"><stop offset="0" stopColor={t.b} /><stop offset="1" stopColor={t.a} /></radialGradient>
      </defs>
      {ring(8, 1.05, 0, `url(#${id})`)}
      {ring(8, 0.82, 22, t.a, 0.95)}
      {ring(7, 0.6, 8, t.b, 0.95)}
      {ring(6, 0.38, 30, t.a)}
      <circle r="4" fill={t.core} fillOpacity=".55" />
    </g>
  );
}

function Daisy({ t }: { t: Tone }) {
  return (
    <g>
      {Array.from({ length: 14 }, (_, i) => (
        <ellipse key={i} cx="0" cy="-19" rx="5.2" ry="17" transform={`rotate(${(360 / 14) * i})`} fill={i % 2 ? t.a : t.b} stroke="#C9BBA8" strokeOpacity=".5" strokeWidth=".6" />
      ))}
      <circle r="8.5" fill={t.core} />
      {[[-3, -2], [2, -3], [3, 2], [-2, 3], [0, 0]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="1.1" fill="#fff" fillOpacity=".5" />)}
    </g>
  );
}

function Tulip({ t, id }: { t: Tone; id: string }) {
  return (
    <g transform="translate(0 4)">
      <defs>
        <linearGradient id={id} x1="0" y1="1" x2="0" y2="0"><stop offset="0" stopColor={t.core} /><stop offset="0.6" stopColor={t.b} /><stop offset="1" stopColor={t.a} /></linearGradient>
      </defs>
      <path d="M-17 -6 C-19 -26 -9 -36 -3 -40 C-4 -26 -2 -14 0 6 C-10 6 -17 2 -17 -6Z" fill={`url(#${id})`} stroke={t.core} strokeOpacity=".4" strokeWidth=".8" />
      <path d="M17 -6 C19 -26 9 -36 3 -40 C4 -26 2 -14 0 6 C10 6 17 2 17 -6Z" fill={`url(#${id})`} stroke={t.core} strokeOpacity=".4" strokeWidth=".8" />
      <path d="M-11 -4 C-6 -30 6 -30 11 -4 C8 8 -8 8 -11 -4Z" fill={t.b} stroke={t.core} strokeOpacity=".4" strokeWidth=".8" />
    </g>
  );
}

function Lily({ t }: { t: Tone }) {
  const petal = 'M0 0 C-9 -10 -8 -28 0 -42 C8 -28 9 -10 0 0Z';
  return (
    <g>
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <g key={i} transform={`rotate(${i * 60 + (i % 2 ? 0 : 0)})`}>
          <path d={petal} fill={i % 2 ? t.a : t.b} stroke={t.core} strokeOpacity=".35" strokeWidth=".8" transform={i % 2 ? 'scale(.9)' : ''} />
          <path d="M0 -4 L0 -30" stroke={t.core} strokeOpacity=".35" strokeWidth=".9" />
        </g>
      ))}
      {[0, 1, 2, 3, 4].map((i) => (
        <g key={i} transform={`rotate(${i * 72 + 20})`}>
          <path d="M0 0 L0 -17" stroke="#9A6B3F" strokeWidth="1" />
          <ellipse cx="0" cy="-19" rx="1.8" ry="3.2" fill={t.core} />
        </g>
      ))}
    </g>
  );
}

export function FlowerShapes({ kind, palette = 'blush' }: { kind: FlowerKind; palette?: PaletteKey }) {
  const id = useId().replace(/:/g, '');
  const t = (TONES[palette] || TONES.blush)[kind] || TONES.blush.rose;
  return (
    <g>
      {kind === 'rose' && <Rose t={t} id={id} />}
      {kind === 'peony' && <Peony t={t} id={id} />}
      {kind === 'daisy' && <Daisy t={t} />}
      {kind === 'tulip' && <Tulip t={t} id={id} />}
      {kind === 'lily' && <Lily t={t} />}
    </g>
  );
}

export function FlowerGlyph({ kind, palette = 'blush', className, style }: { kind: FlowerKind; palette?: PaletteKey; className?: string; style?: React.CSSProperties }) {
  return (
    <svg viewBox="-50 -50 100 100" className={className} style={style} aria-hidden overflow="visible">
      <FlowerShapes kind={kind} palette={palette} />
    </svg>
  );
}

export function Leaf({ className, style, tone = '#7FA37C' }: { className?: string; style?: React.CSSProperties; tone?: string }) {
  return (
    <svg viewBox="-20 -50 40 60" className={className} style={style} aria-hidden>
      <g>
        <path d="M0 8 C-24 -10 -16 -38 0 -48 C16 -38 24 -10 0 8Z" fill={tone} stroke="#4E7350" strokeOpacity=".4" strokeWidth=".8" />
        <path d="M0 6 L0 -42" stroke="#4E7350" strokeOpacity=".5" strokeWidth=".9" />
      </g>
    </svg>
  );
}

/* ----------------------------------------------------------- bouquet */

interface Bloom { kind: FlowerKind; x: number; y: number; s: number; r: number }
const BLOOMS: Bloom[] = [
  { kind: 'peony', x: 150, y: 120, s: 1.35, r: -6 },
  { kind: 'rose', x: 92, y: 158, s: 1.05, r: 10 },
  { kind: 'rose', x: 208, y: 150, s: 1.1, r: -14 },
  { kind: 'lily', x: 150, y: 205, s: 0.95, r: 4 },
  { kind: 'daisy', x: 52, y: 216, s: 0.72, r: 20 },
  { kind: 'tulip', x: 250, y: 214, s: 0.8, r: 12 },
  { kind: 'daisy', x: 118, y: 78, s: 0.62, r: -20 },
  { kind: 'daisy', x: 196, y: 76, s: 0.6, r: 16 },
];

/** A wrapped bouquet that can bloom in. 300 x 400 viewBox, flowers on top, kraft paper below. */
export function Bouquet({ palette = 'blush', bloom = true, delay = 0, className, label }: { palette?: PaletteKey; bloom?: boolean; delay?: number; className?: string; label?: string }) {
  const stem = '#6E9468';
  return (
    <svg viewBox="0 0 300 400" overflow="visible" className={className} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      <g>
        {BLOOMS.map((b, i) => (
          <path key={i} d={`M150 330 Q${(150 + b.x) / 2} ${(330 + b.y) / 2 + 20} ${b.x} ${b.y}`} stroke={stem} strokeWidth="4" fill="none" strokeLinecap="round" />
        ))}
      </g>
      {[[66, 196, -58], [236, 192, 56], [104, 244, -30], [200, 246, 32], [150, 58, 0]].map(([x, y, r], i) => (
        <g key={i} transform={`translate(${x} ${y}) rotate(${r}) scale(1.05)`}>
          <path d="M0 8 C-24 -10 -16 -38 0 -48 C16 -38 24 -10 0 8Z" fill={i % 2 ? '#8FB08A' : '#7FA37C'} stroke="#4E7350" strokeOpacity=".35" strokeWidth=".8" />
          <path d="M0 6 L0 -42" stroke="#4E7350" strokeOpacity=".45" strokeWidth=".9" />
        </g>
      ))}
      {BLOOMS.map((b, i) => (
        <motion.g
          key={i}
          style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
          initial={bloom ? { scale: 0, rotate: b.r - 40, opacity: 0 } : false}
          animate={{ scale: 1, rotate: b.r, opacity: 1 }}
          transition={{ delay: delay + i * 0.16, type: 'spring', stiffness: 120, damping: 12 }}
        >
          <g transform={`translate(${b.x} ${b.y}) scale(${b.s})`}>
            <FlowerShapes kind={b.kind} palette={palette} />
          </g>
        </motion.g>
      ))}
      {/* kraft wrap + ribbon */}
      <path d="M62 300 L150 262 L238 300 L196 396 L104 396Z" fill="#D9B88A" stroke="#B8926A" strokeWidth="1.2" />
      <path d="M62 300 L150 330 L238 300 L150 262Z" fill="#E8CFA6" stroke="#B8926A" strokeWidth="1" />
      <path d="M150 330 L104 396 M150 330 L196 396" stroke="#B8926A" strokeOpacity=".5" strokeWidth="1" />
      <g transform="translate(150 332)">
        <path d="M0 0 C-30 -18 -40 6 -12 10Z M0 0 C30 -18 40 6 12 10Z" fill="#E8798E" stroke="#C9566E" strokeWidth="1" />
        <circle r="6" fill="#D9566F" />
        <path d="M-4 8 L-16 34 M4 8 L16 34" stroke="#D9566F" strokeWidth="5" strokeLinecap="round" />
      </g>
    </svg>
  );
}
