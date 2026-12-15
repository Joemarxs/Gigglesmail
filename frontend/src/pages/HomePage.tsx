import { useMemo } from 'react';
import { buttonClass } from '../components/ui';
import { Link } from 'react-router-dom';
import { siteUrl, useSeo } from '../lib/seo';
import { chargeNote, shownPrice } from '../lib/api';
import { useTemplates } from '../lib/hooks';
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
  const { templates } = useTemplates();
  const cheapest = useMemo(() => {
    const paid = (templates || []).filter((t) => t.price > 0);
    return paid.length ? paid.reduce((lo, t) => (t.price < lo.price ? t : lo)) : null;
  }, [templates]);

  return (
    <div className="bg-[#0A0F1E]">
      <Hero />
      <Radio />
      <Steps />

      {cheapest && (
        <section className="bg-[#0A0F1E] text-white px-4 sm:px-6 pb-20 border-t border-white/10 pt-20">
          <div className="max-w-6xl mx-auto flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="max-w-xl">
              <h2 className="font-serif-elegant italic font-semibold text-[clamp(36px,5vw,56px)] leading-[1]">Pay for the card, not a plan</h2>
              <p className="text-white/70 mt-3 leading-relaxed">
                Every design has its own price, from {shownPrice(cheapest)}. Pay once when you send it, by card, mobile money or bank through Paystack.
                Your voice note and music are included, and there are no subscriptions.
              </p>
              {chargeNote(cheapest) && <p className="text-xs text-white/50 mt-2">Prices are shown in US dollars. {chargeNote(cheapest)} at checkout; your bank converts it.</p>}
            </div>
            <Link to="/designs" className={buttonClass('outline', 'lg', 'shrink-0 !text-white !border-white/40 hover:!bg-white/10')}>See the designs</Link>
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
