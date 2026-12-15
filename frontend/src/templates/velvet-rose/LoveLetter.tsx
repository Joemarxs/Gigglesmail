import { motion } from 'framer-motion';
import type { VelvetRoseContent } from './content';

const INK = '#3A2417';
const RED = '#8B1A2B';

function Ink({ text, words, name }: { text: string; words: string[]; name: string }) {
  const keys = [...words, name.toLowerCase()].filter(Boolean);
  if (!keys.length) return <>{text}</>;
  return (
    <>
      {text.split(/(\s+)/).map((tok, i) => {
        const bare = tok.toLowerCase().replace(/[^\p{L}\p{N}'-]/gu, '');
        return keys.includes(bare) ? <span key={i} style={{ color: RED, fontStyle: 'italic', fontWeight: 600 }}>{tok}</span> : <span key={i}>{tok}</span>;
      })}
    </>
  );
}

export function LoveLetter({ content, onAgain }: { content: VelvetRoseContent; onAgain: () => void }) {
  const paragraphs = (content.paragraphs || []).filter(Boolean);
  const words = (content.sparkleWords || '').split(',').map((w) => w.trim().toLowerCase()).filter(Boolean);
  const firstName = (content.recipient || '').trim().split(/\s+/)[0] || '';
  const after = 1.1 + paragraphs.length * 0.35;
  return (
    <motion.div className="absolute inset-0 z-20 overflow-y-auto overscroll-contain" style={{ background: 'rgba(14,3,6,.62)', backdropFilter: 'blur(5px)' }}
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.9 }}>
      <div className="min-h-full px-3 sm:px-6 py-8 sm:py-12 flex items-start sm:items-center justify-center">
        <motion.div className="relative w-full max-w-[640px] rounded-[3px] px-7 py-10 sm:px-14 sm:py-14"
          style={{ backgroundImage: 'url(/papers/aged-paper.jpg)', backgroundSize: 'cover', backgroundPosition: 'center', boxShadow: '0 40px 90px rgba(0,0,0,.6), 0 0 70px rgba(240,200,130,.18)' }}
          initial={{ opacity: 0, y: 150, scale: 0.55, rotate: -2 }} animate={{ opacity: 1, y: 0, scale: 1, rotate: 0 }} transition={{ delay: 0.1, duration: 1.0, ease: [0.2, 0.7, 0.2, 1] }}>
          <motion.p className="text-center font-['Cormorant_Garamond'] italic text-[17px]" style={{ color: 'rgba(58,36,23,.6)' }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.7 }}>{content.dateLine}</motion.p>
          <motion.h1 className="font-calligraphy text-center text-[44px] sm:text-[56px] leading-[1.1] mt-3 mb-7" style={{ color: RED }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.8, duration: 0.7 }}>{content.salutation}</motion.h1>
          <div className="space-y-5 font-['Cormorant_Garamond'] text-[21px] sm:text-[23px] leading-[1.6]" style={{ color: INK }}>
            {paragraphs.map((p, i) => (
              <motion.p key={i} className="whitespace-pre-line" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.0 + i * 0.35, duration: 0.8 }}><Ink text={p} words={words} name={firstName} /></motion.p>
            ))}
          </div>
          <motion.div className="mt-9 text-right" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: after, duration: 1 }}>
            <p className="font-['Cormorant_Garamond'] italic text-[20px]" style={{ color: 'rgba(58,36,23,.75)' }}>{content.closing}</p>
            <p className="font-calligraphy text-[36px] sm:text-[42px] leading-tight" style={{ color: RED }}>{content.signature}</p>
          </motion.div>
          <motion.div className="mt-8 flex items-center justify-between" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: after + 0.5 }}>
            <button onClick={onAgain} className="text-[13px] font-semibold underline underline-offset-4" style={{ color: RED }}>Read it again</button>
            <span className="font-['Cormorant_Garamond'] italic text-[14px]" style={{ color: 'rgba(58,36,23,.45)' }}>{content.footer}</span>
          </motion.div>
        </motion.div>
      </div>
    </motion.div>
  );
}
