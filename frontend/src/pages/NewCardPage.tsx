import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../lib/api';
import type { Card } from '../lib/types';
import { getTemplate } from '../templates/registry';
import { Notice, Spinner } from '../components/ui';
import { NightPage, Paper } from '../components/Night';

/** Creates a draft from the design's sample words, then opens the editor. */
export default function NewCardPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const key = params.get('template') || '';
  const [error, setError] = useState<string | null>(null);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const def = getTemplate(key);
    if (!def) { setError("That design doesn't exist."); return; }
    const demo = def.demo as { recipient?: string };
    api<Card>('/cards/', {
      method: 'POST',
      body: { template: key, title: `Card for ${demo.recipient || 'someone special'}`, recipient_name: demo.recipient || '', content: def.demo },
    })
      .then((card) => navigate(`/cards/${card.slug}/edit`, { replace: true }))
      .catch((e) => setError(e.message));
  }, [key, navigate]);

  if (error) {
    return (
      <NightPage className="grid place-items-center">
        <Paper className="w-[min(92vw,28rem)] my-16 p-6 space-y-4">
          <Notice tone="error">{error}</Notice>
          <Link to="/designs" className="text-post font-semibold underline">Back to designs</Link>
        </Paper>
      </NightPage>
    );
  }
  return <NightPage><Spinner label="Setting up your card" /></NightPage>;
}
