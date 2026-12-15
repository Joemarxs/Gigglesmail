import { Link } from 'react-router-dom';
import { GigglesMark } from './GigglesMark';

/** Small mailbox face for badges and buttons. */
export function EnvelopeMark({ className = 'w-8 h-8', halo = false }: { className?: string; halo?: boolean }) {
  return <GigglesMark className={className} head halo={halo} />;
}

export function Logo({ light = false, big = false }: { light?: boolean; big?: boolean }) {
  return (
    <Link to="/" className={`flex items-center ${big ? 'gap-3' : 'gap-2.5'} ${light ? 'text-white' : 'text-ink'}`} aria-label="Giggles mail home">
      <GigglesMark className={big ? 'w-14 h-[92px]' : 'w-9 h-[60px] -my-1.5'} halo={light} />
      <span className={`font-display font-extrabold tracking-tight leading-none ${big ? 'text-[38px]' : 'text-[28px]'}`} style={{ fontVariationSettings: "'wdth' 88" }}>
        Giggles <span className={light ? 'text-[#FF6B5E]' : 'text-[#E04A3F]'}>mail</span>
      </span>
    </Link>
  );
}
