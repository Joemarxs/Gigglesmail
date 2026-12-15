import { chargeNote, shownPrice } from '../lib/api';
import { HeartButton } from '../components/HeartButton';
import { useEffect, useRef } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { ArrowLeft, Maximize2 } from 'lucide-react';
import { PhoneFrame } from '../components/PhoneFrame';
import { NightPage, Paper } from '../components/Night';
import { ButtonLink, Spinner } from '../components/ui';
import { useTemplates } from '../lib/hooks';
import { siteUrl, useSeo } from '../lib/seo';
import { getTemplate } from '../templates/registry';

export default function DesignDetailPage() {
  const { key = '' } = useParams();
  const location = useLocation();
  const { templates } = useTemplates();
  const info = templates?.find((t) => t.key === key);
  const def = getTemplate(key);
  const price = useRef<HTMLDivElement>(null);
  const from = (location.state as { back?: string } | null)?.back;
  const backTo = from && from.startsWith('/designs') ? from : info?.category ? `/designs?category=${info.category}` : '/designs';
  // On a phone a design always opens at the price and the Use this design button, not wherever the previous page was scrolled to
  useEffect(() => {
    if (!info || window.innerWidth >= 768) return;
    const go = () => { const el = price.current; if (el) window.scrollTo({ top: Math.max(0, el.getBoundingClientRect().top + window.scrollY - window.innerHeight * 0.26), behavior: 'auto' }); };
    go();
    const later = window.setTimeout(go, 350); // once the fonts have settled
    return () => window.clearTimeout(later);
  }, [key, !!info]); // eslint-disable-line react-hooks/exhaustive-deps
  useSeo({
    title: info ? `${info.name} digital card` : 'Design',
    description: info ? `${info.name}: ${info.tagline}. ${info.description}`.replace(/\s+/g, ' ').slice(0, 300) : undefined,
    path: info ? `/designs/${key}` : undefined,
    image: info ? `/thumbs/${key}.png` : undefined,
    noindex: !!templates && !info,
    jsonLd: info ? [
      { '@context': 'https://schema.org', '@type': 'WebPage', name: `${info.name} digital card`, description: info.tagline, url: `${siteUrl()}/designs/${key}`, image: `${siteUrl()}/thumbs/${key}.png` },
      { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: siteUrl() + '/' },
        { '@type': 'ListItem', position: 2, name: 'Designs', item: `${siteUrl()}/designs` },
        { '@type': 'ListItem', position: 3, name: info.name, item: `${siteUrl()}/designs/${key}` },
      ] },
    ] : undefined,
  });

  if (!templates) return <NightPage><Spinner /></NightPage>;
  if (!info || !def) {
    return (
      <NightPage>
        <div className="relative max-w-xl mx-auto px-6 py-24 text-center">
          <h1 className="font-serif-elegant italic font-semibold text-5xl">That design doesn't exist</h1>
          <Link to="/designs" className="text-[#F4C77E] font-semibold underline mt-5 inline-block">See all designs</Link>
        </div>
      </NightPage>
    );
  }

  return (
    <NightPage>
      <div aria-hidden className="absolute -left-20 top-10 w-[70vmin] h-[70vmin] rounded-full blur-[100px] opacity-30" style={{ backgroundColor: info.accent }} />
      <div className="relative max-w-6xl mx-auto px-4 sm:px-6 py-10">
        {/* back to the list the visitor came from (for example Christmas cards); otherwise to this card's own category */}
        <Link to={backTo} className="inline-flex items-center gap-1.5 text-sm font-medium text-white/70 hover:text-white">
          <ArrowLeft className="w-4 h-4" /> All cards
        </Link>
        <div className="grid md:grid-cols-[minmax(0,320px)_1fr] gap-10 md:gap-12 lg:gap-20 mt-6 md:mt-8 items-start">
          <PhoneFrame src={`/demo/${key}?chrome=0`} title={`${info.name} sample`} tapToTry className="order-2 md:order-1 w-full max-w-[310px] md:max-w-[320px] mx-auto" />
          <div className="order-1 md:order-2 max-w-xl">
            <h1 className="font-serif-elegant italic font-semibold text-[clamp(44px,7vw,76px)] leading-[0.95]">{info.name}</h1>
            <p className="font-hand text-3xl text-[#F4C77E] mt-3 leading-tight">{info.tagline}</p>
            <p className="text-white/75 mt-6 leading-relaxed text-lg">{info.description}</p>
            <div ref={price} />
            <Paper className="mt-8 px-6 py-5 flex flex-wrap items-center gap-x-8 gap-y-4" tilt={-0.8}>
              <div>
                <p className="text-sm text-ink-faint">Price to send</p>
                <p className="font-display text-3xl font-bold leading-tight">{shownPrice(info)}</p>
                <p className="text-xs text-ink-faint mt-0.5">{chargeNote(info) ? `${chargeNote(info)}. ` : ''}Pay once, when you send it. Voice note and music included.</p>
              </div>
              <div className="min-w-[10rem] flex-1"><p className="text-sm text-ink-faint">Opens by</p><p className="font-semibold leading-snug">{def.opensWith}</p></div>
            </Paper>
            <p className="text-sm text-white/55 mt-4">Try the sample card: it plays music once you open it. Every word in it can be changed.</p>
            <div className="flex flex-wrap gap-3 mt-8">
              <ButtonLink to={`/cards/new?template=${key}`} size="lg">Use this design</ButtonLink>
              <ButtonLink to={`/demo/${key}`} target="_blank" variant="outline" size="lg" className="!text-white !border-white/40 hover:!bg-white/10"><Maximize2 className="w-4 h-4" /> View full design</ButtonLink>
              <HeartButton templateKey={key} name={info.name} className="!w-12 !h-12 border border-white/40 hover:bg-white/10" />
            </div>
          </div>
        </div>
      </div>
    </NightPage>
  );
}
