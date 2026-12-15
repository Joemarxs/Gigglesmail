import type { ReactElement } from 'react';

/**
 * What lives inside the globe. Everything is drawn in the photo's own 900 x 984 space so it lines up with the glass:
 * the globe is a circle at (444, 426) with radius 392, and the base plate is the ellipse at (444, 732) 220 x 24.
 */
export const GLOBE = { w: 900, h: 984, cx: 444, cy: 426, r: 392, plate: { cx: 444, cy: 732, rx: 220, ry: 24 } };

const Pine = ({ x, y, s = 1 }: { x: number; y: number; s?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <rect x="-5" y="-6" width="10" height="16" fill="#3b2a1e" />
    <path d="M0 -118 L26 -70 L12 -70 L38 -28 L18 -28 L46 8 L-46 8 L-18 -28 L-38 -28 L-12 -70 L-26 -70 Z" fill="#1d4a3a" />
    <path d="M0 -118 L26 -70 L12 -70 L38 -28 L18 -28 L46 8 L22 8 L0 -60 Z" fill="#2a6049" opacity=".55" />
    <path d="M-26 -68 Q0 -60 26 -68 L12 -70 L-12 -70 Z M-38 -26 Q0 -16 38 -26 L18 -28 L-18 -28 Z M-46 8 Q0 18 46 8 L0 -2 Z" fill="#f4f8ff" opacity=".92" />
  </g>
);

function Cabin() {
  return (
    <g transform="translate(444 706)">
      <ellipse cx="0" cy="6" rx="150" ry="14" fill="#cfe0f5" opacity=".35" />
      <rect x="-92" y="-98" width="184" height="104" fill="#6e4426" />
      {[...Array(7)].map((_, i) => <rect key={i} x="-92" y={-98 + i * 15} width="184" height="2.4" fill="#4a2c16" opacity=".7" />)}
      <rect x="-50" y="-138" width="22" height="46" fill="#5c3a22" />
      <rect x="-54" y="-142" width="30" height="9" fill="#f4f8ff" />
      <path d="M-116 -92 L0 -168 L116 -92 Z" fill="#4a2c16" />
      <path d="M-116 -92 L0 -168 L116 -92 L104 -92 L0 -154 L-104 -92 Z" fill="#f4f8ff" />
      <path d="M-104 -92 Q-60 -80 0 -88 Q60 -80 104 -92 L90 -98 L-90 -98 Z" fill="#f4f8ff" opacity=".95" />
      <g className="sg-flicker">
        <rect x="-70" y="-62" width="42" height="40" rx="2" fill="#ffc760" />
        <rect x="26" y="-62" width="42" height="40" rx="2" fill="#ffc760" />
        <path d="M-49 -62 V-22 M-70 -42 H-28 M47 -62 V-22 M26 -42 H68" stroke="#6e4426" strokeWidth="3" />
      </g>
      <rect x="-14" y="-62" width="28" height="68" rx="14" fill="#3a2314" />
      <circle cx="8" cy="-26" r="2.4" fill="#e7b54f" />
      <ellipse cx="0" cy="-36" rx="170" ry="120" fill="url(#sgGlow)" />
      <g className="sg-smoke" fill="#e8eefb">
        <circle cx="-43" cy="-156" r="7" opacity=".5" /><circle cx="-36" cy="-176" r="10" opacity=".38" /><circle cx="-28" cy="-202" r="13" opacity=".26" />
      </g>
    </g>
  );
}

function Tree() {
  const lights: [number, number, string][] = [[-40, -62, '#ff5a5a'], [26, -80, '#ffd86a'], [-18, -112, '#7cc8ff'], [38, -42, '#ffd86a'], [-4, -150, '#ff5a5a'], [-52, -30, '#ffd86a'], [14, -128, '#7cffb0'], [4, -66, '#7cc8ff']];
  return (
    <g transform="translate(444 706)">
      <ellipse cx="0" cy="6" rx="110" ry="12" fill="#cfe0f5" opacity=".35" />
      <rect x="-10" y="-20" width="20" height="28" fill="#4a2c16" />
      <path d="M0 -230 L34 -170 L16 -170 L50 -112 L24 -112 L66 -50 L-66 -50 L-24 -112 L-50 -112 L-16 -170 L-34 -170 Z" fill="#1f5a3e" />
      <path d="M0 -230 L34 -170 L16 -170 L50 -112 L24 -112 L66 -50 L30 -50 Z" fill="#2c7a54" opacity=".55" />
      <path d="M-76 -22 L0 -92 L76 -22 Z" fill="#1f5a3e" />
      <path d="M-76 -22 Q0 0 76 -22 L0 -92 Z" fill="#2c7a54" opacity=".5" />
      <path d="M0 -240 l6 14 l15 2 l-11 10 l3 15 l-13 -8 l-13 8 l3 -15 l-11 -10 l15 -2 Z" fill="#ffd86a" className="sg-twinkle" />
      <path d="M-44 -84 Q0 -66 44 -84 M-60 -48 Q0 -26 60 -48" stroke="#ffd86a" strokeWidth="2.4" fill="none" opacity=".8" />
      {lights.map(([x, y, c], i) => <circle key={i} cx={x} cy={y} r="5" fill={c} className="sg-twinkle" style={{ animationDelay: `${i * 0.37}s` }} />)}
      <rect x="-48" y="-8" width="34" height="26" fill="#b6283a" /><rect x="-34" y="-8" width="6" height="26" fill="#ffd86a" />
      <rect x="18" y="0" width="30" height="18" fill="#2f6fb5" /><rect x="30" y="0" width="6" height="18" fill="#ffd86a" />
      <ellipse cx="0" cy="-100" rx="150" ry="130" fill="url(#sgGlow)" opacity=".6" />
    </g>
  );
}

function Snowman() {
  return (
    <g transform="translate(444 706)">
      <ellipse cx="0" cy="6" rx="100" ry="11" fill="#cfe0f5" opacity=".35" />
      <circle cx="0" cy="-34" r="50" fill="#f6f9ff" /><circle cx="0" cy="-108" r="38" fill="#f6f9ff" /><circle cx="0" cy="-168" r="28" fill="#f6f9ff" />
      <circle cx="-16" cy="-44" r="30" fill="#dbe6f8" opacity=".35" />
      <circle cx="-9" cy="-175" r="3.4" fill="#1b1b24" /><circle cx="9" cy="-175" r="3.4" fill="#1b1b24" />
      <path d="M0 -168 L26 -164 L0 -161 Z" fill="#f08a2b" />
      {[-96, -80, -64].map((y) => <circle key={y} cx="0" cy={y - 22} r="3.4" fill="#1b1b24" />)}
      <rect x="-22" y="-208" width="44" height="30" fill="#1b1b24" /><rect x="-34" y="-182" width="68" height="8" rx="3" fill="#1b1b24" /><rect x="-22" y="-188" width="44" height="6" fill="#b6283a" />
      <path d="M-32 -140 Q0 -126 32 -140 L30 -128 Q0 -114 -30 -128 Z" fill="#b6283a" /><path d="M16 -132 l10 34 l-14 2 Z" fill="#b6283a" />
      <path d="M-38 -112 L-92 -146 M-92 -146 l-12 -10 M-92 -146 l-6 14 M38 -112 L90 -88" stroke="#5c3a22" strokeWidth="4" strokeLinecap="round" />
      <ellipse cx="0" cy="-60" rx="140" ry="130" fill="url(#sgGlow)" opacity=".35" />
    </g>
  );
}

const SCENES: Record<string, () => ReactElement> = { cabin: Cabin, tree: Tree, snowman: Snowman };

/** The night sky, the snowy hill and the chosen scene, all clipped to the glass. */
export function GlobeScene({ scene }: { scene: string }) {
  const Inner = SCENES[scene] || Cabin;
  const { cx, cy, r, plate } = GLOBE;
  return (
    <svg viewBox={`0 0 ${GLOBE.w} ${GLOBE.h}`} className="absolute inset-0 w-full h-full" aria-hidden>
      <defs>
        <clipPath id="sgClip"><circle cx={cx} cy={cy} r={r - 3} /></clipPath>
        <linearGradient id="sgSky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0b1a3f" /><stop offset=".55" stopColor="#1d3a72" /><stop offset="1" stopColor="#3a63a3" />
        </linearGradient>
        <radialGradient id="sgGlow"><stop offset="0" stopColor="#ffcf7a" stopOpacity=".55" /><stop offset="1" stopColor="#ffcf7a" stopOpacity="0" /></radialGradient>
        <radialGradient id="sgMoon"><stop offset="0" stopColor="#fff6dc" stopOpacity=".95" /><stop offset=".25" stopColor="#fff6dc" stopOpacity=".5" /><stop offset="1" stopColor="#fff6dc" stopOpacity="0" /></radialGradient>
        <linearGradient id="sgHill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#f7faff" /><stop offset="1" stopColor="#bcd0ee" /></linearGradient>
        <radialGradient id="sgLiquid" cx=".42" cy=".32" r=".8"><stop offset="0" stopColor="#9fc4ff" stopOpacity=".16" /><stop offset="1" stopColor="#0a1530" stopOpacity=".32" /></radialGradient>
      </defs>
      <g clipPath="url(#sgClip)">
        <rect x="0" y="0" width={GLOBE.w} height={GLOBE.h} fill="url(#sgSky)" />
        <circle cx="640" cy="230" r="90" fill="url(#sgMoon)" />
        {[[250, 190], [340, 120], [520, 140], [610, 330], [190, 330], [420, 250], [700, 420], [140, 470]].map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r={i % 3 ? 1.6 : 2.4} fill="#fff" className="sg-twinkle" style={{ animationDelay: `${i * 0.6}s` }} />
        ))}
        <path d={`M${cx - 330} 760 Q${cx - 190} 668 ${cx - 40} 690 Q${cx + 120} 700 ${cx + 330} 668 L${cx + 330} 800 L${cx - 330} 800 Z`} fill="url(#sgHill)" />
        <Pine x={cx - 214} y={704} s={1.05} /><Pine x={cx - 160} y={716} s={0.7} /><Pine x={cx + 196} y={700} s={1.1} /><Pine x={cx + 246} y={716} s={0.66} />
        <ellipse cx={plate.cx} cy={plate.cy - 2} rx={plate.rx + 8} ry={plate.ry + 6} fill="url(#sgHill)" />
        <g transform={`translate(${cx} 706) scale(1.28) translate(${-cx} -706)`}><Inner /></g>
        <circle cx={cx} cy={cy} r={r} fill="url(#sgLiquid)" />
      </g>
    </svg>
  );
}
