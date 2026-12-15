import { useEffect, useState } from 'react';
import { Music, Volume2 } from 'lucide-react';

export type MusicIcon = 'speaker' | 'cassette' | 'note';
export const MUSIC_ICONS: { id: MusicIcon; label: string }[] = [
  { id: 'speaker', label: 'Speaker' },
  { id: 'cassette', label: 'Cassette' },
  { id: 'note', label: 'Music note' },
];

// Picture files live in /public/icons/music/. Until a picture exists, a drawn icon is used instead.
const missing = new Set<string>();

function Cassette({ open, className }: { open: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      {open ? (
        <>
          <path d="M3 9h11v14H3z" /><path d="M18 9h11v14H18z" /><circle cx="8.5" cy="16" r="2.2" /><circle cx="23.5" cy="16" r="2.2" /><path d="M10.5 16.5 L21.5 16.5" strokeDasharray="1.5 2" />
        </>
      ) : (
        <>
          <rect x="3" y="7" width="26" height="18" rx="2.5" /><circle cx="11" cy="15" r="2.6" /><circle cx="21" cy="15" r="2.6" /><path d="M9 21h14l-2-3.5H11z" />
        </>
      )}
    </svg>
  );
}

export function MusicGlyph({ icon, playing, className = 'w-6 h-6', onPicture }: { icon: MusicIcon; playing: boolean; className?: string; onPicture?: (hasPicture: boolean) => void }) {
  const file = icon === 'cassette' ? (playing ? 'cassette-open' : 'cassette-closed') : icon;
  const [, bump] = useState(0);
  const hasPicture = !missing.has(file);
  useEffect(() => { onPicture?.(hasPicture); }, [hasPicture, onPicture]);
  if (hasPicture) {
    return <img src={`/icons/music/${file}.png`} alt="" className={`${className} object-contain pointer-events-none select-none`} draggable={false}
      style={{ filter: 'drop-shadow(0 3px 5px rgba(0,0,0,.35))' }}
      onError={() => { missing.add(file); bump((n) => n + 1); }} />;
  }
  if (icon === 'cassette') return <Cassette open={playing} className={className} />;
  if (icon === 'note') return <Music className={className} />;
  return <Volume2 className={className} />;
}
