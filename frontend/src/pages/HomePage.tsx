import { useEffect, useState } from 'react';
import { buttonClass } from '../components/ui';
import { Link } from 'react-router-dom';
import { siteUrl, useSeo } from '../lib/seo';
import { api, chargeNote, shownPrice } from '../lib/api';
import type { TokenPackage } from '../lib/types';
import { Hero } from './home/Hero';
import { Radio } from './home/Radio';
import { Steps } from './home/Steps';
import { Postbox } from './home/Postbox';

export default function HomePage() {
  useSeo({
    title: '',
    description: 'Giggles Mail makes digital cards that open like real envelopes. Choose a design, add your photos, music and your own voice, then share it with a link or QR code.',
    path: '/',
    jsonLd: [
      { '@context': 'https://schema.org', '@type': 'Organization', name: 'Giggles Mail', url: siteUrl(), logo: `${siteUrl()}/apple-touch-icon.png` },
      { '@context': 'https://schema.org', '@type': 'WebSite', name: 'Giggles Mail', url: siteUrl() },
    ],
  });
  const [bundles, setBundles] = useState<TokenPackage[]>([]);
  useEffect(() => { api<TokenPackage[]>('/wallet/packages/', { auth: false }).then(setBundles).catch(() => {}); }, []);

  return (
    <div className="bg-[#0A0F1E]">
      <Hero />
      <Radio />
      <Steps />

      {bundles.length > 0 && (
        <section className="bg-[#0A0F1E] text-white px-4 sm:px-6 pb-20 border-t border-white/10 pt-20">
          <div className="max-w-6xl mx-auto">
            <h2 className="font-serif-elegant italic font-semibold text-[clamp(36px,5vw,56px)] leading-[1]">Tokens</h2>
            <p className="text-white/70 mt-3 leading-relaxed max-w-xl">
              Each card costs a few tokens. Buy a bundle by card, mobile money or bank through Paystack, and buy another when you run out. Tokens expire 30 days after you get them.
            </p>
            <ul className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5 mt-8 list-none p-0">
              {bundles.map((b) => (
                <li key={b.id} className={`rounded-xl border bg-white/[0.04] p-6 flex flex-col ${b.is_featured ? 'border-[#F4C77E]' : 'border-white/15'}`}>
                  <h3 className="font-display text-xl font-bold">
                    {b.name}
                    {b.is_featured && <span className="ml-2 align-middle rounded-full bg-seal text-ink text-[11px] font-bold px-2 py-0.5">Most picked</span>}
                  </h3>
                  {b.tagline && <p className="text-sm text-white/60 mt-0.5">{b.tagline}</p>}
                  <p className="font-display text-5xl font-extrabold mt-4 leading-none">{b.tokens}<span className="text-base font-semibold text-white/60"> tokens</span></p>
                  <p className="text-white/80 mt-2">{shownPrice(b)}{chargeNote(b) && <span className="text-xs text-white/50"> ({chargeNote(b).toLowerCase()})</span>}</p>
                  <div className="flex-1 min-h-6" />
                  <Link to="/wallet" className={buttonClass(b.is_featured ? 'primary' : 'outline', 'md', `w-full ${b.is_featured ? '' : '!text-white !border-white/40 hover:!bg-white/10'}`)}>Buy {b.name}</Link>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      <section className="bg-[#0A0F1E] text-white px-4 sm:px-6 py-16 border-t border-white/10">
        <div className="max-w-6xl mx-auto flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="max-w-xl">
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">Need something made from scratch?</h2>
            <p className="text-white/70 mt-2 leading-relaxed">
              Wedding invitation suites, engagement and graduation invites, memorial programmes, company greetings. Tell us what you need and we'll quote you.
            </p>
          </div>
          <Link to="/custom" className={buttonClass('outline', 'lg', 'shrink-0 !text-white !border-white/40 hover:!bg-white/10')}>Request a custom design</Link>
        </div>
      </section>

      <Postbox />
    </div>
  );
}
