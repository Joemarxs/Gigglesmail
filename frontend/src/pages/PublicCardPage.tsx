import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../lib/api';
import type { PublicCard } from '../lib/types';
import { CardRenderer } from '../templates/CardRenderer';
import { EnvelopeMark } from '../components/Logo';

export function MadeWithGigglesMail() {
  return (
    <Link to="/" target="_blank"
      className="fixed bottom-4 left-4 z-[60] inline-flex items-center gap-1.5 rounded-full bg-white/85 backdrop-blur px-3 py-1.5 text-xs font-semibold text-[#14213D] shadow-md hover:bg-white"
      style={{ fontFamily: "'Bricolage Grotesque Variable', system-ui, sans-serif" }}>
      <EnvelopeMark className="w-4 h-4" /> Make your own card
    </Link>
  );
}

export default function PublicCardPage() {
  const { slug = '' } = useParams();
  const [card, setCard] = useState<PublicCard | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<PublicCard>(`/public/cards/${slug}/`, { auth: false })
      .then((data) => {
        setCard(data);
        document.title = data.recipient_name ? `A card for ${data.recipient_name}` : 'You have a card';
      })
      .catch((e) => setError(e.status === 404 ? 'missing' : e.status === 410 ? 'expired' : e.message));
  }, [slug]);

  if (error) {
    return (
      <div className="min-h-screen grid place-items-center bg-airmail-paper px-6 text-center">
        <div className="max-w-sm space-y-4">
          <EnvelopeMark className="w-16 h-16 mx-auto text-ink" />
          <h1 className="font-display text-2xl font-bold">
            {error === 'missing' ? "This card isn't available" : error === 'expired' ? 'This card has expired' : "We couldn't open this card"}
          </h1>
          <p className="text-ink-soft">
            {error === 'missing'
              ? 'The link may be mistyped, or the sender took the card down. Ask them to send the link again.'
              : error === 'expired'
                ? 'This card was only open for a set time. Ask the sender to renew it and it will open again.'
                : error}
          </p>
          <Link to="/" className="inline-block text-post font-semibold underline">Go to Giggles Mail</Link>
        </div>
      </div>
    );
  }
  if (!card) return <div className="min-h-screen" />;
  return (
    <>
      <CardRenderer card={card} />
      {card.show_branding !== false && <MadeWithGigglesMail />}
    </>
  );
}
