import { useId, useMemo } from 'react';
import { motion } from 'framer-motion';

/**
 * Realistic wax seals, drawn in SVG: a rough pressed-wax edge, a soft pool shadow, an embossed ring,
 * a carved mark (light and dark edges so it looks pressed in) and a glossy highlight.
 * People pick a colour, a mark and (for the monogram) a letter, and every design can use the choice.
 */

export type SealColor = 'crimson' | 'burgundy' | 'midnight' | 'forest' | 'black' | 'gold' | 'blush' | 'ivory' | 'lavender' | 'teal';
export type SealMark = 'heart' | 'rose' | 'initial' | 'crown' | 'star' | 'dove' | 'key' | 'leaf' | 'infinity' | 'moon' | 'bow' | 'paw';

export interface SealChoice { sealColor?: string; sealMark?: string; sealInitial?: string }

export const SEAL_COLORS: { value: SealColor; label: string; hi: string; base: string; lo: string; ink: string }[] = [
  { value: 'crimson', label: 'Crimson', hi: '#E8566B', base: '#B3263F', lo: '#6E1024', ink: '#FFE3E6' },
  { value: 'burgundy', label: 'Burgundy', hi: '#A84560', base: '#7B1F36', lo: '#40091B', ink: '#F7D9E0' },
  { value: 'midnight', label: 'Midnight blue', hi: '#4F74B8', base: '#1F3A6E', lo: '#0D1C3D', ink: '#DCE8FF' },
  { value: 'forest', label: 'Forest green', hi: '#5BA582', base: '#2F6B4F', lo: '#133B2A', ink: '#DDF3E8' },
  { value: 'black', label: 'Black', hi: '#5A5A63', base: '#2A2A2E', lo: '#0C0C0E', ink: '#E8E8EE' },
  { value: 'gold', label: 'Gold', hi: '#F3D98B', base: '#C99A3B', lo: '#7C5A18', ink: '#FFF4D2' },
  { value: 'blush', label: 'Blush pink', hi: '#F3B2C2', base: '#D9788F', lo: '#9C3E58', ink: '#FFEFF3' },
  { value: 'ivory', label: 'Ivory', hi: '#FBF3DD', base: '#E4D4AE', lo: '#B09A68', ink: '#7A6638' },
  { value: 'lavender', label: 'Lavender', hi: '#B79BE6', base: '#8264C8', lo: '#46308A', ink: '#F0E8FF' },
  { value: 'teal', label: 'Teal', hi: '#58B9BF', base: '#1F7F86', lo: '#0B4549', ink: '#DAF6F7' },
];

export const SEAL_MARKS: { value: SealMark; label: string }[] = [
  { value: 'heart', label: 'Heart' }, { value: 'rose', label: 'Rose' }, { value: 'initial', label: 'Monogram letter' },
  { value: 'crown', label: 'Crown' }, { value: 'star', label: 'Star' }, { value: 'dove', label: 'Dove' },
  { value: 'key', label: 'Key' }, { value: 'leaf', label: 'Leaf' }, { value: 'infinity', label: 'Infinity' },
  { value: 'moon', label: 'Moon' }, { value: 'bow', label: 'Bow' }, { value: 'paw', label: 'Paw print' },
];

export const sealDefaults = (color: SealColor = 'crimson', mark: SealMark = 'heart') => ({ sealColor: color, sealMark: mark, sealInitial: '' });

