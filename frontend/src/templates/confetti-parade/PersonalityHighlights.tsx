import { motion } from 'framer-motion';
import { Flame, Heart, Music, ShieldCheck, Sparkles, Star, Sun, Trophy } from 'lucide-react';
import type { ConfettiParadeContent, TraitIcon } from './content';

const ICONS: Record<TraitIcon, { icon: typeof Heart; color: string }> = {
  heart: { icon: Heart, color: 'bg-rose-100 text-rose-500' },
  star: { icon: Star, color: 'bg-purple-100 text-purple-600' },
  shield: { icon: ShieldCheck, color: 'bg-blue-100 text-blue-600' },
  flame: { icon: Flame, color: 'bg-orange-100 text-orange-600' },
  sparkles: { icon: Sparkles, color: 'bg-pink-100 text-pink-600' },
  trophy: { icon: Trophy, color: 'bg-amber-100 text-amber-600' },
  sun: { icon: Sun, color: 'bg-yellow-100 text-yellow-600' },
  music: { icon: Music, color: 'bg-indigo-100 text-indigo-600' },
};

export function PersonalityHighlights({ content }: { content: ConfettiParadeContent }) {
  const traits = content.traits.filter((t) => t.text);
  if (!traits.length) return null;
  return <section className="py-20 px-4 overflow-hidden bg-white/30">
      <div className="max-w-5xl mx-auto">
        <motion.div initial={{ opacity: 0 }} whileInView={{ opacity: 1 }} transition={{ duration: 1 }} className="text-center mb-16">
          <h2 className="text-4xl md:text-5xl font-bold text-birthday-text mb-4">{content.traitsTitle}</h2>
          {content.traitsIntro && <p className="text-gray-600 text-lg">{content.traitsIntro}</p>}
        </motion.div>

        <div className="space-y-6">
          {traits.map((trait, index) => {
            const spec = ICONS[trait.icon] || ICONS.heart;
            const Icon = spec.icon;
            return <motion.div key={index} initial={{ opacity: 0, x: index % 2 === 0 ? -50 : 50 }} whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true, margin: '-50px' }} transition={{ duration: 0.6, delay: index * 0.1 }} whileHover={{ scale: 1.02 }}
              className={`flex items-center p-6 rounded-2xl shadow-sm glass-card max-w-2xl mx-auto ${index % 2 === 0 ? 'flex-row' : 'flex-row-reverse text-right'}`}>
              <div className={`p-4 rounded-full ${spec.color} shadow-inner`}>
                <Icon className="w-8 h-8" />
              </div>
              <div className={`flex-1 ${index % 2 === 0 ? 'ml-6' : 'mr-6'}`}>
                <h3 className="text-xl md:text-2xl font-bold text-gray-800">{trait.text}</h3>
              </div>
            </motion.div>;
          })}
        </div>
      </div>
    </section>;
}
