import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Check, Copy, Download, ExternalLink, Share2 } from 'lucide-react';
import { api } from '../lib/api';
import { useDocumentTitle } from '../lib/hooks';
import type { Card, QrStyle } from '../lib/types';
import { Button, ButtonLink, Notice, Spinner } from '../components/ui';
import { canvasToBlob, drawQr, type QrShape } from '../lib/qrArt';
import { Backdrop, NightPage, Paper, PageTitle } from '../components/Night';

const INK_SWATCHES = [
  { name: 'Navy', value: '#14213D' },
  { name: 'Stamp red', value: '#C8102E' },
  { name: 'Wine', value: '#722F37' },
  { name: 'Forest', value: '#1F5D3A' },
  { name: 'Plum', value: '#5B2A86' },
  { name: 'Black', value: '#111111' },
];
const PAPER_SWATCHES = [
  { name: 'White', value: '#FFFFFF' },
  { name: 'Cream', value: '#FFF8EC' },
  { name: 'Blush', value: '#FFF0F5' },
  { name: 'Mist', value: '#E9EEF6' },
];
const SHAPES: { value: QrShape; label: string }[] = [
  { value: 'heart', label: 'Heart' },
  { value: 'square', label: 'Square' },
];

const SHARE_TEXT = 'A card for you';

