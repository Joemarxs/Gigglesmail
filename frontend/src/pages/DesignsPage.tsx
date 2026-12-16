import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Heart, Search, Shuffle } from 'lucide-react';
import { useFavorites } from '../lib/favorites';
import { Wobble } from '../templates/shared/Wobble';
import { CategoryPills } from '../components/CategoryPills';
import { StickerShelf } from '../components/StickerShelf';
import { Backdrop, NightPage, PageTitle } from '../components/Night';
import { Notice, Spinner } from '../components/ui';
import { useCategories, useTemplates } from '../lib/hooks';
import { siteUrl, useSeo } from '../lib/seo';

const SORTS = { new: 'Newest', cheap: 'Cheapest first', az: 'A to Z' } as const;
type Sort = keyof typeof SORTS;
const PAGE = 24;

export default function DesignsPage() {
  const nav = useNavigate();
  const loc = useLocation();
  const { templates, error } = useTemplates();
  const categories = useCategories();
  const [params, setParams] = useSearchParams();
  const wanted = params.get('category') || '';
  const list = categories || [];
  const valid = list.some((c) => c.slug === wanted);
  const setCat = (key: string) => setParams((cur) => { const n = new URLSearchParams(cur); n.set('category', key); return n; }, { replace: true });
  // arriving without a (valid) category: open on a random one, so every visit shows something different
  useEffect(() => {
    if (list.length && !valid) setCat(list[Math.floor(Math.random() * list.length)].slug);
  }, [list.length, valid]); // eslint-disable-line react-hooks/exhaustive-deps
  const [q, setQ] = useState('');
  const searchRef = useRef<HTMLDivElement>(null), barRef = useRef<HTMLDivElement>(null), rowRef = useRef<HTMLDivElement>(null);
  /** After picking a category, bring the list of designs up under the category bar. */
  const toResults = () => window.requestAnimationFrame(() => {
    const bar = barRef.current, row = rowRef.current; if (!bar || !row) return;
    const top = row.getBoundingClientRect().top + window.scrollY - (bar.getBoundingClientRect().bottom + 14);
    window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
  });
  // every visit opens down at the category bar, not at the top of the page
  const landed = useRef(false);
  useEffect(() => {
    if (landed.current || !templates || !list.length) return;
    landed.current = true;
    const go = () => { const bar = barRef.current, row = rowRef.current; if (!bar || !row) return;
      const find = searchRef.current || bar; const top = find.getBoundingClientRect().top + window.scrollY - 64 - 8;
      window.scrollTo({ top: Math.max(0, top), behavior: 'auto' }); };
    window.requestAnimationFrame(go); window.setTimeout(go, 150);
  }, [templates, list.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const { keys: favs } = useFavorites();
  const [onlyFav, setOnlyFav] = useState(false);
  const [sort, setSort] = useState<Sort>('new');
  const [limit, setLimit] = useState(PAGE);
  useEffect(() => setLimit(PAGE), [wanted, q, sort, onlyFav]);

  const needle = q.trim().toLowerCase();
  // a search or the hearts filter looks through every card, not just the open category
  const searching = !!needle || onlyFav || !list.length;
  const shown = useMemo(() => {
    const list = (templates || []).filter((t) =>
      (searching || (t.categories || [t.category]).includes(wanted)) && (!onlyFav || favs.has(t.key)) &&
      (!needle || `${t.name} ${t.tagline} ${t.category_name}`.toLowerCase().includes(needle)));
    const by = {
      new: (a: typeof list[0], b: typeof list[0]) => Number(b.is_new) - Number(a.is_new),
      cheap: (a: typeof list[0], b: typeof list[0]) => a.price - b.price,
      az: (a: typeof list[0], b: typeof list[0]) => a.name.localeCompare(b.name),
    }[sort];
    return [...list].sort(by);
  }, [templates, wanted, needle, searching, sort, onlyFav, favs]);

  const nameList = (categories || []).map((c) => c.name.toLowerCase());
  useSeo({
    title: 'Digital card designs',
    description: `Browse ${templates?.length ? templates.length + ' ' : ''}digital card designs${nameList.length ? ` for ${nameList.slice(0, 6).join(', ')} and more` : ''}. Pick one that opens like a real envelope, add your photos, music and voice, then share it by link or QR code.`,
    path: '/designs',
    jsonLd: templates?.length ? [
      { '@context': 'https://schema.org', '@type': 'CollectionPage', name: 'Digital card designs', description: 'Digital greeting card designs that open like real envelopes.', url: `${siteUrl()}/designs` },
      { '@context': 'https://schema.org', '@type': 'ItemList', itemListElement: templates.slice(0, 100).map((t, i) => ({ '@type': 'ListItem', position: i + 1, url: `${siteUrl()}/designs/${t.key}`, name: t.name })) },
    ] : undefined,
  });

  const surprise = () => { const pool = shown.length ? shown : templates || []; if (pool.length) nav(`/designs/${pool[Math.floor(Math.random() * pool.length)].key}`, { state: { back: `${loc.pathname}${loc.search}` } }); };

  return (
    <NightPage>
      <Wobble />
      <header className="relative h-[260px] sm:h-[360px]">
        <Backdrop src="/landing/bg-pigeon.webp" pos="30% 50%" className="inset-0 h-full" dim={0.15} />
        <div className="relative max-w-6xl mx-auto px-4 sm:px-6 h-full flex items-end lg:items-center lg:justify-end pb-10 lg:pb-0">
          <PageTitle title="Cards" note="tap one to peek inside" className="lg:w-[40%] lg:text-right" />
        </div>
      </header>

      <div className="relative max-w-6xl mx-auto px-4 sm:px-6 pt-8 pb-5">
        <p className="max-w-3xl text-white/70 leading-relaxed">
          Every card opens like a real envelope. Pick an occasion below, birthday, love, wedding, Christmas and more, then add your photos, music and a voice note and share it with a link or QR code.
        </p>
      </div>

      <div ref={searchRef} className="relative px-4 sm:px-6 pb-5">
        <div className="flex gap-2 max-w-2xl mx-auto">
          <label className="relative flex-1">
            <span className="sr-only">Search designs</span>
            <Search className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 text-white/50" aria-hidden />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search: birthday, door, flowers…" className="w-full h-11 pl-10 pr-4 rounded-full border border-white/20 bg-white/10 text-white placeholder:text-white/50 text-sm outline-none focus:border-[#F4C77E] focus:ring-2 focus:ring-[#F4C77E]/30" />
          </label>
          <button type="button" aria-pressed={onlyFav} onClick={() => setOnlyFav((v) => !v)} title="Show only the designs you've hearted"
            className={`h-11 w-11 shrink-0 grid place-items-center rounded-full border transition-colors ${onlyFav ? 'bg-white/15 border-[#E8344F]' : 'border-white/20 hover:border-white/50'}`}>
            <Heart className={`w-5 h-5 ${onlyFav ? 'fill-[#E8344F] text-[#E8344F]' : 'text-white/80'}`} aria-hidden /><span className="sr-only">Favourites only</span>
          </button>
          <button type="button" onClick={surprise} className="h-11 px-4 rounded-full bg-stamp text-white font-hand text-xl inline-flex items-center gap-1.5 shadow-[0_3px_0_#A00D25] hover:-translate-y-0.5 transition-transform" title="Open a random design">
            <Shuffle className="w-4 h-4" aria-hidden /> Surprise me
          </button>
        </div>
      </div>

      <div ref={barRef} className="sticky top-[64px] z-30 py-3 bg-[#0A0F1E] border-y border-white/10 shadow-[0_8px_16px_-10px_rgba(0,0,0,.8)]">
        <CategoryPills value={searching ? '' : wanted} onChange={(k) => { setQ(''); setOnlyFav(false); setCat(k); toResults(); }} options={list.map((c) => ({ key: c.slug, label: c.name }))} />
      </div>

      <div className="relative max-w-6xl mx-auto px-4 sm:px-6 pt-6 pb-20">
        {error && <div className="mt-4"><Notice tone="error">{error}. Check that the backend is running.</Notice></div>}
        {!templates && !error && <Spinner />}
        {templates && templates.length === 0 && !error && (
          <div className="mt-4"><Notice tone="error">No designs found. Run <code>python manage.py migrate</code> in the backend folder, then refresh.</Notice></div>
        )}
        {templates && templates.length > 0 && (
          <>
            <h2 className="sr-only">All card designs</h2>
            <div ref={rowRef} className="flex items-center justify-between mb-6 text-sm text-white/70">
              <span>{shown.length} {shown.length === 1 ? 'design' : 'designs'}</span>
              <label className="inline-flex items-center gap-2">Sort
                <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} className="h-9 rounded-full border border-white/20 bg-[#141a2c] text-white px-3 text-sm">
                  {Object.entries(SORTS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
              </label>
            </div>
            {shown.length === 0 ? (
              <div className="text-center py-16">
                <p className="font-hand text-4xl text-[#F4C77E]">{onlyFav && !favs.size ? 'No favourites yet.' : 'Nothing like that yet.'}</p>
                <p className="text-white/70 mt-2">{onlyFav && !favs.size ? 'Tap the heart beside a design to keep it here. ' : 'Try a shorter word, or '}<button type="button" className="underline font-semibold" onClick={() => { setQ(''); setOnlyFav(false); }}>{onlyFav && !favs.size ? 'Show all designs' : 'clear the search'}</button>.</p>
              </div>
            ) : <StickerShelf templates={shown.slice(0, limit)} />}
            {shown.length > limit && (
              <div className="text-center mt-12">
                <button type="button" onClick={() => setLimit((l) => l + PAGE)} className="h-12 px-7 rounded-full bg-[#F4C77E] text-ink font-hand text-2xl shadow-[0_4px_0_#a07c2a] hover:-translate-y-0.5 transition-transform">
                  Show more ({shown.length - limit} left)
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </NightPage>
  );
}
