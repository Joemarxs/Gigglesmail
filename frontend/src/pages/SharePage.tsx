import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import QRCodeStyling from 'qr-code-styling';
import { Check, Copy, Download, ExternalLink, Share2 } from 'lucide-react';
import { api } from '../lib/api';
import { useDocumentTitle } from '../lib/hooks';
import type { Card, QrStyle } from '../lib/types';
import { Button, ButtonLink, Notice, Spinner } from '../components/ui';
import { QR_FRAMES, frameFor } from '../lib/qrFrames';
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
const DOT_STYLES: { value: NonNullable<QrStyle['dots']>; label: string }[] = [
  { value: 'rounded', label: 'Rounded' },
  { value: 'dots', label: 'Dots' },
  { value: 'classy', label: 'Classy' },
  { value: 'square', label: 'Square' },
];

/** The envelope-and-seal mark, tinted to the chosen ink, embedded in the middle of the QR code. */
function logoDataUri(ink: string, paper: string) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="${paper}"/><rect x="10" y="18" width="44" height="30" rx="4" fill="${paper}" stroke="${ink}" stroke-width="4"/><path d="M12 21 32 36 52 21" fill="none" stroke="${ink}" stroke-width="4" stroke-linejoin="round"/><path d="M32 44c-7-5-9-8-9-11a4.5 4.5 0 0 1 9-1.5 4.5 4.5 0 0 1 9 1.5c0 3-2 6-9 11z" fill="#C8102E"/></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

function buildOptions(url: string, style: Required<QrStyle>, size: number, onPhoto = false) {
  return {
    width: size,
    height: size,
    type: 'canvas' as const,
    data: url,
    margin: 14,
    qrOptions: { errorCorrectionLevel: 'H' as const },
    image: logoDataUri(style.color, onPhoto ? '#FFFFFF' : style.background),
    imageOptions: { crossOrigin: 'anonymous', margin: 6, imageSize: 0.26, hideBackgroundDots: true },
    dotsOptions: { color: style.color, type: style.dots },
    cornersSquareOptions: { color: style.color, type: style.dots === 'square' ? ('square' as const) : ('extra-rounded' as const) },
    cornersDotOptions: { color: '#C8102E', type: style.dots === 'square' ? ('square' as const) : ('dot' as const) },
    backgroundOptions: { color: onPhoto ? 'transparent' : style.background },
  };
}

const loadImg = (src: string) => new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });

const SHARE_TEXT = 'A card for you';

