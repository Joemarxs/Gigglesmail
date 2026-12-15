import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { AudioDock, useCardAudio } from '../shared/audio';
import { Stage } from '../shared/three/stage';
import { makeArch, type ArchRig } from '../shared/three/objects/arch';
import { WeddingDetails } from '../shared/WeddingDetails';
import { sfx } from '../shared/sfx';
import type { WeddingArchContent } from './content';

export const BLOOMS: Record<string, { a: string; b: string; c: string; label: string }> = {
  blush: { a: '#F4B6C6', b: '#FBD9E2', c: '#E58AA3', label: 'Blush pink' },
  ivory: { a: '#FFF6E3', b: '#F3E3C3', c: '#E9C98C', label: 'Ivory and gold' },
  lilac: { a: '#CDBDF0', b: '#E8DFFA', c: '#A38BDB', label: 'Lilac' },
  sunset: { a: '#F8B58B', b: '#FFD9B8', c: '#E9805A', label: 'Peach sunset' },
};
export default function WeddingArch({ content }: { content: WeddingArchContent }) {
  const audio = useCardAudio();
  const [broken, setBroken] = useState(false);
  const [open, setOpen] = useState(false);
  const [more, setMore] = useState(false);
  const details = useRef<HTMLDivElement>(null);
  const rig = useRef<ArchRig | null>(null);
  const make = useMemo(() => makeArch({ bloom: content.bloom }), [content.bloom]);
  const start = async () => {
    if (broken) return;
    audio.start(); setBroken(true); sfx.creak(); setOpen(true);
    window.setTimeout(() => sfx.chime(), 1200);
    await rig.current?.open();
    window.setTimeout(() => setMore(true), 700);
  };
  useEffect(() => { if (more) details.current?.scrollIntoView({ behavior: 'smooth' }); }, [more]);
  const bl = BLOOMS[content.bloom] || BLOOMS.blush;
  const ink = '#6A3B4E';
  return (
    <div className="relative w-full h-screen h-[100dvh] overflow-y-auto overflow-x-hidden overscroll-contain" style={{ background: 'linear-gradient(180deg,#FFF1E6 0%,#FBE3E6 55%,#F3D5DF 100%)' }}>
      <section className="relative min-h-[100dvh] flex flex-col items-center justify-center px-6">
        <p className="font-['Cormorant_Garamond'] italic text-xl" style={{ color: ink }}>{content.intro}</p>
        <h1 className="font-['Great_Vibes'] text-5xl leading-none mt-2 text-center" style={{ color: ink }}>{content.partner1} &amp; {content.partner2}</h1>
        <div className="relative aspect-[3/4] shrink-0 mt-2" style={{ width: 'max(200px, min(100%, 400px, calc((100dvh - 240px) * 0.75)))' }}>
          <Stage make={make} hint={broken ? null : 'gate'} hintLabel="Open the gates" className="absolute inset-0" fallbackSrc="/thumbs/wedding-arch.png"
            onReady={(r) => { rig.current = r as ArchRig; }} onPick={(n) => { if (n === 'gate') void start(); }} />
        </div>
        {!broken && <motion.p className="mt-5 font-['Great_Vibes'] text-3xl text-center" style={{ color: ink }} animate={{ opacity: [0.5, 1, 0.5] }} transition={{ duration: 2.2, repeat: Infinity }}>{content.sealHint}</motion.p>}
        {more && <p className="absolute bottom-3 text-sm font-semibold" style={{ color: ink }}>scroll for the invitation ↓</p>}
      </section>
      {more && (
        <section ref={details} className="min-h-[100dvh] px-5 py-16 flex items-center">
          <WeddingDetails c={content} ink={ink} accent={bl.c} />
        </section>
      )}
      <AudioDock variant="gold" />
    </div>
  );
}
