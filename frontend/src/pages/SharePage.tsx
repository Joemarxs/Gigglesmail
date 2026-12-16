import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Check, Copy, Download, ExternalLink, Share2 } from 'lucide-react';
import { api } from '../lib/api';
import { useDocumentTitle } from '../lib/hooks';
import type { Card } from '../lib/types';
import { Button, Notice, Spinner } from '../components/ui';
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

/** Designs that greet each guest by name when the link ends in ?to=Name. */
const PERSONAL_DESIGNS = ['butterfly-letter', 'christmas-popup', 'christmas-airmail', 'wedding-suite', 'wedding-garden-gate'];

function parseGuests(text: string) {
  return text.split('\n').map((line) => line.trim()).filter(Boolean).slice(0, 300).map((line) => {
    const m = line.match(/^(.*?)[\s,;:|-]*(\+?[\d][\d\s()-]{6,})$/);
    const name = (m ? m[1] : line).trim().slice(0, 40);
    const digits = m ? m[2].replace(/\D/g, '') : '';
    return { name, phone: /^0\d{9}$/.test(digits) ? `254${digits.slice(1)}` : digits };   // 0712... becomes 254712...
  }).filter((g) => g.name);
}

/** One link per guest: the card opens with "Dear <name>". The list stays in this browser only. */
function GuestLinks({ card }: { card: Card }) {
  const key = `gm-guests-${card.slug}`;
  const [text, setText] = useState(() => { try { return localStorage.getItem(key) || ''; } catch { return ''; } });
  const [copied, setCopied] = useState('');
  const change = (v: string) => { setText(v); try { localStorage.setItem(key, v); } catch { /* private mode */ } };
  const guests = parseGuests(text);
  const linkFor = (name: string) => `${card.share_url}?to=${encodeURIComponent(name)}`;
  const xmas = card.template === 'christmas-popup' || card.template === 'christmas-airmail';
  const msg = (name: string) => `${xmas ? `Merry Christmas ${name}, a card for you:` : `Dear ${name}, an invitation for you:`}\n${linkFor(name)}`;
  const wa = (g: { name: string; phone: string }) => `https://wa.me/${g.phone}?text=${encodeURIComponent(msg(g.name))}`;
  const copy = async (name: string) => {
    try { await navigator.clipboard.writeText(linkFor(name)); setCopied(name); window.setTimeout(() => setCopied(''), 1600); } catch { window.prompt('Copy this link:', linkFor(name)); }
  };
  return (
    <Paper className="p-6 space-y-4 mt-8" tilt={0.2}>
      <h2 className="font-serif-elegant italic font-semibold text-3xl">{xmas ? 'Send to each person' : 'Send to each guest'}</h2>
      <p className="text-sm text-ink-soft leading-relaxed">{xmas ? 'Each person gets their own link, and the card opens with their name on it. Write one name per line,' : 'Each guest gets their own link, and the invitation opens with their name on it. Write one guest per line,'} with their WhatsApp number if you have it (country code first, like <span className="font-semibold">254712345678</span>).</p>
      <textarea value={text} onChange={(e) => change(e.target.value)} rows={5} spellCheck={false} aria-label={xmas ? 'Names' : 'Guest list'}
        placeholder={'Wanjiru Kamau, 254712345678\nOtieno Odhiambo, 254722000111\nAunt Grace'}
        className="w-full rounded-md border border-airmail-line bg-airmail-sheet px-3 py-2.5 text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-post/30" />
      {guests.length > 0 && (
        <ul className="divide-y divide-airmail-line rounded-md border border-airmail-line bg-white">
          {guests.map((g, i) => (
            <li key={`${g.name}-${i}`} className="flex flex-wrap items-center gap-2 px-3 py-2">
              <span className="w-full sm:w-auto sm:flex-1 min-w-0 text-sm font-semibold break-words">{g.name}</span>
              <button type="button" onClick={() => copy(g.name)} className="inline-flex items-center gap-1 h-9 px-3 rounded-md text-xs font-semibold border border-airmail-line text-ink-soft hover:text-ink">
                {copied === g.name ? <><Check className="w-3.5 h-3.5" /> Copied</> : <><Copy className="w-3.5 h-3.5" /> Link</>}
              </button>
              <a href={g.phone ? wa(g) : `https://wa.me/?text=${encodeURIComponent(msg(g.name))}`} target="_blank" rel="noopener noreferrer"
                className="inline-flex items-center h-9 px-3 rounded-md text-xs font-semibold bg-[#14213D] text-white hover:bg-[#0c1529]">
                {g.phone ? 'WhatsApp' : 'Choose in WhatsApp'}
              </a>
            </li>
          ))}
        </ul>
      )}
    </Paper>
  );
}


/** The QR as a clean square picture to send: flat paper colour edge to edge (no see-through corners) with an even margin around it. */
async function sharePicture(url: string, look: { shape: QrShape; ink: string; paper: string }): Promise<Blob> {
  const qr = await drawQr(url, look, 1200);
  const pad = 110, size = 1200 + pad * 2;
  const cv = document.createElement('canvas'); cv.width = size; cv.height = size;
  const g = cv.getContext('2d')!;
  g.fillStyle = look.paper; g.fillRect(0, 0, size, size);
  g.drawImage(qr, pad, pad);
  return canvasToBlob(cv);
}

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
  const shareArea = useRef<HTMLDivElement>(null);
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
  const qrPng = async () => sharePicture(card!.card_url, { shape: style.shape, ink: style.color, paper: style.background });

  /** Share: the phone's share sheet with the card's link and the QR picture. Where files can't be shared (most desktops) or the picture fails, it is just the link; with no share sheet at all, WhatsApp opens with the link. */
  const share = async () => {
    if (!card) return;
    const text = `${SHARE_TEXT}\n${card.share_url}`;
    if (navigator.share) {
      try {
        const file = new File([await qrPng()], `gigglesmail-${card.slug}.png`, { type: 'image/png' });
        if (navigator.canShare?.({ files: [file] })) {
          await navigator.share({ files: [file], text });
          return;
        }
      } catch (e) { if ((e as Error).name === 'AbortError') return; /* otherwise fall back to the link alone */ }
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

  // Always land on the Share button, not further down the page
  useEffect(() => {
    if (!card) return;
    const go = () => shareArea.current?.scrollIntoView({ block: 'center', behavior: 'auto' });
    go();
    const t = window.setTimeout(go, 350);   // once fonts and the picture have settled
    return () => window.clearTimeout(t);
  }, [card?.slug]); // eslint-disable-line react-hooks/exhaustive-deps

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
          <div ref={shareArea} className="flex flex-wrap gap-3 scroll-mt-24">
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
      {PERSONAL_DESIGNS.includes(card.template) && <GuestLinks card={card} />}
    </div>
    </NightPage>
  );
}
