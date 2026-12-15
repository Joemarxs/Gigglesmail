import { useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AudioDock, useCardAudio } from '../shared/audio';
import { Confetti } from '../shared/Confetti';
import { NoteDialog } from '../shared/NoteDialog';
import { RichText } from '../shared/RichText';
import { Stage } from '../shared/three/stage';
import { makeBalloons, type BalloonRig } from '../shared/three/objects/balloons';
import { sfx } from '../shared/sfx';
import type { BalloonBunchContent } from './content';

export const BALLOON_SETS: Record<string, { colors: string[]; label: string; bg: string }> = {
  rainbow: { colors: ['#FF6B6B', '#FFD93D', '#6BCB77', '#4D96FF', '#C77DFF', '#FF9F68'], label: 'Rainbow', bg: 'linear-gradient(180deg,#BFE3FF,#FFF1D9)' },
  pastel: { colors: ['#F7B6C6', '#FFE0A8', '#BFE8D0', '#C5D6F7', '#DCC8F2', '#FFD1B8'], label: 'Pastel', bg: 'linear-gradient(180deg,#FDE6F0,#FFF8E6)' },
  pinkgold: { colors: ['#F28CB1', '#E8C46A', '#FFB6CF', '#D9A441', '#FF8FB8', '#F3D58A'], label: 'Pink and gold', bg: 'linear-gradient(180deg,#FFD9E6,#FFF3D6)' },
  bluesilver: { colors: ['#4D96FF', '#C8D3E6', '#7DB4FF', '#A9B6CC', '#2F6FD6', '#E3EAF5'], label: 'Blue and silver', bg: 'linear-gradient(180deg,#CFE3FF,#F3F6FB)' },
};
// Where each balloon floats (percent of the sky).
export default function BalloonBunch({ content }: { content: BalloonBunchContent }) {
  const audio = useCardAudio();
  const set = BALLOON_SETS[content.colours] || BALLOON_SETS.rainbow;
  const items = (content.balloons || []).filter((b) => b.title || b.note).slice(0, 6);
  const [broken, setBroken] = useState(false);
  const [free, setFree] = useState(false);
  const [popped, setPopped] = useState<Set<number>>(new Set());
  const [note, setNote] = useState<number | null>(null);
  const [burst, setBurst] = useState<number | null>(null);
  const [finale, setFinale] = useState(false);
  const all = free && items.length > 0 && popped.size >= items.length;
  const ink = '#4A3A6B';
  const rig = useRef<BalloonRig | null>(null);
  const make = useMemo(() => makeBalloons({ colours: content.colours, count: items.length || 1 }), [content.colours, items.length]);
  const start = async () => { if (broken) return; audio.start(); setBroken(true); sfx.chime(); await rig.current?.release(); setFree(true); };
  const pop = (i: number) => {
    if (popped.has(i)) return;
    sfx.pop(); setBurst(i); setPopped((p) => new Set(p).add(i)); void rig.current?.pop(i);
    window.setTimeout(() => { setBurst(null); setNote(i); }, 450);
  };
  const pick = (n: string) => {
    if (n === 'gift') { void start(); return; }
    if (n.startsWith('balloon:') && free) { const i = Number(n.slice(8)); if (items[i]) pop(i); }
  };
  return (
    <div className="relative w-full h-screen h-[100dvh] overflow-hidden flex flex-col items-center" style={{ background: set.bg }}>
      {[0, 1, 2].map((i) => <motion.div key={i} className="absolute rounded-full bg-white/70" style={{ left: `${10 + i * 34}%`, top: `${12 + (i % 2) * 22}%`, width: 120, height: 36 }} animate={{ x: [0, 24, 0] }} transition={{ duration: 14 + i * 3, repeat: Infinity, ease: 'easeInOut' }} aria-hidden />)}
      <header className="relative z-10 text-center pt-9 px-6">
        <p className="font-hand text-2xl" style={{ color: ink }}>from {content.sender}</p>
        <h1 className="font-['Great_Vibes'] text-5xl leading-none mt-1" style={{ color: ink }}>{content.title}</h1>
      </header>

      <div className="relative z-10 flex-1 w-full max-w-md min-h-0">
        <Stage make={make} hint={broken ? null : 'gift'} hintLabel="Untie the balloons" className="absolute inset-0" fallbackSrc="/thumbs/balloon-bunch.png"
          onReady={(r) => { rig.current = r as BalloonRig; }} onPick={pick} />
        {burst !== null && <div className="absolute inset-0 pointer-events-none"><Confetti colors={set.colors} count={28} x={50} y={30} /></div>}
      </div>
      <p className="absolute bottom-5 inset-x-0 z-10 text-center font-['Great_Vibes'] text-3xl px-6" style={{ color: ink }} role="status">{!broken ? content.sealHint : all ? '' : content.popHint}</p>
      {all && !finale && <motion.button type="button" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} onClick={() => { sfx.chime(); setFinale(true); }} className="absolute bottom-5 left-1/2 -translate-x-1/2 z-20 rounded-full px-7 py-3 font-semibold text-white shadow-lg" style={{ background: ink }}>One last surprise</motion.button>}
      <NoteDialog open={note !== null} title={note !== null ? items[note]?.title || '' : ''} note={note !== null ? items[note]?.note || '' : ''} ink={ink} onClose={() => setNote(null)} />
      <AnimatePresence>
        {finale && (
          <motion.div className="fixed inset-0 z-40 flex flex-col p-6 overflow-y-auto overscroll-contain" style={{ background: set.bg }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <Confetti colors={set.colors} count={80} y={40} />
            <div className="m-auto py-6 w-full text-center max-w-sm relative">
              <h2 className="font-['Great_Vibes'] text-6xl" style={{ color: ink }}>{content.finalTitle}</h2>
              <p className="font-['Cormorant_Garamond'] text-2xl leading-snug text-[#3C2E3A] mt-4"><RichText text={content.finalMessage} /></p>
              <p className="font-['Great_Vibes'] text-4xl mt-6" style={{ color: ink }}>{content.signature}</p>
              <button type="button" onClick={() => setFinale(false)} className="mt-8 text-sm font-semibold underline underline-offset-4" style={{ color: ink }}>Back to the sky</button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      <AudioDock variant="candy" />
    </div>
  );
}
