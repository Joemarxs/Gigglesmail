import { useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AudioDock, useCardAudio } from '../shared/audio';
import { RichText } from '../shared/RichText';
import { NoteDialog } from '../shared/NoteDialog';
import { Stage } from '../shared/three/stage';
import { makeBasket, type BasketRig } from '../shared/three/objects/basket';
import { sfx } from '../shared/sfx';
import type { PicnicBasketContent } from './content';

const BLANKETS: Record<string, [string, string]> = { red: ['#D9534F', '#FFF'], blue: ['#4F7FC4', '#FFF'], pink: ['#E58BA3', '#FFF'], green: ['#5E9E6E', '#FFF'] };
export const ITEM_OPTIONS = [
  { value: 'bread', label: 'Bread' }, { value: 'apple', label: 'Apple' }, { value: 'jam', label: 'Jam jar' },
  { value: 'flowers', label: 'Flowers' }, { value: 'cake', label: 'Cupcake' }, { value: 'tea', label: 'Tea cup' },
];

export default function PicnicBasket({ content }: { content: PicnicBasketContent }) {
  const audio = useCardAudio();
  const items = (content.items || []).slice(0, 6);
  const [broken, setBroken] = useState(false);
  const [open, setOpen] = useState(false);
  const [read, setRead] = useState<Set<number>>(new Set());
  const [note, setNote] = useState<number | null>(null);
  const [finale, setFinale] = useState(false);
  const all = items.length > 0 && read.size >= items.length;
  const [bc] = BLANKETS[content.blanket] || BLANKETS.red;
  const ink = '#7C2E2E';

  const rig = useRef<BasketRig | null>(null);
  const make = useMemo(() => makeBasket({ cloth: content.blanket, items: items.map((i) => i.item) }), [content.blanket, items.map((i) => i.item).join()]);
  const makeOpen = useMemo(() => makeBasket({ cloth: content.blanket, items: items.map((i) => i.item), open: true }), [content.blanket, items.map((i) => i.item).join()]);
  const start = async () => {
    if (broken) return;
    audio.start(); sfx.creak(); setBroken(true);
    window.setTimeout(() => sfx.pop(), 1300);
    await rig.current?.open(); setOpen(true);
  };
  const pick = (n: string) => {
    if (n === 'basket') { void start(); return; }
    if (n.startsWith('treat:') && open) { const i = Number(n.slice(6)); sfx.tap(); setNote(i); setRead((r) => new Set(r).add(i)); rig.current?.markRead(i); }
  };

  return (
    <div className="tpl-picnic relative w-full min-h-screen min-h-[100dvh] overflow-hidden flex flex-col" style={{ background: 'linear-gradient(180deg,#CDEAF7 0%,#F6F2D6 48%,#BFE0A8 48%,#9CCB86 100%)' }}>
      <div className="absolute -top-16 -right-16 w-64 h-64 rounded-full bg-[radial-gradient(circle,#FFF6BF_0%,#FFF6BF00_70%)]" aria-hidden />
      {[0, 1, 2].map((i) => <motion.div key={i} className="absolute h-10 rounded-full bg-white/80 blur-[2px]" style={{ width: 90 + i * 30, top: 70 + i * 40, left: `${10 + i * 28}%` }} animate={{ x: [0, 30, 0] }} transition={{ duration: 16 + i * 4, repeat: Infinity }} aria-hidden />)}

      <header className="relative z-10 text-center pt-9 px-6">
        <p className="font-hand text-2xl" style={{ color: ink }}>for {content.recipient}</p>
        <h1 className="font-['Great_Vibes'] text-5xl leading-none mt-1" style={{ color: ink }}>{content.title}</h1>
        <p className="mt-3 text-sm font-semibold text-[#5B4A3A]" role="status">
          {!broken ? '' : !open ? '' : all ? 'You tried everything ♡' : `${read.size} of ${items.length} read. ${content.tapHint}`}
        </p>
      </header>

      <div className="relative z-10 flex-1 flex items-end justify-center pb-[10vh]">
        <div className="relative w-full max-w-[460px] aspect-[4/3.4] shrink-0">
          <Stage make={make} hint={broken ? null : 'basket'} hintLabel="Undo the strap" className="absolute inset-0" fallbackSrc="/designs/picnic-basket.png"
            onReady={(r) => { rig.current = r as BasketRig; }} onPick={pick} />
        </div>
      </div>
      {!broken && <motion.p className="absolute bottom-6 inset-x-0 z-10 text-center font-['Great_Vibes'] text-3xl" style={{ color: ink }} animate={{ opacity: [0.5, 1, 0.5] }} transition={{ duration: 2.2, repeat: Infinity }}>{content.sealHint}</motion.p>}
      {all && !finale && (
        <motion.button type="button" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} onClick={() => setFinale(true)}
          className="absolute bottom-6 left-1/2 -translate-x-1/2 z-20 rounded-full px-7 py-3 font-semibold text-white shadow-lg" style={{ background: ink }}>{content.finalButton}</motion.button>
      )}
      <NoteDialog open={note !== null} title={note !== null ? items[note]?.title || '' : ''} note={note !== null ? items[note]?.note || '' : ''} ink={ink} onClose={() => setNote(null)} />
      <AnimatePresence>
        {finale && (
          <motion.div className="fixed inset-0 z-40 grid place-items-center p-6 overflow-y-auto bg-[#FFF3EA]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <div className="text-center max-w-sm">
              <motion.div initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', delay: 0.2 }} className="w-64 aspect-square mx-auto"><Stage make={makeOpen} className="w-full h-full" /></motion.div>
              <h2 className="font-['Great_Vibes'] text-5xl mt-4" style={{ color: ink }}>{content.finalTitle}</h2>
              <p className="font-['Cormorant_Garamond'] text-2xl leading-snug text-[#4A3B34] mt-4"><RichText text={content.finalMessage} /></p>
              <p className="font-['Great_Vibes'] text-4xl mt-6" style={{ color: ink }}>{content.signature}</p>
              <button type="button" onClick={() => setFinale(false)} className="mt-8 text-sm font-semibold underline underline-offset-4" style={{ color: ink }}>Back to the basket</button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      <AudioDock variant="pastel" />
    </div>
  );
}
