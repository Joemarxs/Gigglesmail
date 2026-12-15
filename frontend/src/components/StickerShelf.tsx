import { shownPrice } from '../lib/api';
import { Link, useLocation } from 'react-router-dom';
import { DesignArt, hasThumb } from './Stamp';
import { HeartButton } from './HeartButton';
import type { CardTemplateInfo } from '../lib/types';

/** Square tiles: two across on a desktop, one on a phone. Every design's thumbnail fills the whole tile edge to edge (object-cover) and the name sits on it like a caption.
 *  This is automatic: any card with a picture in public/thumbs gets it, so new cards never need to be added to a list. A transparent thumbnail shows the card's accent colour behind it.
 *  Only designs drawn in code (the envelope and bouquet cards, which have no thumbnail) sit inset on a tinted square. */
export function StickerShelf({ templates }: { templates: CardTemplateInfo[] }) {
  // remembers where the visitor came from (for example Christmas cards), so the design page can send them back there
  const here = useLocation();
  const back = `${here.pathname}${here.search}`;
  return (
    <ul className="grid grid-cols-[minmax(0,360px)] md:grid-cols-[repeat(2,minmax(0,360px))] lg:grid-cols-[repeat(3,minmax(0,360px))] justify-center gap-7 sm:gap-10 list-none p-0 m-0">
      {templates.map((t) => (
        <li key={t.key} className="relative">
          <Link to={`/designs/${t.key}`} state={{ back }} title={t.tagline}
            className="group relative block aspect-square overflow-hidden rounded-[22px] bg-[#141a2c] shadow-[0_10px_30px_rgba(0,0,0,.45)] ring-1 ring-white/10 transition-transform duration-300 hover:-translate-y-1 focus-visible:outline-offset-4">
            <div className="absolute inset-0" style={{ background: `radial-gradient(circle at 50% 40%, ${t.accent}66, ${t.accent}1f 75%), #141a2c` }} />
            {hasThumb(t.key) ? (
              <img src={`/thumbs/${t.key}.png`} alt={`${t.name} digital card design`} loading="lazy" draggable={false} className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" />
            ) : (
              <div className="absolute inset-x-[14%] top-[7%] bottom-[30%] flex items-center justify-center transition-transform duration-500 group-hover:scale-105">
                <div className="w-full h-full flex items-center justify-center [&_svg]:max-h-full [&_svg]:max-w-full [&_img]:max-h-full [&_img]:max-w-full [&_svg]:h-full [&_svg]:w-auto [&_img]:h-full [&_img]:w-auto"><DesignArt template={t} plain /></div>
              </div>
            )}
            <div className="absolute inset-x-0 bottom-0 px-5 pb-4 pt-12 bg-gradient-to-t from-[#0A0F1E]/90 via-[#0A0F1E]/60 to-transparent text-white">
              <h2 className="font-serif-elegant italic font-semibold text-[32px] leading-none">{t.name}</h2>
              <p className="mt-1.5 flex items-center gap-3 text-sm text-white/80">
                {t.category_name && <span className="font-hand text-xl">{t.category_name}</span>}
                <span className="font-semibold">{shownPrice(t)}</span>
                {t.is_new && <span className="font-hand text-xl text-[#F4C77E] -rotate-3">new</span>}
              </p>
            </div>
          </Link>
          <HeartButton templateKey={t.key} name={t.name} className="absolute top-3 right-3 bg-[#0A0F1E]/55 backdrop-blur-sm hover:bg-[#0A0F1E]/75" />
        </li>
      ))}
    </ul>
  );
}