export default function SharePage() {
  const { slug = '' } = useParams();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [card, setCard] = useState<Card | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [style, setStyle] = useState<{ color: string; background: string; shape: QrShape }>({ color: '#14213D', background: '#FFFFFF', shape: 'square' });
  const box = useRef<HTMLDivElement>(null);
  const saveTimer = useRef<number>();
  useDocumentTitle('Share your card');

  useEffect(() => {
    api<Card>(`/cards/${slug}/`)
      .then((c) => {
        if (c.status !== 'published') { navigate(`/cards/${slug}/edit`, { replace: true }); return; }
        setCard(c);
        setStyle({ color: c.qr_style.color || '#14213D', background: c.qr_style.background || '#FFFFFF', shape: c.qr_style.shape === 'heart' ? 'heart' : 'square' });
      })
      .catch((e) => setError(e.message));
  }, [slug, navigate]);

  // Draw / redraw the QR code
  useEffect(() => {
    if (!card || !box.current) return;
    let current = true;
    drawQr(card.card_url, { shape: style.shape, ink: style.color, paper: style.background }, 760).then((cv) => {
      if (!current || !box.current) return;
      cv.className = 'block w-full h-auto';
      box.current.replaceChildren(cv);
    }).catch(() => {});
    return () => { current = false; };
  }, [card, style]);

  const changeStyle = (patch: Partial<typeof style>) => {
    const next = { ...style, ...patch };
    setStyle(next);
    window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => {
      api(`/cards/${slug}/`, { method: 'PATCH', body: { qr_style: next } }).catch(() => {});
    }, 700);
  };

  /** The QR picture as a PNG, big enough to print. */
  const qrPng = async () => canvasToBlob(await drawQr(card!.card_url, { shape: style.shape, ink: style.color, paper: style.background }, 2000));

  /** Share: the phone's share sheet with just the words and the link. Where there is none (most desktops), WhatsApp opens with the same words. */
  const share = async () => {
    if (!card) return;
    if (navigator.share) {
      try { await navigator.share({ text: SHARE_TEXT, url: card.share_url }); } catch { /* closed without sending */ }
      return;
    }
    window.open(`https://wa.me/?text=${encodeURIComponent(`${SHARE_TEXT} ${card.share_url}`)}`, '_blank', 'noopener');
  };

  const download = async () => {
    if (!card) return;
    const blob = await qrPng();
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `gigglesmail-${card.slug}.png`; a.click();
  };

  const copy = async () => {
    if (!card) return;
    try {
      await navigator.clipboard.writeText(card.share_url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt('Copy this link:', card.share_url);
    }
  };

  if (error) return <NightPage><div className="max-w-md mx-auto px-6 py-20"><Paper className="p-5"><Notice tone="error">{error}</Notice></Paper></div></NightPage>;
  if (!card) return <NightPage><Spinner /></NightPage>;

  return (
    <NightPage>
    <Backdrop src="/landing/bg-pigeon.webp" pos="center 30%" className="h-[300px]" dim={0.6} />
    <div className="relative max-w-5xl mx-auto px-4 sm:px-6 py-12 overflow-x-clip">
      {params.get('new') && (
        <div className="mb-8"><Notice tone="success">Your card is live. Send it to {card.recipient_name || 'them'} below.</Notice></div>
      )}
      <PageTitle title={`Send “${card.title}”`} note={`opened ${card.views} ${card.views === 1 ? 'time' : 'times'} so far`} />

      <div className="grid grid-cols-[minmax(0,1fr)] md:grid-cols-2 gap-8 mt-10 items-start">
        <Paper className="relative p-6 space-y-5" tilt={-0.4}>
          <img src="/landing/wax.webp" alt="" aria-hidden className="absolute -top-8 right-0 w-24 object-contain rotate-12 drop-shadow-[0_8px_8px_rgba(0,0,0,.4)] pointer-events-none" />
          <h2 className="font-serif-elegant italic font-semibold text-3xl">Link</h2>
          <div className="flex items-center gap-2 rounded-md border border-airmail-line bg-airmail-sheet pl-3 pr-1 h-12">
            <span className="flex-1 truncate text-sm font-medium" title={card.share_url}>{card.share_url.replace(/^https?:\/\//, '')}</span>
            <Button variant="ink" size="sm" onClick={copy}>{copied ? <><Check className="w-4 h-4" /> Copied</> : <><Copy className="w-4 h-4" /> Copy</>}</Button>
          </div>
          <div className="flex flex-wrap gap-3">
            <button type="button" onClick={share}
              className="inline-flex items-center gap-2 h-11 px-6 rounded-md bg-[#14213D] text-white font-semibold hover:bg-[#0c1529]">
              <Share2 className="w-4 h-4" /> Share
            </button>
            <a href={card.card_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 h-11 px-4 text-sm font-semibold text-post hover:underline">
              <ExternalLink className="w-4 h-4" /> Open as they will
            </a>
          </div>
          <p className="text-xs text-ink-faint leading-relaxed">
            Anyone with the link can open the card, so only send it to the people it is for. The music starts when they tap the envelope.
          </p>
          <div className="pt-2 border-t border-airmail-line flex flex-wrap gap-4 text-sm font-semibold">
            <Link to={`/cards/${slug}/edit`} className="text-post hover:underline">Edit this card</Link>
            <Link to="/cards" className="text-ink-soft hover:text-ink">All my cards</Link>
          </div>
        </Paper>

        <Paper className="p-6 space-y-5" tilt={0.4}>
          <h2 className="font-serif-elegant italic font-semibold text-3xl">QR code</h2>
          <div className="flex justify-center">
            <div ref={box} aria-label="QR code for your card" className="w-full max-w-[400px] min-h-[200px]" />
          </div>
          <fieldset>
            <legend className="text-sm font-semibold mb-2">Shape</legend>
            <div className="flex flex-wrap gap-2">
              {SHAPES.map((o) => (
                <button key={o.value} type="button" onClick={() => changeStyle({ shape: o.value })} aria-pressed={style.shape === o.value}
                  className={`h-9 px-4 rounded-md text-sm font-semibold border ${style.shape === o.value ? 'bg-ink text-white border-ink' : 'border-airmail-line text-ink-soft hover:text-ink'}`}>
                  {o.label}
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend className="text-sm font-semibold mb-2">Ink</legend>
            <div className="flex flex-wrap gap-2">
              {INK_SWATCHES.map((s) => (
                <button key={s.value} type="button" onClick={() => changeStyle({ color: s.value })} aria-label={s.name} aria-pressed={style.color === s.value}
                  className={`w-9 h-9 rounded-full border-2 ${style.color === s.value ? 'border-post ring-2 ring-post/30' : 'border-white shadow'}`} style={{ background: s.value }} />
              ))}
            </div>
          </fieldset>
          <fieldset>
              <legend className="text-sm font-semibold mb-2">Paper</legend>
              <div className="flex flex-wrap gap-2">
                {PAPER_SWATCHES.map((s) => (
                  <button key={s.value} type="button" onClick={() => changeStyle({ background: s.value })} aria-label={s.name} aria-pressed={style.background === s.value}
                    className={`w-9 h-9 rounded-full border-2 ${style.background === s.value ? 'border-post ring-2 ring-post/30' : 'border-airmail-line'}`} style={{ background: s.value }} />
                ))}
              </div>
            </fieldset>
          <div className="flex flex-wrap gap-3">
            <Button onClick={download}><Download className="w-4 h-4" /> Download PNG</Button>
          </div>
          <p className="text-xs text-ink-faint">A high-resolution PNG: good for WhatsApp and screens, and sharp enough to print on invitations.</p>
        </Paper>
      </div>
    </div>
    </NightPage>
  );
}
