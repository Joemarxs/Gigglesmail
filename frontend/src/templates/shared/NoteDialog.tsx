import { useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, X } from 'lucide-react';
import { RichText } from './RichText';

/** A taped paper note that slides up when someone taps an item. Shared by the "tap to read" designs. */
export function NoteDialog({ open, title, note, ink, onClose }: { open: boolean; title: string; note: string; ink: string; onClose: () => void }) {
  // On a phone the tap that opens a note is followed a moment later by a "click" that lands on the note's own backdrop,
  // which used to close it again straight away (it flickered and vanished). Taps on the backdrop are ignored for a moment after it opens.
  const openedAt = useRef(0);
  useEffect(() => { if (open) openedAt.current = Date.now(); }, [open]);
  const backdropTap = () => { if (Date.now() - openedAt.current > 600) onClose(); };
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-40 flex flex-col overflow-y-auto overscroll-contain bg-black/30 p-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={backdropTap}>
          <motion.div role="dialog" aria-label={title} onClick={(e) => e.stopPropagation()}
            initial={{ y: 80, rotate: -3, opacity: 0 }} animate={{ y: 0, rotate: -1, opacity: 1 }} exit={{ y: 60, opacity: 0 }} transition={{ type: 'spring', stiffness: 200, damping: 20 }}
            className="relative w-full max-w-sm mx-auto mt-auto sm:my-auto bg-[#FFFDF8] rounded-md px-7 py-8 shadow-2xl border border-[#EADFCB]">
            <span className="absolute -top-3 left-1/2 -translate-x-1/2 w-20 h-5 bg-white/60 border border-black/5 rotate-[-3deg]" aria-hidden />
            <button type="button" onClick={onClose} aria-label="Close note" className="absolute top-3 right-3 p-1.5 rounded-full hover:bg-black/5"><X className="w-4 h-4" /></button>
            <p className="font-['Great_Vibes'] text-4xl" style={{ color: ink }}>{title}</p>
            <p className="font-['Cormorant_Garamond'] text-[22px] leading-snug text-[#4A3B34] mt-3"><RichText text={note} /></p>
            <button type="button" onClick={onClose} className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold" style={{ color: ink }}><Check className="w-4 h-4" /> Got it</button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
