import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Check, Loader2, RotateCcw } from 'lucide-react';
import { api, ApiError } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useDocumentTitle } from '../lib/hooks';
import type { Card, MusicTrack } from '../lib/types';
import { Button, Field, Notice, Spinner, TokenChip, inputClass } from '../components/ui';
import { DurationPicker, RenewCard, timeLeft, useDurations } from '../components/Duration';
import { PhoneFrame } from '../components/PhoneFrame';
import { FormRenderer } from '../editor/FormRenderer';
import { SoundPanel } from '../editor/SoundPanel';
import { NightPage, Paper } from '../components/Night';
import { getTemplate, withDefaults } from '../templates/registry';

type Tab = 'words' | 'sound';
type Draft = Card;
type SaveState = 'saved' | 'saving' | 'dirty' | 'error';

interface WalletInfo { balance: number; pricing: { voice_note: number; custom_music: number } }

export default function EditorPage() {
  const { slug = '' } = useParams();
  const navigate = useNavigate();
  const { user, setBalance } = useAuth();
  const [card, setCard] = useState<Draft | null>(null);
  const [tracks, setTracks] = useState<MusicTrack[]>([]);
  const [pricing, setPricing] = useState<WalletInfo['pricing']>({ voice_note: 1, custom_music: 1 });
  const durations = useDurations();
  const [tab, setTab] = useState<Tab>('words');
  const [mobileView, setMobileView] = useState<'edit' | 'preview'>('edit');
  const [save, setSave] = useState<SaveState>('saved');
  const [error, setError] = useState<string | null>(null);
  const [publishing, setPublishing] = useState(false);
  const [needMore, setNeedMore] = useState<{ needed: number; balance: number } | null>(null);
  const [nonce, setNonce] = useState(0);
  const iframe = useRef<HTMLIFrameElement>(null);
  const ready = useRef(false);
  const dirtyFields = useRef<Record<string, unknown>>({});
  const saveTimer = useRef<number>();
  useDocumentTitle(card ? `Editing ${card.title}` : 'Editor');

  useEffect(() => {
    Promise.all([
      api<Card>(`/cards/${slug}/`),
      api<MusicTrack[]>('/music/', { auth: false }),
      api<WalletInfo>('/wallet/'),
    ])
      .then(([c, t, w]) => {
        setCard({ ...c, content: withDefaults(c.template, c.content) });
        setTracks(t);
        setPricing(w.pricing);
      })
      .catch((e) => setError(e instanceof ApiError && e.status === 404 ? "We couldn't find that card." : e.message));
  }, [slug]);

  /* ---------------------------------------------------------- autosave */
  const flush = useCallback(async () => {
    window.clearTimeout(saveTimer.current);
    const patch = dirtyFields.current;
    if (!Object.keys(patch).length) return true;
    dirtyFields.current = {};
    setSave('saving');
    try {
      const updated = await api<Card>(`/cards/${slug}/`, { method: 'PATCH', body: patch });
      // Keep what the user typed, but refresh server-computed fields (charges, URLs)
      setCard((c) => (c ? { ...c, pending_charges: updated.pending_charges, paid_items: updated.paid_items,
        music_url: updated.music_url, voice_url: updated.voice_url, custom_music_url: updated.custom_music_url,
        expires_at: updated.expires_at } : c));
      setSave(Object.keys(dirtyFields.current).length ? 'dirty' : 'saved');
      return true;
    } catch (e) {
      dirtyFields.current = { ...patch, ...dirtyFields.current };
      setSave('error');
      setError((e as Error).message);
      return false;
    }
  }, [slug]);

  const update = useCallback((patch: Record<string, unknown>) => {
    setCard((c) => (c ? ({ ...c, ...patch } as Draft) : c));
    // Only the writable fields go to the server
    const writable = ['title', 'recipient_name', 'content', 'music_track', 'custom_music', 'voice_note', 'voice_delay_seconds', 'qr_style',
      'music_mode', 'music_youtube', 'music_volume', 'music_icon', 'duration'];
    for (const k of writable) if (k in patch) dirtyFields.current[k] = patch[k];
    setSave('dirty');
    window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(flush, 900);
  }, [flush]);

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (Object.keys(dirtyFields.current).length) { e.preventDefault(); e.returnValue = ''; }
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, []);
  useEffect(() => () => { void flush(); }, [flush]);

  /* ----------------------------------------------------- live preview */
  const musicUrl = useMemo(() => {
    if (!card) return null;
    if (card.music_mode === 'none' || card.music_mode === 'youtube') return null;
    if (card.music_mode !== 'library' && card.custom_music && card.custom_music_url) return card.custom_music_url;
    if (card.music_mode === 'upload') return null;
    return tracks.find((t) => t.id === card.music_track)?.url ?? null;
  }, [card, tracks]);

  const postPreview = useCallback(() => {
    if (!card || !ready.current) return;
    iframe.current?.contentWindow?.postMessage({
      type: 'dearly:preview', nonce,
      card: { template: card.template, content: card.content, music_url: musicUrl, voice_url: card.voice_url,
        voice_delay_seconds: card.voice_delay_seconds,
        music_mode: card.music_mode, music_youtube: card.music_youtube, music_volume: card.music_volume, music_icon: card.music_icon },
    }, window.location.origin);
  }, [card, musicUrl, nonce]);

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.origin === window.location.origin && e.data?.type === 'dearly:ready') { ready.current = true; postPreview(); }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [postPreview]);
  useEffect(postPreview, [postPreview]);

  /* ----------------------------------------------------------- publish */
  const charges = card?.pending_charges ?? [];
  const total = charges.reduce((n, c) => n + c.tokens, 0);
  const balance = user?.token_balance ?? 0;

  const publish = async () => {
    if (!card) return;
    setError(null);
    setNeedMore(null);
    setPublishing(true);
    try {
      if (!(await flush())) return;
      const res = await api<Card & { balance: number }>(`/cards/${slug}/publish/`, { method: 'POST' });
      setBalance(res.balance);
      navigate(`/cards/${slug}/share?new=1`);
    } catch (e) {
      if (e instanceof ApiError && e.status === 402) {
        setNeedMore({ needed: e.data.needed as number, balance: e.data.balance as number });
      } else {
        setError((e as Error).message);
      }
    } finally {
      setPublishing(false);
    }
  };

  if (error && !card) {
    return (
      <NightPage className="grid place-items-center">
        <Paper className="w-[min(92vw,28rem)] my-16 p-6 space-y-4">
          <Notice tone="error">{error}</Notice>
          <Link to="/cards" className="text-post font-semibold underline">Back to my cards</Link>
        </Paper>
      </NightPage>
    );
  }
  if (!card) return <NightPage><Spinner label="Opening your card" /></NightPage>;

  const def = getTemplate(card.template);
  const live = card.status === 'published';
  const saveLabel = { saved: 'All changes saved', saving: 'Saving…', dirty: 'Unsaved changes', error: 'Not saved' }[save];

  return (
    <NightPage className="px-2 sm:px-6 py-6">
    <Paper className="max-w-6xl mx-auto px-4 sm:px-6 py-6">
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link to="/cards" className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-soft hover:text-ink">
          <ArrowLeft className="w-4 h-4" /> My cards
        </Link>
        <span className={`inline-flex items-center gap-1.5 text-sm ${save === 'error' ? 'text-stamp font-semibold' : 'text-ink-faint'}`} role="status">
          {save === 'saving' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : save === 'saved' ? <Check className="w-3.5 h-3.5" /> : null}
          {saveLabel}
        </span>
      </div>

      {/* mobile switch between editing and previewing */}
      <div className="lg:hidden mt-4 grid grid-cols-2 rounded-md border border-airmail-line bg-white p-1 text-sm font-semibold" role="tablist">
        {(['edit', 'preview'] as const).map((v) => (
          <button key={v} role="tab" aria-selected={mobileView === v} onClick={() => setMobileView(v)}
            className={`h-9 rounded ${mobileView === v ? 'bg-ink text-white' : 'text-ink-soft'}`}>
            {v === 'edit' ? 'Edit' : 'Preview'}
          </button>
        ))}
      </div>

      <div className="grid lg:grid-cols-[minmax(0,1fr)_340px] gap-8 mt-6">
        <div className={mobileView === 'preview' ? 'hidden lg:block' : ''}>
          <div className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-4 rounded-lg border border-airmail-line bg-white p-5">
              <Field label="Card name" htmlFor="card-title" help="Only you see this, in My cards.">
                <input id="card-title" className={inputClass} maxLength={100} value={card.title} onChange={(e) => update({ title: e.target.value })} />
              </Field>
              <Field label="Design" htmlFor="card-design" help={`${card.template_detail.token_cost} tokens. A published card can't switch design.`}>
                <input id="card-design" className={`${inputClass} bg-airmail-sheet`} readOnly value={card.template_detail.name} />
              </Field>
            </div>

            <div className="flex gap-1 border-b border-airmail-line" role="tablist">
              {([['words', 'Words and photos'], ...(card.template_detail.audio_enabled ? [['sound', 'Music and voice'] as const] : [])] as const).map(([k, label]) => (
                <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
                  className={`px-4 py-2.5 text-[15px] font-semibold border-b-2 -mb-px ${tab === k ? 'border-stamp text-ink' : 'border-transparent text-ink-faint hover:text-ink'}`}>
                  {label}
                </button>
              ))}
            </div>

            {tab === 'words' && def && (
              <FormRenderer sections={def.sections} content={card.content}
                onChange={(content) => {
                  const recipient = (content.recipient ?? content.hostName) as string | undefined;
                  update({ content, ...(recipient ? { recipient_name: recipient } : {}) });
                }} />
            )}
            {tab === 'sound' && (
              <SoundPanel tracks={tracks} musicTrack={card.music_track} customMusic={card.custom_music}
                musicMode={card.music_mode} musicYoutube={card.music_youtube || ''} musicVolume={card.music_volume ?? 60} musicIcon={card.music_icon || 'speaker'}
                customMusicUrl={card.custom_music_url} voiceUrl={card.voice_url} voiceDelay={card.voice_delay_seconds}
                addonCosts={pricing} paidItems={card.paid_items}
                onChange={(patch) => update(patch)} />
            )}
          </div>
        </div>

        <aside className={`${mobileView === 'edit' ? 'hidden lg:block' : ''}`}>
          <div className="lg:sticky lg:top-24 space-y-5">
            <div className="relative">
              <PhoneFrame ref={iframe} src="/preview-frame" title="Live preview of your card" className="max-w-[300px] mx-auto"
                onLoad={() => { ready.current = false; }} />
              <button type="button" onClick={() => setNonce((n) => n + 1)}
                className="mt-3 mx-auto flex items-center gap-1.5 text-sm font-semibold text-ink-soft hover:text-ink">
                <RotateCcw className="w-4 h-4" /> Replay from the envelope
              </button>
            </div>

            <div className="rounded-lg border border-airmail-line bg-white p-5 space-y-4">
              <h2 className="font-display text-lg font-bold">{live ? 'Update your live card' : 'Ready to send?'}</h2>
              {!card.published_at && <DurationPicker durations={durations} value={card.duration} onChange={(id) => update({ duration: id })} />}
              {charges.length > 0 ? (
                <ul className="text-sm space-y-1.5">
                  {charges.map((c) => (
                    <li key={c.code} className="flex justify-between gap-3"><span>{c.label}</span><span className="font-semibold">{c.tokens}</span></li>
                  ))}
                  <li className="flex justify-between gap-3 border-t border-airmail-line pt-2 font-bold"><span>Total</span><span>{total} tokens</span></li>
                </ul>
              ) : (
                <p className="text-sm text-ink-soft">{live ? 'Everything here is already paid for. Changes go live when you save.' : 'Nothing to pay.'}</p>
              )}
              <div className="flex items-center justify-between text-sm text-ink-soft">
                <span>You have</span> <TokenChip value={balance} />
              </div>
              {needMore && (
                <Notice tone="error">
                  You need {needMore.needed} tokens and have {needMore.balance}.{' '}
                  <Link to={`/wallet?from=${encodeURIComponent(`/cards/${slug}/edit`)}`} className="font-semibold underline">Buy tokens</Link>, then come back. Your card is saved.
                </Notice>
              )}
              {error && <Notice tone="error">{error}</Notice>}
              <Button className="w-full" size="lg" busy={publishing} onClick={publish}>
                {live ? (total > 0 ? `Pay ${total} and update` : 'Go to share page') : total > 0 ? `Publish for ${total} tokens` : 'Publish'}
              </Button>
              {live && <Link to={`/cards/${slug}/share`} className="block text-center text-sm font-semibold text-post hover:underline">Open share page</Link>}
              {card.published_at && timeLeft(card) && (
                <div className="border-t border-airmail-line pt-4 space-y-3">
                  <p className={`text-sm font-semibold ${timeLeft(card)!.expired ? 'text-stamp' : ''}`}>{timeLeft(card)!.expired ? 'This card has expired. ' : 'Open for '}{timeLeft(card)!.text.replace(/ left$/, '')}{timeLeft(card)!.expired ? '' : ' more'}</p>
                  <RenewCard card={card} onRenewed={(c) => setCard((cur) => (cur ? { ...cur, expires_at: c.expires_at, is_expired: c.is_expired, duration: c.duration } : cur))} />
                </div>
              )}
            </div>
          </div>
        </aside>
      </div>
    </div>
    </Paper>
    </NightPage>
  );
}