export default function SharePage() {
  const { slug = '' } = useParams();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [card, setCard] = useState<Card | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [style, setStyle] = useState<Required<QrStyle>>({ color: '#14213D', background: '#FFFFFF', dots: 'rounded', frame: 'none' });
  const box = useRef<HTMLDivElement>(null);
  const qr = useRef<QRCodeStyling | null>(null);
  const saveTimer = useRef<number>();
  useDocumentTitle('Share your card');

  useEffect(() => {
    api<Card>(`/cards/${slug}/`)
      .then((c) => {
        if (c.status !== 'published') { navigate(`/cards/${slug}/edit`, { replace: true }); return; }
        setCard(c);
        setStyle({ color: c.qr_style.color || '#14213D', background: c.qr_style.background || '#FFFFFF', dots: c.qr_style.dots || 'rounded', frame: c.qr_style.frame || 'none' });
      })
      .catch((e) => setError(e.message));
  }, [slug, navigate]);

  // Draw / redraw the QR code
  useEffect(() => {
    if (!card || !box.current) return;
    const options = buildOptions(card.card_url, style, 420, !!frameFor(style.frame).src);
    if (!qr.current) {
      qr.current = new QRCodeStyling(options);
      qr.current.append(box.current);
    } else {
      qr.current.update(options);
    }
  }, [card, style]);

  const changeStyle = (patch: Partial<Required<QrStyle>>) => {
    const next = { ...style, ...patch };
    setStyle(next);
    window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => {
      api(`/cards/${slug}/`, { method: 'PATCH', body: { qr_style: next } }).catch(() => {});
    }, 700);
  };

  /** The QR picture as a PNG: framed if a frame is chosen, otherwise the plain code. */
  const qrPng = async (mime: 'image/png' | 'image/jpeg' = 'image/png'): Promise<Blob> => {
    const frame = frameFor(style.frame);
    if (frame.src) {
      const W = 1600, H = Math.round(W / frame.aspect), qs = Math.round(frame.qr.w * W);
      const qrBlob = (await new QRCodeStyling({ ...buildOptions(card!.card_url, style, qs, true), type: 'canvas' }).getRawData('png')) as Blob;
      const [art, code] = await Promise.all([loadImg(frame.src), createImageBitmap(qrBlob)]);
      const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
      const g = cv.getContext('2d')!;
      g.drawImage(art, 0, 0, W, H);
      // printed on the paper: the ink multiplies into the photo, so grain, light and shadow show through
      g.globalCompositeOperation = 'multiply';
      g.globalAlpha = 0.93;
      g.filter = 'blur(0.7px)';
      g.drawImage(code, Math.round(frame.qr.x * W), Math.round(frame.qr.y * H), qs, qs);
      return await new Promise<Blob>((ok, no) => cv.toBlob((b) => (b ? ok(b) : no(new Error('No image'))), mime, 0.9));
    }
    return (await new QRCodeStyling({ ...buildOptions(card!.card_url, style, 1000), type: 'canvas' }).getRawData('png')) as Blob;
  };

  /** Share: the phone's share sheet with just the words and the link. Where there is none (most desktops), WhatsApp opens with the same words. */
  const share = async () => {
    if (!card) return;
    if (navigator.share) {
      try { await navigator.share({ text: SHARE_TEXT, url: card.share_url }); } catch { /* closed without sending */ }
      return;
    }
    window.open(`https://wa.me/?text=${encodeURIComponent(`${SHARE_TEXT} ${card.share_url}`)}`, '_blank', 'noopener');
  };

  const download = async (ext: 'png' | 'svg') => {
    if (!card) return;
    if (ext === 'png') {
      const blob = await qrPng();
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `gigglesmail-${card.slug}.png`; a.click();
      return;
    }
    const big = new QRCodeStyling({ ...buildOptions(card.card_url, style, 1000), type: ext === 'svg' ? 'svg' : 'canvas' });
    await big.download({ name: `gigglesmail-${card.slug}`, extension: ext });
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

  const frame = frameFor(style.frame);

  return (
    <NightPage>
    <Backdrop src="/landing/bg-pigeon.webp" pos="center 30%" className="h-[300px]" dim={0.6} />
    <div className="relative max-w-5xl mx-auto px-4 sm:px-6 py-12">
      {params.get('new') && (
        <div className="mb-8"><Notice tone="success">Your card is live. Send it to {card.recipient_name || 'them'} below.</Notice></div>
      )}
      <PageTitle title={`Send “${card.title}”`} note={`opened ${card.views} ${card.views === 1 ? 'time' : 'times'} so far`} />

      <div className="grid md:grid-cols-2 gap-8 mt-10 items-start">
        <Paper className="relative p-6 space-y-5" tilt={-0.4}>
          <img src="/landing/wax.webp" alt="" aria-hidden className="absolute -top-8 -right-4 w-24 object-contain rotate-12 drop-shadow-[0_8px_8px_rgba(0,0,0,.4)] pointer-events-none" />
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
            <div className="relative w-full max-w-[400px]" style={{ aspectRatio: frame.src ? String(frame.aspect) : undefined }}>
              {frame.src && <img src={frame.src} alt="" className="absolute inset-0 w-full h-full" draggable={false} />}
              <div ref={box} aria-label="QR code for your card"
                className={`[&>canvas]:block [&>canvas]:w-full [&>canvas]:h-auto ${frame.src ? 'absolute mix-blend-multiply opacity-[.93] blur-[.5px]' : 'rounded-md overflow-hidden border border-airmail-line'}`}
                style={frame.src ? { left: `${frame.qr.x * 100}%`, top: `${frame.qr.y * 100}%`, width: `${frame.qr.w * 100}%` } : undefined} />
            </div>
          </div>
          <fieldset>
            <legend className="text-sm font-semibold mb-2">Frame</legend>
            <div className="flex flex-wrap gap-2">
              {QR_FRAMES.map((f) => (
                <button key={f.key} type="button" onClick={() => changeStyle({ frame: f.key })} aria-pressed={style.frame === f.key}
                  className={`h-9 px-3 rounded-md text-sm font-semibold border ${style.frame === f.key ? 'bg-ink text-white border-ink' : 'border-airmail-line text-ink-soft hover:text-ink'}`}>
                  {f.label}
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
          {!frame.src && (          <fieldset>
              <legend className="text-sm font-semibold mb-2">Paper</legend>
              <div className="flex flex-wrap gap-2">
                {PAPER_SWATCHES.map((s) => (
                  <button key={s.value} type="button" onClick={() => changeStyle({ background: s.value })} aria-label={s.name} aria-pressed={style.background === s.value}
                    className={`w-9 h-9 rounded-full border-2 ${style.background === s.value ? 'border-post ring-2 ring-post/30' : 'border-airmail-line'}`} style={{ background: s.value }} />
                ))}
              </div>
            </fieldset>)}
          <fieldset>
            <legend className="text-sm font-semibold mb-2">Pattern</legend>
            <div className="flex flex-wrap gap-2">
              {DOT_STYLES.map((d) => (
                <button key={d.value} type="button" onClick={() => changeStyle({ dots: d.value })} aria-pressed={style.dots === d.value}
                  className={`h-9 px-3 rounded-md text-sm font-semibold border ${style.dots === d.value ? 'bg-ink text-white border-ink' : 'border-airmail-line text-ink-soft hover:text-ink'}`}>
                  {d.label}
                </button>
              ))}
            </div>
          </fieldset>
          <div className="flex flex-wrap gap-3">
            <Button onClick={() => download('png')}><Download className="w-4 h-4" /> Download PNG</Button>
            {!frame.src && <Button variant="outline" onClick={() => download('svg')}>Download SVG</Button>}
          </div>
          <p className="text-xs text-ink-faint">PNG for WhatsApp and screens. SVG stays sharp at any print size, so use it for invitations and posters.</p>
        </Paper>
      </div>
    </div>
    </NightPage>
  );
}
