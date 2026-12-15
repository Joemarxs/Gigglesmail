import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { AudioDock, useCardAudio } from '../shared/audio';
import { Stage } from '../shared/three/stage';
import { makeRingBox, type RingRig } from '../shared/three/objects/ringbox';
import { WeddingDetails } from '../shared/WeddingDetails';
import { Wobble } from '../shared/Wobble';
import { sfx } from '../shared/sfx';
import type { RingBoxContent } from './content';

export const VELVETS: Record<string, { hi: string; base: string; lo: string; label: string }> = {
  navy: { hi: '#3C5A9C', base: '#233A6E', lo: '#121F42', label: 'Midnight blue' },
  burgundy: { hi: '#B0364F', base: '#7E1F36', lo: '#4A0F1F', label: 'Burgundy' },
  emerald: { hi: '#3F8F72', base: '#1F5E49', lo: '#0F3226', label: 'Emerald' },
  blush: { hi: '#F4C6D1', base: '#E39AAE', lo: '#B86A82', label: 'Blush' },
};

export default function RingBox({ content }: { content: RingBoxContent }) {
  const audio = useCardAudio();
  const [broken, setBroken] = useState(false);
  const [open, setOpen] = useState(false);
  const [more, setMore] = useState(false);
  const details = useRef<HTMLDivElement>(null);
  const rig = useRef<RingRig | null>(null);
  const make = useMemo(() => makeRingBox({ velvet: content.velvet }), [content.velvet]);
  const start = async () => {
    if (broken) return;
    audio.start(); setBroken(true); sfx.creak();
    window.setTimeout(() => { sfx.chime(); setOpen(true); }, 800);
    await rig.current?.open();
    window.setTimeout(() => setMore(true), 1800);
  };
  useEffect(() => { if (more) details.current?.scrollIntoView({ behavior: 'smooth' }); }, [more]);
  const v = VELVETS[content.velvet] || VELVETS.navy;
  const ink = '#F6E7C8';
  return (
    <div className="relative w-full h-screen h-[100dvh] overflow-y-auto overflow-x-hidden overscroll-contain" style={{ background: `radial-gradient(ellipse at 50% 30%, ${v.hi}55 0%, ${v.lo} 70%, #0B0A12 100%)` }}>
      <Wobble />
      <section className="relative min-h-[100dvh] flex flex-col items-center justify-center px-6">
        <p className="font-['Cormorant_Garamond'] italic text-xl" style={{ color: ink }}>{content.intro}</p>
        <h1 className="font-['Great_Vibes'] text-5xl leading-none mt-2 text-center" style={{ color: ink }}>{content.partner1} &amp; {content.partner2}</h1>
        {open && <div className="absolute inset-0 pointer-events-none opacity-60" style={{ background: 'radial-gradient(circle at 50% 46%, #FFF3C855 0%, transparent 45%)' }} aria-hidden />}
        <div className="relative aspect-square shrink-0 mt-4" style={{ width: 'max(200px, min(100%, 420px, calc(100dvh - 250px)))' }}>
          <Stage make={make} hint={broken ? null : 'box'} hintLabel="Open the box" className="absolute inset-0" fallbackSrc="/thumbs/ring-box.png"
            onReady={(r) => { rig.current = r as RingRig; }} onPick={(n) => { if (n === 'box') void start(); }} />
        </div>
        {!broken && <motion.p className="mt-6 font-['Great_Vibes'] text-3xl text-center" style={{ color: ink }} animate={{ opacity: [0.5, 1, 0.5] }} transition={{ duration: 2.2, repeat: Infinity }}>{content.sealHint}</motion.p>}
        {more && <p className="absolute bottom-3 text-sm font-semibold" style={{ color: ink }}>scroll for the invitation ↓</p>}
      </section>
      {more && (
        <section ref={details} className="min-h-[100dvh] px-5 py-16 flex items-center">
          <WeddingDetails c={content} ink={v.base} accent="#C99A3B" />
        </section>
      )}
      <AudioDock variant="gold" />
    </div>
  );
}
