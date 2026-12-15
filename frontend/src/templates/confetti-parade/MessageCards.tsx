import { motion } from 'framer-motion';
import type { ConfettiParadeContent } from './content';

const ROTATIONS = [-2, 3, -1, 2, -3, 1];
const container = { hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.3 } } };
const item = {
  hidden: { opacity: 0, y: 50 },
  show: { opacity: 1, y: 0, transition: { type: 'spring', stiffness: 50 } }
};

export function MessageCards({ content }: { content: ConfettiParadeContent }) {
  const notes = content.notes.filter((n) => n.title || n.body);
  if (!notes.length) return null;
  return <section className="py-20 px-4 md:px-8 max-w-7xl mx-auto">
      <div className="text-center mb-16">
        <h2 className="text-4xl md:text-5xl font-bold text-birthday-text mb-4">{content.notesTitle}</h2>
        <div className="h-1 w-24 bg-birthday-coral mx-auto rounded-full"></div>
      </div>

      <motion.div variants={container} initial="hidden" whileInView="show" viewport={{ once: true, margin: '-100px' }}
        className="grid grid-cols-1 md:grid-cols-3 gap-8 md:gap-12">
        {notes.map((msg, i) => <motion.div key={i} variants={item} whileHover={{ scale: 1.05, rotate: 0, zIndex: 10 }}
          className="glass-card p-8 rounded-2xl shadow-xl relative" style={{ rotate: ROTATIONS[i % ROTATIONS.length] }}>
            <div className="absolute -top-4 left-1/2 transform -translate-x-1/2 w-8 h-8 bg-birthday-lavender rounded-full opacity-50 blur-sm"></div>
            <div className="absolute -top-3 left-1/2 transform -translate-x-1/2 w-4 h-4 bg-gray-300 rounded-full shadow-inner border border-gray-400"></div>

            <h3 className="font-lz-serif italic text-2xl text-birthday-accent mb-4 mt-2">{msg.title}</h3>
            <p className="text-gray-700 leading-relaxed font-lz-serif text-lg whitespace-pre-line">"{msg.body}"</p>
            {content.notesSignoff && (
              <div className="mt-6 flex justify-end">
                <span className="text-sm text-gray-500 font-['Inter'] uppercase tracking-widest">{content.notesSignoff}</span>
              </div>
            )}
          </motion.div>)}
      </motion.div>
    </section>;
}