/** Marks are drawn inside a -20..20 box. */
function MarkShape({ mark, initial }: { mark: string; initial: string }) {
  switch (mark) {
    case 'heart': return <path d="M0 15 C-18 3 -17 -12 -8 -13 C-3 -14 0 -10 0 -7 C0 -10 3 -14 8 -13 C17 -12 18 3 0 15Z" />;
    case 'star': return <path d="M0 -16 L4.6 -5.2 L16 -4.2 L7.4 3.4 L10 14.8 L0 8.8 L-10 14.8 L-7.4 3.4 L-16 -4.2 L-4.6 -5.2Z" />;
    case 'crown': return <path d="M-16 9 L-17 -9 L-8 -2 L0 -14 L8 -2 L17 -9 L16 9Z M-16 12 H16 V15 H-16Z" />;
    case 'moon': return <path d="M6 -16 A16 16 0 1 0 14 8 A12.5 12.5 0 1 1 6 -16Z" />;
    case 'infinity': return <path d="M0 0 C-4 -9 -16 -9 -16 0 C-16 9 -4 9 0 0 C4 -9 16 -9 16 0 C16 9 4 9 0 0Z" fillRule="evenodd" strokeWidth="3.4" fill="none" stroke="currentColor" />;
    case 'leaf': return <g><path d="M-14 14 C-18 -6 -4 -16 14 -15 C15 3 4 15 -14 14Z" /><path d="M-13 13 L8 -9" stroke="rgba(0,0,0,.35)" strokeWidth="1.6" fill="none" /></g>;
    case 'key': return <g><circle cx="-8" cy="-6" r="7" /><circle cx="-8" cy="-6" r="2.8" fill="rgba(0,0,0,.35)" /><path d="M-3 -1 L13 15 M7 9 L11 5 M11 13 L15 9" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" fill="none" /></g>;
    case 'bow': return <g><path d="M0 0 C-8 -13 -19 -9 -17 0 C-19 9 -8 13 0 0Z M0 0 C8 -13 19 -9 17 0 C19 9 8 13 0 0Z" /><circle r="3.6" /><path d="M-2 3 L-8 16 M2 3 L8 16" stroke="currentColor" strokeWidth="3" strokeLinecap="round" fill="none" /></g>;
    case 'paw': return <g><ellipse cx="0" cy="7" rx="8" ry="6.5" /><ellipse cx="-11" cy="-4" rx="3.6" ry="4.8" /><ellipse cx="-4" cy="-11" rx="3.6" ry="4.8" /><ellipse cx="4" cy="-11" rx="3.6" ry="4.8" /><ellipse cx="11" cy="-4" rx="3.6" ry="4.8" /></g>;
    case 'dove': return <g><path d="M-16 4 C-8 -2 -4 -6 -3 -13 C2 -9 5 -7 8 -6 L16 -9 L11 -2 C13 6 4 12 -6 11 L-16 15 L-12 8Z" /><circle cx="6" cy="-6" r="1.2" fill="rgba(0,0,0,.4)" /></g>;
    case 'rose': return (
      <g>
        {[0, 1, 2, 3, 4].map((i) => <ellipse key={i} cx="0" cy="-8" rx="6.5" ry="8.5" transform={`rotate(${i * 72})`} />)}
        <circle r="5" fill="rgba(0,0,0,.28)" /><path d="M-2.5 0 a2.5 2.5 0 1 1 5 0 a4 4 0 1 1 -7 -1" fill="none" stroke="rgba(255,255,255,.5)" strokeWidth="1.1" />
      </g>
    );
    case 'initial':
    default:
      return <text x="0" y="9.5" textAnchor="middle" fontSize="30" fontFamily="'Great Vibes', 'Playfair Display', serif" stroke="none">{(initial || 'D').slice(0, 2).toUpperCase()}</text>;
  }
}

function blobPath(seed: number, r: number, wobble: number) {
  let a = seed;
  const rnd = () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const n = 11;
  const pts = Array.from({ length: n }, (_, i) => {
    const ang = (i / n) * Math.PI * 2;
    const rr = r + (rnd() - 0.5) * wobble * 2;
    return [Math.cos(ang) * rr, Math.sin(ang) * rr] as const;
  });
  // closed smooth curve through the points
  const mid = (p: readonly [number, number], q: readonly [number, number]) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
  let d = '';
  for (let i = 0; i < n; i++) {
    const p = pts[i], q = pts[(i + 1) % n];
    const m0 = mid(pts[(i + n - 1) % n], p), m1 = mid(p, q);
    d += (i === 0 ? `M${m0[0].toFixed(2)} ${m0[1].toFixed(2)} ` : '') + `Q${p[0].toFixed(2)} ${p[1].toFixed(2)} ${m1[0].toFixed(2)} ${m1[1].toFixed(2)} `;
  }
  return d + 'Z';
}

interface SealProps extends SealChoice {
  size?: number | string;
  className?: string;
  /** 0 = whole, 1 = broken into two halves (used when the seal is cracked open) */
  broken?: boolean;
  seed?: number;
}

