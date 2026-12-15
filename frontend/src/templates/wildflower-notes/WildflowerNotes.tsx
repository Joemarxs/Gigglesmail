import { useMemo, useState } from 'react';
import { sfx } from '../shared/sfx';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, X } from 'lucide-react';
import { AudioDock, useCardAudio } from '../shared/audio';
import { RichText } from '../shared/RichText';
import { FlowerDefs, FlowerShapes, type FlowerKind, type PaletteKey } from '../shared/flowers';
import type { WildflowerNotesContent } from './content';

const PALETTES: PaletteKey[] = ['blush', 'sunset', 'lavender', 'sage'];
const KINDS: FlowerKind[] = ['rose', 'peony', 'daisy', 'tulip', 'lily'];
const BG: Record<PaletteKey, string> = {
  blush: 'linear-gradient(180deg,#FFF1F3 0%,#FCE0E6 60%,#F8D2DB 100%)',
  sunset: 'linear-gradient(180deg,#FFF4E4 0%,#FFE1C8 60%,#FFCFB4 100%)',
  lavender: 'linear-gradient(180deg,#F8F2FF 0%,#E9DDF8 60%,#DCCBF2 100%)',
  sage: 'linear-gradient(180deg,#F6F8EF 0%,#E4EBD6 60%,#D3DEC0 100%)',
};
const PETAL: Record<PaletteKey, string> = { blush: '#F4A6B7', sunset: '#FFB48A', lavender: '#C9B2F0', sage: '#C5D5A8' };
const INK: Record<PaletteKey, string> = { blush: '#8F3050', sunset: '#8A3E22', lavender: '#5E3F9A', sage: '#3F5A3C' };

/** Flower positions on a 300 x 420 canvas, in the order they are used (first = centre of the bunch). */
const SLOTS = [
  { x: 150, y: 118, s: 1.45 }, { x: 78, y: 168, s: 1.15 }, { x: 224, y: 164, s: 1.2 },
  { x: 150, y: 214, s: 1.05 }, { x: 52, y: 250, s: 0.9 }, { x: 250, y: 246, s: 0.95 }, { x: 150, y: 56, s: 0.9 },
];

function Wrap({ palette }: { palette: PaletteKey }) {
  return (
    <g>
      <path d="M58 318 L150 282 L242 318 L200 414 L100 414Z" fill="#DDBE92" stroke="#B8926A" strokeWidth="1.2" />
      <path d="M58 318 L150 346 L242 318 L150 282Z" fill="#EBD3AC" stroke="#B8926A" strokeWidth="1" />
      <g transform="translate(150 350)">
        <path d="M0 0 C-34 -20 -44 6 -14 12Z M0 0 C34 -20 44 6 14 12Z" fill={INK[palette]} opacity=".85" />
        <circle r="6.5" fill={INK[palette]} />
        <path d="M-4 10 L-18 38 M4 10 L18 38" stroke={INK[palette]} strokeWidth="5" strokeLinecap="round" />
      </g>
    </g>
  );
}

