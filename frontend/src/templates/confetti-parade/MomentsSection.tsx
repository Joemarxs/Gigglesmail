import { motion } from 'framer-motion';
import { Crown, Grid, Heart, Music, Star, Trophy } from 'lucide-react';
import type { ConfettiParadeContent, MomentVisual } from './content';

/** Header art for each "shared moment" card. Checkers + chess are the original designs. */
function MomentArt({ visual }: { visual: MomentVisual }) {
  if (visual === 'chess') {
    return (
      <div className="bg-gray-900 p-8 text-white relative overflow-hidden h-48 flex items-center justify-center">
        <div className="absolute inset-0 opacity-20 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-gray-700 via-gray-900 to-black"></div>
        <motion.div className="text-8xl relative z-10" animate={{ rotate: [0, 5, -5, 0] }}
          transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}>♔</motion.div>
        <motion.div className="absolute right-10 top-10 text-6xl opacity-50" initial={{ y: 20 }} whileInView={{ y: 0 }}
          transition={{ delay: 0.2 }}>♕</motion.div>
        <motion.div className="absolute left-10 bottom-10 text-6xl opacity-50" initial={{ y: -20 }} whileInView={{ y: 0 }}
          transition={{ delay: 0.3 }}>♘</motion.div>
      </div>
    );
  }
  if (visual === 'stars') {
    return (
      <div className="bg-[#1b1f4b] p-8 relative overflow-hidden h-48 flex items-center justify-center">
        {[...Array(14)].map((_, i) => (
          <motion.span key={i} className="absolute text-yellow-200"
            style={{ left: `${(i * 37) % 100}%`, top: `${(i * 53) % 100}%`, fontSize: 10 + (i % 4) * 6 }}
            animate={{ opacity: [0.2, 1, 0.2], scale: [0.8, 1.2, 0.8] }}
            transition={{ duration: 2 + (i % 3), repeat: Infinity, delay: i * 0.2 }}>✦</motion.span>
        ))}
        <motion.div className="text-7xl relative z-10" animate={{ y: [0, -10, 0] }} transition={{ duration: 3, repeat: Infinity }}>🌟</motion.div>
      </div>
    );
  }
  const bouncing: Record<Exclude<MomentVisual, 'chess' | 'stars'>, { bg: string; items: string[] }> = {
    checkers: { bg: 'bg-birthday-coral', items: ['white', 'black', 'white'] },
    hearts: { bg: 'bg-rose-400', items: ['💖', '💗', '💖'] },
    music: { bg: 'bg-birthday-lavender', items: ['🎵', '🎶', '🎵'] },
    football: { bg: 'bg-emerald-500', items: ['⚽', '🥅', '⚽'] },
  };
  const spec = bouncing[visual] || bouncing.checkers;
  return (
    <div className={`${spec.bg} p-8 text-white relative overflow-hidden h-48 flex items-center justify-center`}>
      <div className="absolute inset-0 opacity-20" style={{ backgroundImage: 'radial-gradient(#fff 2px, transparent 2px)', backgroundSize: '20px 20px' }}></div>
      <div className="flex gap-4 relative z-10">
        {spec.items.map((it, i) => (
          <motion.div key={i}
            className={visual === 'checkers'
              ? `w-16 h-16 rounded-full shadow-lg border-4 ${it === 'white' ? 'bg-white border-birthday-cream' : 'bg-black/80 border-gray-700'}`
              : 'w-16 h-16 flex items-center justify-center text-5xl'}
            animate={{ y: [0, -20, 0] }}
            transition={{ duration: 1.5, repeat: Infinity, ease: 'easeOut', delay: i * 0.2 }}>
            {visual === 'checkers' ? null : it}
          </motion.div>
        ))}
      </div>
    </div>
  );
}

const ICONS = { checkers: Grid, chess: Crown, hearts: Heart, music: Music, football: Trophy, stars: Star };

export function MomentsSection({ content }: { content: ConfettiParadeContent }) {
  const moments = content.moments.filter((m) => m.title || m.body);
  if (!moments.length) return null;
  return <section className="py-24 px-4 relative overflow-hidden">
      <div className="absolute inset-0 opacity-5 pointer-events-none">
        <div className="w-full h-full" style={{
        backgroundImage: 'linear-gradient(45deg, #000 25%, transparent 25%), linear-gradient(-45deg, #000 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #000 75%), linear-gradient(-45deg, transparent 75%, #000 75%)',
        backgroundSize: '60px 60px',
        backgroundPosition: '0 0, 0 30px, 30px -30px, -30px 0px'
      }} />
      </div>

      <div className="max-w-6xl mx-auto relative z-10">
        <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="text-center mb-16">
          <h2 className="text-5xl md:text-7xl font-bold text-birthday-text mb-6 font-lz-serif">
            {content.momentsTitle} <br />
            <span className="text-birthday-accent italic">{content.momentsAccent}</span>
          </h2>
          {content.momentsIntro && <p className="text-xl text-gray-600 max-w-2xl mx-auto">{content.momentsIntro}</p>}
        </motion.div>

        <div className={`grid grid-cols-1 ${moments.length > 1 ? 'md:grid-cols-2' : 'max-w-xl mx-auto'} gap-8 md:gap-12`}>
          {moments.map((m, i) => {
            const Icon = ICONS[m.visual] || Star;
            return (
              <motion.div key={i} initial={{ x: i % 2 ? -50 : 50, opacity: 0 }} whileInView={{ x: 0, opacity: 1 }}
                viewport={{ once: true }} whileHover={{ y: -10 }}
                className={`bg-white rounded-3xl overflow-hidden shadow-2xl border-4 ${m.visual === 'chess' ? 'border-black/5' : 'border-birthday-coral/20'} group`}>
                <MomentArt visual={m.visual} />
                <div className="p-8 bg-white">
                  <div className="flex items-center gap-3 mb-4">
                    <Icon className={`w-6 h-6 ${i % 2 ? 'text-birthday-accent' : 'text-birthday-coral'}`} />
                    <h3 className="text-3xl font-bold font-lz-serif">{m.title}</h3>
                  </div>
                  <p className="text-gray-600 leading-relaxed mb-6 whitespace-pre-line">{m.body}</p>
                  {m.badge && (
                    <div className="flex items-center gap-2 text-sm font-bold text-gray-400 uppercase tracking-widest">
                      <Trophy className="w-4 h-4" />
                      {m.badge}
                    </div>
                  )}
                </div>
              </motion.div>
            );
          })}
        </div>

        {content.momentsQuote && (
          <motion.div initial={{ opacity: 0, scale: 0.8 }} whileInView={{ opacity: 1, scale: 1 }} transition={{ delay: 0.5 }}
            className="mt-16 text-center">
            <div className="inline-block px-8 py-4 bg-white rounded-full shadow-lg border-2 border-birthday-lavender">
              <span className="text-xl font-lz-serif italic text-birthday-text">"{content.momentsQuote}"</span>
            </div>
          </motion.div>
        )}
      </div>
    </section>;
}
