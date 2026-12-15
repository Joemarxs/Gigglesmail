import { useCallback, useEffect, useRef, useState } from 'react';
import { sfx } from '../shared/sfx';
import { motion } from 'framer-motion';
import { AudioDock, useCardAudio } from '../shared/audio';
import { RichText, isSafeUrl } from '../shared/RichText';
import { Bouquet, FlowerDefs, FlowerGlyph, type PaletteKey } from '../shared/flowers';
import type { ScratchKeepContent } from './content';

const PALETTES: PaletteKey[] = ['blush', 'sunset', 'lavender', 'sage'];
const FOIL: Record<PaletteKey, [string, string, string]> = {
  blush: ['#F8D3DC', '#E9A9B9', '#FBE9D0'], sunset: ['#FFD6A8', '#F2A27A', '#FFF0C8'],
  lavender: ['#E3D6F8', '#B9A2E6', '#F4E8FF'], sage: ['#DDE8CB', '#A9C190', '#F4F7E8'],
};
const INK: Record<PaletteKey, string> = { blush: '#8F3050', sunset: '#8A3E22', lavender: '#5E3F9A', sage: '#3F5A3C' };
const TAPE = ['#F5B6C4', '#FFD98A', '#BFD9C0', '#CDBBF0'];

function ScratchCard({ index, label, message, photo, palette, onDone, onTouch }: {
  index: number; label: string; message: string; photo?: { url: string; caption: string }; palette: PaletteKey; onDone: () => void; onTouch: () => void;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const last = useRef<{ x: number; y: number } | null>(null);
  const moves = useRef(0);
  const [cleared, setCleared] = useState(false);
  const ink = INK[palette];

  const paintFoil = useCallback(() => {
    const el = canvas.current, box = wrap.current;
    if (!el || !box) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const { width, height } = box.getBoundingClientRect();
    el.width = Math.round(width * dpr); el.height = Math.round(height * dpr);
    const ctx = el.getContext('2d');
    if (!ctx) return;
    ctx.scale(dpr, dpr);
    const [a, b, c] = FOIL[palette];
    const g = ctx.createLinearGradient(0, 0, width, height);
    g.addColorStop(0, a); g.addColorStop(0.5, b); g.addColorStop(1, c);
    ctx.fillStyle = g; ctx.fillRect(0, 0, width, height);
    // glitter
    for (let i = 0; i < 160; i++) {
      ctx.fillStyle = `rgba(255,255,255,${0.15 + Math.random() * 0.5})`;
      ctx.beginPath(); ctx.arc(Math.random() * width, Math.random() * height, Math.random() * 1.8 + 0.4, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.font = `${Math.round(width / 6)}px serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (let r = 0; r < 4; r++) for (let q = 0; q < 3; q++) ctx.fillText('♡', width * (0.2 + q * 0.3) + (r % 2) * 10, height * (0.15 + r * 0.24));
    ctx.fillStyle = 'rgba(80,50,70,0.55)';
    ctx.font = `600 ${Math.round(width / 9)}px 'Caveat', cursive`;
    ctx.fillText('scratch me', width / 2, height / 2);
  }, [palette]);

  useEffect(() => { paintFoil(); }, [paintFoil]);

  const finish = useCallback(() => { setCleared(true); sfx.chime(); onDone(); }, [onDone]);

  const scratchedShare = () => {
    const el = canvas.current; const ctx = el?.getContext('2d');
    if (!el || !ctx) return 0;
    const { width, height } = el;
    const data = ctx.getImageData(0, 0, width, height).data;
    let clear = 0, total = 0;
    const step = 10;
    for (let y = 0; y < height; y += step) for (let x = 0; x < width; x += step) { total++; if (data[(y * width + x) * 4 + 3] < 40) clear++; }
    return clear / total;
  };

  const erase = (x: number, y: number) => {
    const el = canvas.current; const ctx = el?.getContext('2d');
    if (!el || !ctx) return;
    const dpr = el.width / el.getBoundingClientRect().width;
    ctx.save(); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalCompositeOperation = 'destination-out';
    ctx.lineCap = 'round'; ctx.lineWidth = 34;
    ctx.beginPath();
    const p = last.current || { x, y };
    ctx.moveTo(p.x, p.y); ctx.lineTo(x, y); ctx.stroke();
    ctx.restore();
    last.current = { x, y };
  };

  const pos = (e: React.PointerEvent) => { const r = canvas.current!.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  const down = (e: React.PointerEvent) => { onTouch(); drawing.current = true; last.current = null; (e.target as Element).setPointerCapture?.(e.pointerId); const p = pos(e); erase(p.x, p.y); };
  const move = (e: React.PointerEvent) => {
    if (!drawing.current) return;
    const p = pos(e); erase(p.x, p.y);
    if (moves.current % 5 === 0) sfx.tap();
    if (++moves.current % 6 === 0 && scratchedShare() > 0.5) { drawing.current = false; finish(); }
  };
  const up = () => { drawing.current = false; last.current = null; if (!cleared && scratchedShare() > 0.5) finish(); };

  return (
    <motion.div initial={{ opacity: 0, y: 24, rotate: 0 }} animate={{ opacity: 1, y: 0, rotate: index % 2 ? 1.8 : -1.8 }} transition={{ delay: 0.1 + index * 0.08, type: 'spring', stiffness: 120, damping: 14 }}
      className="relative select-none bg-[#FFFDF8] p-2.5 pb-3 shadow-[0_8px_18px_rgba(90,60,40,0.22)]">
      <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 w-14 h-4 opacity-80 rotate-[-3deg]" style={{ background: TAPE[index % TAPE.length] }} aria-hidden />
      <div ref={wrap} className="relative aspect-[4/5] overflow-hidden bg-[#FFF6EA]">
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-3 gap-2" style={{ color: ink }}>
          {photo && isSafeUrl(photo.url) && <img src={photo.url} alt={photo.caption || ''} className="absolute inset-0 w-full h-full object-cover opacity-35" draggable={false} />}
          <span className="relative font-hand text-xl opacity-80">{label}</span>
          <span className="relative font-['Cormorant_Garamond'] text-[19px] leading-tight font-semibold text-[#4A3B34]"><RichText text={message} /></span>
        </div>
        <canvas ref={canvas} aria-hidden onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
          className="absolute inset-0 w-full h-full cursor-grab transition-opacity duration-700"
          style={{ touchAction: 'none', opacity: cleared ? 0 : 1, pointerEvents: cleared ? 'none' : 'auto' }} />
        {!cleared && (
          <button type="button" onClick={() => { onTouch(); finish(); }} className="sr-only focus:not-sr-only focus:absolute focus:bottom-1 focus:left-1 focus:bg-white focus:px-2 focus:py-1 focus:text-xs focus:rounded">
            Reveal {label}
          </button>
        )}
      </div>
    </motion.div>
  );
}

export default function ScratchKeep({ content }: { content: ScratchKeepContent }) {
  const palette = (PALETTES.includes(content.palette as PaletteKey) ? content.palette : 'blush') as PaletteKey;
  const audio = useCardAudio();
  const cards = (content.cards || []).filter((c) => c.message || c.label).slice(0, 8);
  const [done, setDone] = useState<Set<number>>(new Set());
  const [started, setStarted] = useState(false);
  const all = cards.length > 0 && done.size >= cards.length;
  const ink = INK[palette];
  const touch = () => { if (!started) { setStarted(true); audio.start(); } };

  return (
    <div className="tpl-scratch relative w-full min-h-screen min-h-[100dvh] overflow-x-hidden bg-[#F6EBDD]" onPointerDown={touch}>
      <FlowerDefs />
      <div className="absolute inset-0 opacity-[0.07]" style={{ backgroundImage: 'linear-gradient(#8a6a4a 1px, transparent 1px), linear-gradient(90deg, #8a6a4a 1px, transparent 1px)', backgroundSize: '26px 26px' }} aria-hidden />
      <FlowerGlyph kind="rose" palette={palette} className="absolute -top-8 -right-8 w-32 h-32 rotate-12" />
      <FlowerGlyph kind="daisy" palette={palette} className="absolute top-20 right-14 w-12 h-12 -rotate-6" />
      <FlowerGlyph kind="tulip" palette={palette} className="absolute -top-6 -left-6 w-28 h-28 -rotate-12" />

      <div className="relative z-10 max-w-md mx-auto px-5 pt-20 pb-20">
        <header className="text-center">
          <p className="font-hand text-2xl" style={{ color: ink }}>from {content.sender}</p>
          <h1 className="font-['Great_Vibes'] text-5xl sm:text-6xl leading-none mt-1" style={{ color: ink }}>{content.title}</h1>
          <p className="font-['Cormorant_Garamond'] text-xl italic text-[#6B5646] mt-3">{content.subtitle}</p>
          <p className="text-xs font-semibold mt-3 opacity-70" style={{ color: ink }} role="status">{done.size} of {cards.length} found</p>
        </header>

        <div className="grid grid-cols-2 gap-x-4 gap-y-7 mt-9">
          {cards.map((c, i) => (
            <ScratchCard key={i} index={i} label={c.label} message={c.message} palette={palette} photo={(content.photos || [])[i]} onTouch={touch}
              onDone={() => setDone((d) => new Set(d).add(i))} />
          ))}
        </div>

        <motion.section className="text-center mt-14" initial={false} animate={all ? { opacity: 1, y: 0 } : { opacity: 0.0, y: 30 }} transition={{ duration: 0.8 }} aria-hidden={!all}>
          {all && <Bouquet palette={palette} className="w-60 mx-auto" bloom />}
          <h2 className="font-['Great_Vibes'] text-5xl mt-2" style={{ color: ink }}>{all ? content.doneTitle : ''}</h2>
          <p className="font-['Cormorant_Garamond'] text-2xl leading-snug text-[#4A3B34] mt-3"><RichText text={all ? content.doneMessage : ''} /></p>
          <p className="font-['Great_Vibes'] text-4xl mt-5" style={{ color: ink }}>{all ? content.signature : ''}</p>
        </motion.section>
      </div>
      <AudioDock variant="pastel" />
    </div>
  );
}
