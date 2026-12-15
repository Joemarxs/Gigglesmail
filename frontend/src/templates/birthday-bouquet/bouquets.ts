export interface BouquetChoice {
  id: string; label: string; image: string;
  petals: string[];      // colours of the petals that drift over the picture
  glow: string;          // colour of the light that sweeps across it
}
/** To add a bouquet: drop a 16:9 picture in public/bouquets/ and add a row here. */
export const BOUQUETS: BouquetChoice[] = [
  { id: 'blush', label: 'Blush garden', image: '/bouquets/blush.jpg', petals: ['#F7C9D4', '#F2A7BB', '#FCE6EA', '#E98FA8'], glow: '#FFE8D2' },
  { id: 'sunshine', label: 'Sunshine', image: '/bouquets/sunshine.jpg', petals: ['#FFD54A', '#FFB84D', '#FFE9A0', '#F59A3C'], glow: '#FFEFB8' },
  { id: 'crimson', label: 'Crimson', image: '/bouquets/crimson.jpg', petals: ['#B3122B', '#8E0F26', '#D1344B', '#5E0A1B'], glow: '#FFD9C8' },
  { id: 'lavender', label: 'Lavender', image: '/bouquets/lavender.jpg', petals: ['#C9B2E6', '#A98BD6', '#EBDDF7', '#FFFFFF'], glow: '#EFE4FF' },
  { id: 'wildflower', label: 'Wildflower', image: '/bouquets/wildflower.jpg', petals: ['#EE4B2B', '#FFFFFF', '#6D8FE0', '#FFE27A'], glow: '#FFF3D6' },
];
export const bouquetById = (id?: string) => BOUQUETS.find((b) => b.id === id) || BOUQUETS[0];

/** Pulls the video id (and start time) out of any normal YouTube link. */
export function parseYouTube(link?: string): { id: string; start: number } | null {
  if (!link) return null;
  try {
    const u = new URL(link.trim().startsWith('http') ? link.trim() : `https://${link.trim()}`);
    const host = u.hostname.replace(/^www\./, '').replace(/^m\./, '');
    let id = '';
    if (host === 'youtu.be') id = u.pathname.slice(1).split('/')[0];
    else if (host.endsWith('youtube.com') || host === 'youtube-nocookie.com') {
      if (u.pathname === '/watch') id = u.searchParams.get('v') || '';
      else { const m = u.pathname.match(/^\/(embed|shorts|live|v)\/([\w-]{11})/); if (m) id = m[2]; }
    }
    if (!/^[\w-]{11}$/.test(id)) return null;
    const t = u.searchParams.get('t') || u.searchParams.get('start') || '0';
    const secs = /^\d+$/.test(t) ? parseInt(t, 10) : (t.match(/(\d+)h/) ? +RegExp.$1 * 3600 : 0) + (t.match(/(\d+)m/) ? +RegExp.$1 * 60 : 0) + (t.match(/(\d+)s/) ? +RegExp.$1 : 0);
    return { id, start: Math.max(0, Math.min(secs || 0, 36000)) };
  } catch { return null; }
}
