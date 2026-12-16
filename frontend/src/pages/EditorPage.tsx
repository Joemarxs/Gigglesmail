import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Check, Loader2, RotateCcw, X } from 'lucide-react';
import { api, ApiError, chargeNote, shownPrice } from '../lib/api';
import { useDocumentTitle } from '../lib/hooks';
import type { Card, Checkout, MusicTrack } from '../lib/types';
import { Button, Field, Notice, Spinner, inputClass } from '../components/ui';
import { liveUntil, timeLeft } from '../lib/cardTime';
import { useCardPayment } from '../lib/useCardPayment';
import { PhoneFrame } from '../components/PhoneFrame';
import { FormRenderer } from '../editor/FormRenderer';
import { SoundPanel } from '../editor/SoundPanel';
import { NightPage, Paper } from '../components/Night';
import { getTemplate, withDefaults } from '../templates/registry';

type Tab = 'words' | 'sound';
type Draft = Card;
type SaveState = 'saved' | 'saving' | 'dirty' | 'error';

export default function EditorPage() {
  const { slug = '' } = useParams();
  const navigate = useNavigate();
  const [card, setCard] = useState<Draft | null>(null);
  const [tracks, setTracks] = useState<MusicTrack[]>([]);
  const [tab, setTab] = useState<Tab>('words');
  const [previewOpen, setPreviewOpen] = useState(false); // phones only: the preview is a full-screen sheet
  const [save, setSave] = useState<SaveState>('saved');
  const [error, setError] = useState<string | null>(null);
  const [publishing, setPublishing] = useState(false);
  const [nonce, setNonce] = useState(0);
  const [lengthId, setLengthId] = useState<number | null>(null);   // the length the person picked; null = the pre-selected one
  const iframe = useRef<HTMLIFrameElement>(null);
  const ready = useRef(false);
  const dirtyFields = useRef<Record<string, unknown>>({});
  const saveTimer = useRef<number>();
  useDocumentTitle(card ? `Editing ${card.title}` : 'Editor');

  useEffect(() => {
    Promise.all([
      api<Card>(`/cards/${slug}/`),
      api<MusicTrack[]>('/music/', { auth: false }),
    ])
      .then(([c, t]) => {
        setCard({ ...c, content: withDefaults(c.template, c.content) });
        setTracks(t);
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
      setCard((c) => (c ? { ...c, checkout: updated.checkout,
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
      'music_mode', 'music_youtube', 'music_volume', 'music_icon'];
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
  const paid = useCardPayment((paidSlug) => navigate(`/cards/${paidSlug}/share?new=1`));

  const chosenId = lengthId ?? card?.checkout.duration ?? null;
  const [method, setMethod] = useState<'mobile_money' | 'card'>('mobile_money');

  const publish = async () => {
    const payMethod = card?.checkout.methods?.includes(method) ? method : card?.checkout.methods?.[0];
    if (!card) return;
    setError(null);
    paid.setError(null);
    setPublishing(true);
    try {
      if (!(await flush())) return;
      await api<Card>(`/cards/${slug}/publish/`, { method: 'POST', body: { duration: chosenId ?? undefined } });
      navigate(`/cards/${slug}/share?new=1`);
    } catch (e) {
      if (e instanceof ApiError && e.status === 402) {
        setCard((c) => (c ? { ...c, checkout: e.data.checkout as Checkout } : c));
        await paid.pay(slug, chosenId, payMethod);        // opens Paystack; the card goes live once the payment is confirmed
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
  const base = card.checkout;
  const opt = base.options.find((o) => o.id === chosenId);
  const checkout = opt ? { ...base, price: opt.price, display_price: opt.display_price, required: opt.price > 0, lifetime_days: opt.days } : base;
  const methods = base.methods ?? ['card'];
  const payBy = methods.includes(method) ? method : methods[0];
  const feePct = base.card_fee_percent ?? 0;
  const fee = payBy === 'card' && feePct > 0 && checkout.required ? { amount: opt?.card_fee ?? base.card_fee ?? 0, shown: opt?.display_card_fee ?? base.display_card_fee ?? 0 } : null;
  const totalLabel = shownPrice({ price: checkout.price + (fee?.amount ?? 0), currency: checkout.currency, display_price: checkout.display_price + (fee?.shown ?? 0), display_currency: checkout.display_currency });
  const days = checkout.lifetime_days ?? 365;
  const lifetime = opt ? opt.label : days === 0 ? 'good' : days % 365 === 0 ? (days === 365 ? 'a year' : `${days / 365} years`) : days % 30 === 0 && days > 30 ? `${days / 30} months` : `${days} days`;
  const saveLabel = { saved: 'All changes saved', saving: 'Saving…', dirty: 'Unsaved changes', error: 'Not saved' }[save];

  return (
    <NightPage className="px-2 sm:px-6 py-6">
    {paid.status}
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

      <div className="grid lg:grid-cols-[minmax(0,1fr)_340px] gap-8 mt-6">
        <div>
          <div className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-4 rounded-lg border border-airmail-line bg-white p-5">
              <Field label="Card name" htmlFor="card-title" help="Only you see this, in My cards.">
                <input id="card-title" className={inputClass} maxLength={100} value={card.title} onChange={(e) => update({ title: e.target.value })} />
              </Field>
              <Field label="Design" htmlFor="card-design" help={`${shownPrice(card.template_detail)}. A card can't switch design once it is live.`}>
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
                onChange={(patch) => update(patch)} />
            )}
          </div>
        </div>

        <aside>
          <div className="lg:sticky lg:top-24 space-y-5">
            {/* Phones: edits, then this button, then the pay card. Desktop: the preview sits in the side column. */}
            <button type="button" onClick={() => setPreviewOpen(true)}
              className="lg:hidden w-full h-12 rounded-md border-2 border-dashed border-airmail-line bg-white/70 font-semibold text-ink hover:bg-white">
              Preview your card
            </button>
            <div className={previewOpen ? 'fixed inset-0 z-[60] overflow-y-auto bg-[#0b1020] px-4 py-5 lg:static lg:z-auto lg:overflow-visible lg:bg-transparent lg:p-0' : 'hidden lg:block'}
              role={previewOpen ? 'dialog' : undefined} aria-modal={previewOpen || undefined} aria-label="Card preview">
              <button type="button" onClick={() => setPreviewOpen(false)}
                className="lg:hidden mb-4 inline-flex items-center gap-1.5 rounded-md bg-white px-4 h-11 text-sm font-semibold text-ink">
                <X className="w-4 h-4" /> Back to editing
              </button>
              <PhoneFrame ref={iframe} src="/preview-frame" title="Live preview of your card" className="max-w-[300px] mx-auto"
                onLoad={() => { ready.current = false; }} />
              <button type="button" onClick={() => setNonce((n) => n + 1)}
                className="mt-3 mx-auto flex items-center gap-1.5 text-sm font-semibold text-white/80 lg:text-ink-soft hover:text-white lg:hover:text-ink">
                <RotateCcw className="w-4 h-4" /> Replay from the envelope
              </button>
            </div>

            <div className="rounded-lg border border-airmail-line bg-white p-5 space-y-4">
              <h2 className="font-display text-lg font-bold">{live && !checkout.required ? 'Update your live card' : checkout.renewal ? 'Bring your card back' : 'Ready to send?'}</h2>
              {base.options.length > 1 && (!live || base.renewal) && (
                <fieldset>
                  <legend className="text-sm font-semibold mb-2">How long should it stay open?</legend>
                  <div className="grid grid-cols-2 gap-2">
                    {base.options.map((o) => (
                      <label key={o.id} className={`cursor-pointer rounded-md border px-3 py-2 text-sm ${chosenId === o.id ? 'border-post bg-stamp-tint' : 'border-airmail-line hover:border-ink-faint'}`}>
                        <input type="radio" name="card-length" className="sr-only" checked={chosenId === o.id} onChange={() => setLengthId(o.id)} />
                        <span className="block font-semibold">{o.label}</span>
                        <span className="block text-ink-soft">{o.extra === 0 ? 'Included' : `+ ${shownPrice({ price: o.extra, currency: 'KES', display_price: o.display_extra, display_currency: base.display_currency })}`}</span>
                      </label>
                    ))}
                  </div>
                </fieldset>
              )}
              {checkout.required ? (
                <div className="text-sm space-y-1.5">
                  <div className="flex justify-between gap-3 font-bold text-base"><span>{checkout.free ? `${opt?.label ?? "Longer stay"} (first card free)` : card.template_detail.name}</span><span>{shownPrice({ price: checkout.price, currency: checkout.currency, display_price: checkout.display_price, display_currency: checkout.display_currency })}</span></div>
                  <p className="text-ink-soft">{checkout.renewal ? 'Pay again to open this card for another ' : 'You pay once. Your voice note and music are included, and the card stays open for '}{lifetime}, then the link stops working.</p>
                  {methods.length > 1 && (
                    <fieldset className="pt-1">
                      <legend className="text-sm font-semibold mb-2">How will you pay?</legend>
                      <div className="grid grid-cols-2 gap-2">
                        {methods.map((m) => (
                          <label key={m} className={`cursor-pointer rounded-md border px-3 py-2 text-sm ${payBy === m ? 'border-post bg-stamp-tint' : 'border-airmail-line hover:border-ink-faint'}`}>
                            <input type="radio" name="pay-method" className="sr-only" checked={payBy === m} onChange={() => setMethod(m)} />
                            <span className="block font-semibold">{m === 'card' ? 'Card' : 'M-Pesa'}</span>
                          </label>
                        ))}
                      </div>
                    </fieldset>
                  )}
                  {fee && (
                    <div className="flex justify-between gap-3 text-ink-soft"><span>Card processing fee</span><span>{shownPrice({ price: fee.amount, currency: checkout.currency, display_price: fee.shown, display_currency: checkout.display_currency })}</span></div>
                  )}
                  {fee && <div className="flex justify-between gap-3 font-bold text-base border-t border-airmail-line pt-1.5"><span>Total</span><span>{totalLabel}</span></div>}
                  {chargeNote({ price: checkout.price, currency: checkout.currency, display_currency: checkout.display_currency }) && (
                    <p className="text-xs text-ink-faint">{chargeNote({ price: checkout.price, currency: checkout.currency, display_currency: checkout.display_currency })} at checkout.</p>
                  )}
                </div>
              ) : checkout.free && !live ? (
                <p className="text-sm text-ink-soft">This one is free. It stays open for {lifetime}.</p>
              ) : (
                <p className="text-sm text-ink-soft">{live ? `Everything here is paid for.${card.expires_at ? ` Open until ${liveUntil(card)}.` : ''} Changes go live when you save.` : 'Nothing to pay.'}</p>
              )}
              {(error || paid.error) && <Notice tone="error">{error || paid.error}</Notice>}
              <Button className="w-full" size="lg" busy={publishing || paid.busy} onClick={publish}>
                {checkout.required ? `Pay ${totalLabel} and send` : live ? 'Go to share page' : checkout.free ? 'Send for free' : 'Publish'}
              </Button>
              {live && <Link to={`/cards/${slug}/share`} className="block text-center text-sm font-semibold text-post hover:underline">Open share page</Link>}
              {card.published_at && timeLeft(card) && !timeLeft(card)!.expired && (
                <p className="border-t border-airmail-line pt-4 text-sm font-semibold">Open for {timeLeft(card)!.text.replace(/ left$/, '')} more</p>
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
