import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Copy, Eye, Pencil, Send, Trash2 } from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useDocumentTitle } from '../lib/hooks';
import type { Card } from '../lib/types';
import { ButtonLink, Notice, Spinner, TokenChip } from '../components/ui';
import { NightPage, PageTitle } from '../components/Night';
import { RenewCard, timeLeft } from '../components/Duration';

function when(iso: string) {
  return new Date(iso).toLocaleDateString('en-KE', { day: 'numeric', month: 'short', year: 'numeric' });
}

export default function DashboardPage() {
  useDocumentTitle('My cards');
  const { user } = useAuth();
  const navigate = useNavigate();
  const [cards, setCards] = useState<Card[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [renewing, setRenewing] = useState<string | null>(null);

  const load = useCallback(() => {
    api<Card[]>('/cards/').then(setCards).catch((e) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  const duplicate = async (card: Card) => {
    try {
      const copy = await api<Card>(`/cards/${card.slug}/duplicate/`, { method: 'POST' });
      navigate(`/cards/${copy.slug}/edit`);
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const remove = async (card: Card) => {
    const live = card.status === 'published' ? ' Its link will stop working.' : '';
    if (!window.confirm(`Delete “${card.title}”?${live} This can't be undone.`)) return;
    try {
      await api(`/cards/${card.slug}/`, { method: 'DELETE' });
      setCards((cs) => cs?.filter((c) => c.slug !== card.slug) || null);
    } catch (e) {
      setError((e as Error).message);
    }
  };

  return (
    <NightPage>
    <div className="relative max-w-5xl mx-auto px-4 sm:px-6 py-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <PageTitle title="My cards" note={user ? `hello, ${user.display_name || user.email.split('@')[0]}` : undefined} />
        <div className="flex items-center gap-3">
          {user && <Link to="/wallet"><TokenChip value={user.token_balance} /></Link>}
          <ButtonLink to="/designs">New card</ButtonLink>
        </div>
      </div>

      {error && <div className="mt-6"><Notice tone="error">{error}</Notice></div>}
      {!cards && !error && <Spinner />}

      {cards && cards.length === 0 && (
        <div className="relative mt-10 rounded-md overflow-hidden min-h-[320px] grid place-items-center text-center px-6 py-16">
          <img src="/landing/bg-drawer.webp" alt="" aria-hidden className="absolute inset-0 w-full h-full object-cover" />
          <div aria-hidden className="absolute inset-0 bg-[#0A0F1E]/70" />
          <div className="relative">
            <p className="font-hand text-4xl text-[#F4C77E]">nothing posted yet</p>
            <p className="text-white/80 mt-2">The drawer is empty. Pick a design to make your first card.</p>
            <ButtonLink to="/designs" className="mt-6">Pick a design</ButtonLink>
          </div>
        </div>
      )}

      {cards && cards.length > 0 && (
        <ul className="mt-8 paper-sheet divide-y divide-[#b9a27a]/50 overflow-hidden">
          {cards.map((card) => (
            <li key={card.slug} className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-4 p-4 sm:p-5">
              <div className="flex items-center gap-4 flex-1 min-w-0">
                <div className="w-11 h-14 shrink-0 rounded-sm border border-black/5 grid place-items-center"
                  style={{ background: card.template_detail.paper }} aria-hidden>
                  <span className="w-4 h-4 rounded-full" style={{ background: card.template_detail.accent }} />
                </div>
                <div className="min-w-0">
                  <Link to={`/cards/${card.slug}/edit`} className="font-display font-bold text-lg hover:underline block truncate">{card.title}</Link>
                  <p className="text-sm text-ink-faint truncate">
                    {card.template_detail.name}
                    {card.recipient_name ? `, for ${card.recipient_name}` : ''}. Edited {when(card.updated_at)}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-4 sm:gap-5 text-sm">
                {card.status === 'published' ? (
                  timeLeft(card)?.expired ? (
                    <button onClick={() => setRenewing(renewing === card.slug ? null : card.slug)} className="inline-flex items-center gap-1.5 font-semibold text-stamp hover:underline">
                      <span className="w-2 h-2 rounded-full bg-stamp" /> Expired. Renew
                    </button>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700">
                      <span className="w-2 h-2 rounded-full bg-emerald-500" /> Live
                      {timeLeft(card) && <span className="font-normal text-ink-soft">, {timeLeft(card)!.text}</span>}
                      {timeLeft(card)?.soon && <button onClick={() => setRenewing(renewing === card.slug ? null : card.slug)} className="ml-1 font-semibold text-post underline">Add time</button>}
                    </span>
                  )
                ) : (
                  <span className="font-semibold text-ink-faint">Draft</span>
                )}
                <span className="inline-flex items-center gap-1 text-ink-soft" title="Times opened"><Eye className="w-4 h-4" /> {card.views}</span>
                <div className="flex items-center gap-1 ml-auto sm:ml-0">
                  <Link to={`/cards/${card.slug}/edit`} className="p-2 rounded-md hover:bg-airmail-paper" aria-label="Edit" title="Edit"><Pencil className="w-4 h-4" /></Link>
                  {card.status === 'published' && (
                    <Link to={`/cards/${card.slug}/share`} className="p-2 rounded-md hover:bg-airmail-paper" aria-label="Share" title="Share"><Send className="w-4 h-4" /></Link>
                  )}
                  <button onClick={() => duplicate(card)} className="p-2 rounded-md hover:bg-airmail-paper" aria-label="Duplicate" title="Duplicate"><Copy className="w-4 h-4" /></button>
                  <button onClick={() => remove(card)} className="p-2 rounded-md hover:bg-stamp-tint text-stamp" aria-label="Delete" title="Delete"><Trash2 className="w-4 h-4" /></button>
                </div>
              </div>
              {renewing === card.slug && (
                <div className="sm:basis-full border-t border-airmail-line pt-4">
                  <RenewCard card={card} onRenewed={() => { setRenewing(null); load(); }} />
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
    </NightPage>
  );
}
