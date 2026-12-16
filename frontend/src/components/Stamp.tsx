import { shownPrice } from '../lib/api';
import type { CardTemplateInfo } from '../lib/types';
import { PACK_INK } from '../templates/packs';
import { Bouquet, FlowerDefs, type PaletteKey } from '../templates/shared/flowers';

/** Per-template look for the stamp tile: font + ink colours borrowed from the card itself. */
const LOOKS: Record<string, { font: string; ink: string; flap: string; envelope: string; seal: string; mark: string }> = {
  'golden-hour': { font: "font-['Playfair_Display'] italic", ink: '#722F37', flap: '#E8D5C4', envelope: '#F9EFE5', seal: '#C9A96E', mark: '♥' },
  'velvet-rose': { font: 'font-calligraphy', ink: '#E8D48B', flap: '#E8D8B8', envelope: '#F5EAD6', seal: '#A02040', mark: '♥' },
};
const BOUQUETS: Record<string, { font: string; ink: string; palette: PaletteKey }> = {
  'secret-garden': { font: "font-['Great_Vibes']", ink: '#8F3050', palette: 'blush' },
  'wildflower-notes': { font: "font-['Great_Vibes']", ink: '#8A3E22', palette: 'sunset' },
  'scratch-keep': { font: "font-['Great_Vibes']", ink: '#8F3050', palette: 'lavender' },
};
/** Non-envelope designs: a rendered still of the 3D object (see public/designs). */
const OBJECT_INK: Record<string, string> = {
  'front-door': '#3C5F4B',
  'treasure-chest': '#F3D58A',
  'gift-box': '#A63A5A',
  'music-box': '#FFE9C8',
  'wedding-arch': '#6A3B4E',
  'ring-box': '#F6E7C8',
  'snow-globe': '#FFF3DA',
  'shake-globe': '#FFF3DA',
  'christmas-tree': '#FFE9B8',
  'christmas-film': '#FFE9B8',
  'santa-delivery': '#FFE9B8',
  'birthday-bouquet': '#FFE9E4',
  'tree-lights': '#FFE9B8',
  'surprise-party': '#FFE9B8',
  'christmas-cracker': '#FFE9B8',
  'birthday-cake': '#FFF1D9',
  'balloon-bunch': '#4A3A6B',
  'velvet-rose': '#FFF1D6',
  'secret-garden': '#FFF1E6',
};
/** True when the design has a thumbnail picture in public/thumbs (object cards and every card pack). The rest are drawn as an envelope or bouquet. */
export const hasThumb = (key: string): boolean => (OBJECT_INK[key] ?? PACK_INK[key]) !== undefined;
const SOFT_EDGE = new Set(['christmas-cracker', 'christmas-film', 'santa-delivery', 'birthday-bouquet', 'tree-lights', 'surprise-party', 'front-door', 'christmas-tree', 'wedding-arch', 'velvet-rose', 'secret-garden']);
const softEdge = (key: string): React.CSSProperties | undefined => SOFT_EDGE.has(key) ? { WebkitMaskImage: 'radial-gradient(closest-side, #000 70%, transparent 100%)', maskImage: 'radial-gradient(closest-side, #000 70%, transparent 100%)' } : undefined;
const FALLBACK = { font: 'font-display font-bold', ink: '#14213D', flap: '#DCE4F7', envelope: '#FFFFFF', seal: '#C8102E', mark: '✉' };

