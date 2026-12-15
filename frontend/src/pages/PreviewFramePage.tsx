import { useEffect, useState } from 'react';
import { CardRenderer, type RenderableCard } from '../templates/CardRenderer';

/** Lives inside the editor's phone iframe. The editor posts the draft card here on every change. */
export default function PreviewFramePage() {
  const [card, setCard] = useState<RenderableCard | null>(null);
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      const data = event.data;
      if (!data || data.type !== 'dearly:preview') return;
      setCard(data.card);
      if (typeof data.nonce === 'number') setNonce(data.nonce);
    };
    window.addEventListener('message', onMessage);
    window.parent?.postMessage({ type: 'dearly:ready' }, window.location.origin);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  if (!card) return <div className="min-h-screen bg-white" />;
  // Changing the nonce remounts the card so "Replay" starts from the sealed envelope again.
  return <CardRenderer key={`${nonce}-${card.music_url || ''}-${card.music_mode || ''}-${card.music_youtube || ''}-${card.voice_url || ''}`} card={card} />;
}
