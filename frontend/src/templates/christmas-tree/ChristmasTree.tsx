import { useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AudioDock, useCardAudio } from '../shared/audio';
import { NoteDialog } from '../shared/NoteDialog';
import { RichText } from '../shared/RichText';
import { Stage } from '../shared/three/stage';
import { makeTree, type TreeRig } from '../shared/three/objects/tree';
import { sfx } from '../shared/sfx';
import type { ChristmasTreeContent } from './content';

export default function ChristmasTree({ content }: { content: ChristmasTreeContent }) {
  const audio = useCardAudio();
  const [broken, setBroken] = useState(false);
  const [note, setNote] = useState<number | null>(null);
  const [read, setRead] = useState<Set<number>>(new Set());
  const [finale, setFinale] = useState(false);
  const items = (content.ornaments || []).filter((o) => o.title || o.note).slice(0, 6);
  const all = broken && items.length > 0 && read.size >= items.length;
  const snow = useMemo(() => Array.from({ length: 36 }, (_, i) => ({ x: (i * 43) % 100, s: 2 + (i % 4), d: 6 + (i % 7), dl: (i % 8) * 0.7 })), []);
  const ink = '#FFE9B8';
  const rig = useRef<TreeRig | null>(null);
  const make = useMemo(() => makeTree({ count: Math.max(items.length, 1) }), [items.length]);
  const makeFinal = useMemo(() => makeTree({ count: 6, lit: true }), []);
  const start = async () => { if (broken) return; audio.start(); setBroken(true); sfx.chime(); await rig.current?.light(); };
  const pick = (n: string) => {
    if (n === 'present') { void start(); return; }
    if (n.startsWith('orn:') && broken) { const i = Number(n.slice(4)); if (!items[i]) return; sfx.tap(); setNote(i); setRead((r) => new Set(r).add(i)); rig.current?.markRead(i); }
  };
  return (
    <div className="relative w-full h-screen h-[100dvh] overflow-hidden flex flex-col items-center" style={{ background: 'linear-gradient(180deg,#0F1B3C 0%,#1D3566 70%,#2D4E8A 100%)' }}>
      {snow.map((f, i) => <motion.span key={i} className="absolute rounded-full bg-white/90 pointer-events-none" style={{ left: `${f.x}%`, top: -8, width: f.s, height: f.s }} animate={{ y: ['0vh', '105vh'] }} transition={{ duration: f.d, repeat: Infinity, delay: f.dl, ease: 'linear' }} aria-hidden />)}
      <header className="relative z-10 text-center pt-9 px-6">
        <p className="font-hand text-2xl" style={{ color: '#FFB9A0' }}>from {content.sender}</p>
        <h1 className="font-['Great_Vibes'] text-5xl leading-none mt-1" style={{ color: ink }}>{content.title}</h1>
      </header>
      <div className="relative z-10 flex-1 w-full flex justify-center pb-14 min-h-0">
        <div className="relative w-full max-w-[440px] h-full">
          <Stage make={make} hint={broken ? null : 'present'} hintLabel="Untie the present" className="absolute inset-0" fallbackSrc="/thumbs/christmas-tree.png"
            onReady={(r) => { rig.current = r as TreeRig; }} onPick={pick} />
        </div>
      </div>
      <p className="absolute bottom-5 inset-x-0 z-10 text-center font-['Great_Vibes'] text-3xl px-6" style={{ color: ink }} role="status">
        {!broken ? content.sealHint : all ? '' : content.tapHint}
      </p>
      {all && !finale && <motion.button type="button" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} onClick={() => { sfx.chime(); setFinale(true); }} className="absolute bottom-5 left-1/2 -translate-x-1/2 z-20 rounded-full px-7 py-3 font-semibold text-[#14224A] bg-[#FFD66B] shadow-lg">{content.finalButton}</motion.button>}
      <NoteDialog open={note !== null} title={note !== null ? items[note]?.title || '' : ''} note={note !== null ? items[note]?.note || '' : ''} ink="#9B2335" onClose={() => setNote(null)} />
      <AnimatePresence>
        {finale && (
          <motion.div className="fixed inset-0 z-40 flex flex-col p-6 overflow-y-auto overscroll-contain" style={{ background: 'linear-gradient(180deg,#14224A,#24407A)' }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <div className="m-auto py-6 w-full text-center max-w-sm">
              <motion.div initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', delay: 0.2 }} className="w-64 h-72 mx-auto relative"><Stage make={makeFinal} className="absolute inset-0" /></motion.div>
              <h2 className="font-['Great_Vibes'] text-5xl mt-4" style={{ color: ink }}>{content.finalTitle}</h2>
              <p className="font-['Cormorant_Garamond'] text-2xl leading-snug text-[#E8EEFF] mt-4"><RichText text={content.finalMessage} /></p>
              <p className="font-['Great_Vibes'] text-4xl mt-6" style={{ color: ink }}>{content.signature}</p>
              <button type="button" onClick={() => setFinale(false)} className="mt-8 text-sm font-semibold underline underline-offset-4" style={{ color: ink }}>Back to the tree</button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      <AudioDock variant="velvet" />
    </div>
  );
}