export function Stamp({ template, size = 'md' }: { template: CardTemplateInfo; size?: 'md' | 'lg' }) {
  const look = LOOKS[template.key] || FALLBACK;
  const inkOf = OBJECT_INK[template.key] ?? PACK_INK[template.key];
  const obj = inkOf ? { ink: inkOf } : undefined;
  const bq = obj ? undefined : BOUQUETS[template.key];
  const big = size === 'lg';
  return (
    <div className="stamp" style={{ ['--perf' as string]: big ? '8px' : '6px' }}>
      <div className="relative overflow-hidden aspect-[4/5]" style={{ background: template.paper, color: bq ? bq.ink : obj ? obj.ink : look.ink }}>
        {/* denomination: what it costs to send */}
        <div className="absolute top-3 right-3 text-right leading-none" aria-label={shownPrice(template)}>
          <span className={`block font-display font-extrabold ${big ? 'text-3xl' : 'text-2xl'}`} style={{ fontVariationSettings: "'wdth' 75" }}>
            {shownPrice(template)}
          </span>
        </div>
        <span className="absolute top-3 left-3 text-[11px] font-semibold opacity-80">{template.category_name}</span>

        {bq && (
          <>
            <FlowerDefs />
            <Bouquet palette={bq.palette} bloom={false} className="absolute left-1/2 top-[46%] -translate-x-1/2 -translate-y-1/2 w-[70%] drop-shadow-[0_8px_10px_rgba(0,0,0,0.14)]" />
          </>
        )}
        {obj && <img src={`/thumbs/${template.key}.png`} alt="" loading="lazy" draggable={false} style={softEdge(template.key)} className="absolute left-1/2 top-[46%] -translate-x-1/2 -translate-y-1/2 w-[92%] h-auto select-none" />}
        {/* the envelope */}
        {!bq && !obj && <svg viewBox="0 0 160 110" className="absolute left-1/2 top-[46%] -translate-x-1/2 -translate-y-1/2 w-[72%] drop-shadow-[0_10px_14px_rgba(0,0,0,0.18)]" aria-hidden>
          <rect x="4" y="6" width="152" height="98" rx="4" fill={look.envelope} />
          <path d="M4 104 L80 56 L156 104 Z" fill={look.flap} opacity="0.55" />
          <path d="M4 6 L156 6 L80 64 Z" fill={look.flap} />
          <circle cx="80" cy="62" r="14" fill={look.seal} />
          <text x="80" y="67.5" textAnchor="middle" fontSize="15" fill="#FFF8F0" fontFamily="DejaVu Sans, Arial, sans-serif">{look.mark}</text>
        </svg>}

        {/* cancellation wave */}
        <svg viewBox="0 0 120 40" className="absolute -left-2 bottom-[24%] w-[60%] opacity-20" aria-hidden>
          {[8, 18, 28].map((y) => (
            <path key={y} d={`M0 ${y} q10 -6 20 0 t20 0 t20 0 t20 0 t20 0 t20 0`} fill="none" stroke="currentColor" strokeWidth="2" />
          ))}
        </svg>

        <div className="absolute inset-x-0 bottom-0 px-3 pb-3 text-center">
          <span className={`block leading-tight ${bq ? bq.font : look.font} ${big ? 'text-4xl' : 'text-[28px]'}`}>{template.name}</span>
        </div>
        {template.is_new && (
          <span className="absolute top-12 left-3 rounded-full bg-stamp text-white text-[10px] font-bold px-2 py-0.5">New</span>
        )}
      </div>
    </div>
  );
}

/** Just the artwork (no tile, no text) so other layouts can use it. */
export function DesignArt({ template, plain = false }: { template: CardTemplateInfo; plain?: boolean }) {
  const look = LOOKS[template.key] || FALLBACK;
  const inkOf = OBJECT_INK[template.key] ?? PACK_INK[template.key];
  const obj = inkOf ? { ink: inkOf } : undefined;
  const bq = obj ? undefined : BOUQUETS[template.key];
  if (bq) return (<><FlowerDefs /><Bouquet palette={bq.palette} bloom={false} className="w-full h-auto" /></>);
  if (obj) return <img src={`/thumbs/${template.key}.png`} alt="" loading="lazy" draggable={false} style={plain ? undefined : softEdge(template.key)} className="w-full h-auto select-none" />;
  return (
    <svg viewBox="0 0 160 110" className="w-full h-auto" aria-hidden>
      <rect x="4" y="6" width="152" height="98" rx="4" fill={look.envelope} />
      <path d="M4 104 L80 56 L156 104 Z" fill={look.flap} opacity="0.55" />
      <path d="M4 6 L156 6 L80 64 Z" fill={look.flap} />
      <circle cx="80" cy="62" r="14" fill={look.seal} />
      <text x="80" y="67.5" textAnchor="middle" fontSize="15" fill="#FFF8F0" fontFamily="DejaVu Sans, Arial, sans-serif">{look.mark}</text>
    </svg>
  );
}