export function Seal({ sealColor = 'crimson', sealMark = 'heart', sealInitial = '', size = 72, className, broken = false, seed = 5 }: SealProps) {
  const uid = useId().replace(/:/g, '');
  const c = SEAL_COLORS.find((x) => x.value === sealColor) || SEAL_COLORS[0];
  const outer = useMemo(() => blobPath(seed, 38, 3.2), [seed]);
  const pool = useMemo(() => blobPath(seed + 9, 41, 3.6), [seed]);
  const isGold = sealColor === 'gold';
  const body = (
    <g>
      {/* pooled wax shadow and body */}
      <path d={pool} transform="translate(1.5 2.5)" fill="rgba(0,0,0,.28)" filter={`url(#${uid}-blur)`} />
      <path d={pool} fill={c.lo} />
      <path d={outer} fill={`url(#${uid}-g)`} />
      {/* rim catch-light */}
      <path d={outer} fill="none" stroke={c.hi} strokeOpacity=".55" strokeWidth="1.2" transform="translate(-.6 -.8) scale(.97)" />
      {/* embossed ring */}
      <circle r="29" fill="none" stroke={c.lo} strokeOpacity=".55" strokeWidth="1.6" transform="translate(.8 .9)" />
      <circle r="29" fill="none" stroke={c.hi} strokeOpacity=".7" strokeWidth="1.4" transform="translate(-.7 -.8)" />
      <circle r="26" fill={c.base} fillOpacity=".25" />
      {/* the pressed mark: dark edge, light edge, then the mark itself */}
      <g transform="scale(1.02)" fill={c.lo} stroke={c.lo} color={c.lo} opacity=".7"><g transform="translate(1.1 1.3)"><MarkShape mark={sealMark} initial={sealInitial} /></g></g>
      <g fill={c.hi} stroke={c.hi} color={c.hi} opacity=".55"><g transform="translate(-.9 -1)"><MarkShape mark={sealMark} initial={sealInitial} /></g></g>
      <g fill={isGold ? c.lo : c.ink} stroke={isGold ? c.lo : c.ink} color={isGold ? c.lo : c.ink} fillOpacity=".92"><MarkShape mark={sealMark} initial={sealInitial} /></g>
      {/* gloss */}
      <ellipse cx="-14" cy="-19" rx="13" ry="6" fill="#fff" opacity={isGold ? 0.5 : 0.3} transform="rotate(-32 -14 -19)" filter={`url(#${uid}-blur2)`} />
    </g>
  );
  return (
    <svg viewBox="-46 -46 92 92" width={size} height={size} className={className} aria-hidden overflow="visible">
      <defs>
        <radialGradient id={`${uid}-g`} cx="32%" cy="28%" r="85%">
          <stop offset="0" stopColor={c.hi} /><stop offset="0.45" stopColor={c.base} /><stop offset="1" stopColor={c.lo} />
        </radialGradient>
        <filter id={`${uid}-blur`}><feGaussianBlur stdDeviation="2.2" /></filter>
        <filter id={`${uid}-blur2`}><feGaussianBlur stdDeviation="2" /></filter>
        <clipPath id={`${uid}-l`}><path d="M-60 -60 H-1 L3 -22 L-4 -8 L2 8 L-2 22 L1 60 H-60Z" /></clipPath>
        <clipPath id={`${uid}-r`}><path d="M60 -60 H-1 L3 -22 L-4 -8 L2 8 L-2 22 L1 60 H60Z" /></clipPath>
      </defs>
      {!broken ? body : (
        <>
          <motion.g clipPath={`url(#${uid}-l)`} initial={{ x: 0, rotate: 0 }} animate={{ x: -22, y: 14, rotate: -22, opacity: 0 }} transition={{ duration: 1.1, ease: 'easeIn' }}>{body}</motion.g>
          <motion.g clipPath={`url(#${uid}-r)`} initial={{ x: 0, rotate: 0 }} animate={{ x: 22, y: 18, rotate: 26, opacity: 0 }} transition={{ duration: 1.1, ease: 'easeIn' }}>{body}</motion.g>
        </>
      )}
    </svg>
  );
}

/** A seal people tap to break. Pulses gently until tapped, cracks in two when it breaks. */
export function SealButton({ choice, size = 84, broken, onBreak, label = 'Break the seal', className = '' }: { choice: SealChoice; size?: number; broken: boolean; onBreak: () => void; label?: string; className?: string }) {
  return (
    <motion.button type="button" onClick={onBreak} disabled={broken} aria-label={label}
      className={`relative grid place-items-center rounded-full outline-none focus-visible:ring-4 focus-visible:ring-white/70 ${className}`} style={{ width: size, height: size }}
      whileTap={broken ? undefined : { scale: 0.88 }} animate={broken ? undefined : { scale: [1, 1.07, 1] }} transition={broken ? undefined : { duration: 2.2, repeat: Infinity }}>
      {!broken && <span className="absolute inset-0 rounded-full animate-ping bg-white/25" aria-hidden style={{ animationDuration: '2.6s' }} />}
      <Seal {...choice} size={size} broken={broken} className="relative drop-shadow-[0_6px_8px_rgba(0,0,0,0.3)]" />
    </motion.button>
  );
}

export function sealChoiceOf(content: Record<string, unknown>): SealChoice {
  return { sealColor: content.sealColor as string, sealMark: content.sealMark as string, sealInitial: content.sealInitial as string };
}