export default function WildflowerNotes({ content }: { content: WildflowerNotesContent }) {
  const palette = (PALETTES.includes(content.palette as PaletteKey) ? content.palette : 'sunset') as PaletteKey;
  const audio = useCardAudio();
  const flowers = (content.flowers || []).slice(0, SLOTS.length);
  const [wrapped, setWrapped] = useState(true);
  const [open, setOpen] = useState<number | null>(null);
  const [read, setRead] = useState<Set<number>>(new Set());
  const [finale, setFinale] = useState(false);
  const allRead = flowers.length > 0 && read.size >= flowers.length;
  const ink = INK[palette];
  const petals = useMemo(() => Array.from({ length: 12 }, (_, i) => ({ x: (i * 83) % 100, d: (i * 1.3) % 7, dur: 9 + (i % 5) * 2, s: 9 + (i % 4) * 4 })), []);

  const unwrap = () => { if (!wrapped) return; setWrapped(false); audio.start(); sfx.pop(); window.setTimeout(() => sfx.chime(), 200); };
  const openNote = (i: number) => { sfx.chime(); setOpen(i); setRead((r) => new Set(r).add(i)); };

  return (
    <div className="tpl-wildflower relative w-full min-h-screen min-h-[100dvh] overflow-hidden flex flex-col items-center" style={{ background: BG[palette], color: ink }}>
      <FlowerDefs />
      {petals.map((p, i) => (
        <motion.span key={i} aria-hidden className="absolute -top-6 rounded-[60%_40%_60%_40%] opacity-80" style={{ left: `${p.x}%`, width: p.s, height: p.s * 1.25, background: PETAL[palette] }}
          animate={{ y: ['0vh', '108vh'], x: [0, 20, -16, 8], rotate: [0, 200, 400] }} transition={{ duration: p.dur, delay: p.d, repeat: Infinity, ease: 'linear' }} />
      ))}

      <header className="relative z-10 text-center pt-10 px-6">
        <p className="font-hand text-2xl opacity-80">for {content.recipient}</p>
        <h1 className="font-['Great_Vibes'] text-5xl sm:text-6xl leading-none mt-1">{content.title}</h1>
        <AnimatePresence mode="wait">
          <motion.p key={wrapped ? 'w' : 'h'} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="mt-3 text-sm font-semibold opacity-75" role="status">
            {wrapped ? '' : allRead ? 'You read them all ♡' : `${read.size} of ${flowers.length} read. ${content.tapHint}`}
          </motion.p>
        </AnimatePresence>
      </header>

      <div className="relative z-10 flex-1 grid place-items-center w-full px-4">
        <div onClick={unwrap} onKeyDown={(e) => { if (wrapped && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); unwrap(); } }}
          role={wrapped ? 'button' : undefined} tabIndex={wrapped ? 0 : undefined} aria-label={wrapped ? 'Unwrap the bouquet' : undefined}
          className={`relative w-full max-w-[340px] ${wrapped ? 'cursor-pointer' : ''}`}>
          <svg viewBox="0 0 300 420" className="w-full h-auto overflow-visible">
            {/* stems */}
            <g>
              {flowers.map((_, i) => {
                const s = SLOTS[i];
                return <motion.path key={i} d={`M150 340 Q${(150 + s.x) / 2} ${(340 + s.y) / 2 + 24} ${s.x} ${s.y}`} stroke="#6E9468" strokeWidth="4" fill="none" strokeLinecap="round"
                  {...({ initial: { pathLength: 0 }, animate: { pathLength: wrapped ? 0.15 : 1 } } as object)} transition={{ duration: 0.9, delay: wrapped ? 0 : i * 0.12 }} />;
              })}
            </g>
            {[[70, 214, -58], [232, 208, 54], [104, 262, -30], [198, 264, 30]].map(([x, y, r], i) => (
              <motion.g key={i} initial={false} animate={{ scale: wrapped ? 0.3 : 1, opacity: wrapped ? 0 : 1 }} transition={{ duration: 0.6, delay: 0.3 }} style={{ transformBox: 'fill-box', transformOrigin: 'bottom' }}>
                <g transform={`translate(${x} ${y}) rotate(${r}) scale(1.05)`}>
                  <path d="M0 8 C-24 -10 -16 -38 0 -48 C16 -38 24 -10 0 8Z" fill={i % 2 ? '#8FB08A' : '#7FA37C'} stroke="#4E7350" strokeOpacity=".35" strokeWidth=".8" />
                  <path d="M0 6 L0 -42" stroke="#4E7350" strokeOpacity=".45" strokeWidth=".9" />
                </g>
              </motion.g>
            ))}
            {flowers.map((f, i) => {
              const s = SLOTS[i];
              const kind = (KINDS.includes(f.flower as FlowerKind) ? f.flower : KINDS[i % KINDS.length]) as FlowerKind;
              const done = read.has(i);
              return (
                <motion.g key={i} style={{ transformBox: 'fill-box', transformOrigin: 'center', cursor: wrapped ? 'default' : 'pointer' }}
                  initial={false} animate={wrapped ? { scale: 0.1, opacity: 0 } : { scale: 1, opacity: 1, rotate: [0, i % 2 ? 4 : -4, 0] }}
                  transition={{ delay: wrapped ? 0 : 0.35 + i * 0.18, type: 'spring', stiffness: 110, damping: 10, rotate: { duration: 4, repeat: Infinity, delay: i * 0.4 } }}
                  whileHover={wrapped ? undefined : { scale: 1.12 }} whileTap={wrapped ? undefined : { scale: 0.94 }}
                  onClick={(e) => { if (wrapped) return; e.stopPropagation(); openNote(i); }}
                  role="button" tabIndex={wrapped ? -1 : 0} aria-label={`Flower ${i + 1}: ${f.title}`}
                  onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openNote(i); } }}>
                  <g transform={`translate(${s.x} ${s.y}) scale(${s.s})`}>
                    <circle r="30" fill="transparent" />
                    <FlowerShapes kind={kind} palette={palette} />
                    {!done && <circle r="7" cx="0" cy="0" fill="#fff" fillOpacity=".85"><animate attributeName="r" values="5;9;5" dur="2.2s" repeatCount="indefinite" /></circle>}
                    {done && <g><circle r="8" fill={ink} /><path d="M-3.5 0 L-1 3 L4 -3" stroke="#fff" strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round" /></g>}
                  </g>
                </motion.g>
              );
            })}
            <Wrap palette={palette} />
            {/* the paper wrapped over the flowers until tapped */}
            <motion.g initial={false} animate={wrapped ? { opacity: 1, y: 0 } : { opacity: 0, y: 60 }} transition={{ duration: 0.7 }} style={{ pointerEvents: 'none' }}>
              <path d="M70 140 L150 84 L230 140 L206 330 L94 330Z" fill="#E6C89C" stroke="#B8926A" strokeWidth="1.2" />
              <path d="M150 84 L150 330" stroke="#B8926A" strokeOpacity=".4" />
              <path d="M70 140 L150 200 L230 140" fill="#F0DAB6" stroke="#B8926A" strokeWidth="1" />
            </motion.g>
          </svg>
          {wrapped && <motion.span className="absolute left-0 right-0 bottom-2 font-['Great_Vibes'] text-3xl" animate={{ opacity: [0.5, 1, 0.5] }} transition={{ duration: 2, repeat: Infinity }}>{content.wrapHint || 'tap to unwrap'}</motion.span>}
        </div>
      </div>

      <div className="relative z-10 h-24 grid place-items-center">
        {allRead && !finale && (
          <motion.button type="button" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} onClick={() => setFinale(true)}
            className="rounded-full px-7 py-3 font-semibold text-white shadow-lg" style={{ background: ink }}>{content.finalButton || 'One more thing'}</motion.button>
        )}
      </div>

      {/* a note */}
      <AnimatePresence>
        {open !== null && flowers[open] && (
          <motion.div className="fixed inset-0 z-40 grid place-items-end sm:place-items-center bg-black/25 p-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(null)}>
            <motion.div role="dialog" aria-label={flowers[open].title} onClick={(e) => e.stopPropagation()}
              initial={{ y: 80, rotate: -3, opacity: 0 }} animate={{ y: 0, rotate: -1, opacity: 1 }} exit={{ y: 60, opacity: 0 }} transition={{ type: 'spring', stiffness: 200, damping: 20 }}
              className="relative w-full max-w-sm bg-[#FFFDF8] rounded-md px-7 py-8 shadow-2xl border border-[#EADFCB]">
              <span className="absolute -top-3 left-1/2 -translate-x-1/2 w-20 h-5 bg-white/60 border border-black/5 rotate-[-3deg]" aria-hidden />
              <button type="button" onClick={() => setOpen(null)} aria-label="Close note" className="absolute top-3 right-3 p-1.5 rounded-full hover:bg-black/5"><X className="w-4 h-4" /></button>
              <p className="font-['Great_Vibes'] text-4xl" style={{ color: ink }}>{flowers[open].title}</p>
              <p className="font-['Cormorant_Garamond'] text-[22px] leading-snug text-[#4A3B34] mt-3"><RichText text={flowers[open].note} /></p>
              <button type="button" onClick={() => setOpen(null)} className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold" style={{ color: ink }}><Check className="w-4 h-4" /> Got it</button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* final message */}
      <AnimatePresence>
        {finale && (
          <motion.div className="fixed inset-0 z-40 flex flex-col p-6 overflow-y-auto overscroll-contain" style={{ background: BG[palette] }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <div className="m-auto py-6 w-full text-center max-w-sm">
              <motion.div initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', delay: 0.2 }} className="w-44 mx-auto">
                <svg viewBox="-50 -50 100 100" aria-hidden className="w-full"><FlowerShapes kind="peony" palette={palette} /></svg>
              </motion.div>
              <h2 className="font-['Great_Vibes'] text-5xl mt-4" style={{ color: ink }}>{content.finalTitle}</h2>
              <p className="font-['Cormorant_Garamond'] text-2xl leading-snug text-[#4A3B34] mt-4"><RichText text={content.finalMessage} /></p>
              <p className="font-['Great_Vibes'] text-4xl mt-6" style={{ color: ink }}>{content.signature}</p>
              <button type="button" onClick={() => setFinale(false)} className="mt-8 text-sm font-semibold underline underline-offset-4" style={{ color: ink }}>Back to the flowers</button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      <AudioDock variant="pastel" />
    </div>
  );
}
