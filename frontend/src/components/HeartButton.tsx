import { Heart } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { useFavorites } from '../lib/favorites';

/** Keep a design. Signed-out people are sent to log in first and come back here. */
export function HeartButton({ templateKey, name, className = '' }: { templateKey: string; name: string; className?: string }) {
  const { user } = useAuth();
  const { has, toggle } = useFavorites();
  const nav = useNavigate();
  const loc = useLocation();
  const on = has(templateKey);
  return (
    <button type="button" aria-pressed={on} aria-label={on ? `Remove ${name} from favourites` : `Add ${name} to favourites`}
      onClick={(e) => {
        e.preventDefault(); e.stopPropagation();
        if (!user) { nav(`/login?next=${encodeURIComponent(loc.pathname + loc.search)}`); return; }
        toggle(templateKey);
      }}
      className={`group/h grid place-items-center w-10 h-10 rounded-full transition-transform active:scale-90 hover:scale-110 ${className}`}>
      <Heart className={`w-5 h-5 transition-colors ${on ? 'fill-[#E8344F] text-[#E8344F]' : 'text-white/60 group-hover/h:text-white'}`} />
    </button>
  );
}
