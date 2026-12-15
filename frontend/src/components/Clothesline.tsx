import { Link } from 'react-router-dom';
import { Stamp } from './Stamp';
import type { CardTemplateInfo } from '../lib/types';

const TILT = [-2.5, 1.8, -1.2, 2.4, -1.8, 1.2];

/** Designs pegged to a string. Each card swings a little when you point at it. */
export function Clothesline({ templates }: { templates: CardTemplateInfo[] }) {
  return (
    <div className="relative pt-10">
      <svg className="absolute left-0 right-0 top-0 w-full h-16 text-ink/40 hidden sm:block" viewBox="0 0 1000 60" preserveAspectRatio="none" aria-hidden>
        <path d="M0 8 Q250 46 500 24 T1000 8" fill="none" stroke="currentColor" strokeWidth="2" vectorEffect="non-scaling-stroke" />
      </svg>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-5 gap-y-14 sm:gap-x-9">
        {templates.map((t, i) => (
          <Link key={t.key} to={`/designs/${t.key}`} className="swing group relative block pt-3 focus-visible:outline-offset-8"
            style={{ ['--tilt' as string]: `${TILT[i % TILT.length]}deg`, marginTop: i % 2 ? '1.25rem' : 0 }}>
            <span className="peg" aria-hidden />
            <Stamp template={t} />
            <h2 className="font-display text-xl font-extrabold mt-5 text-center">{t.name}</h2>
            <p className="text-sm text-ink-soft leading-snug mt-1 text-center max-w-[16rem] mx-auto">{t.tagline}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
