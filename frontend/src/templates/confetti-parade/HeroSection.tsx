import { motion } from 'framer-motion';
import { ArrowDown } from 'lucide-react';
import type { ConfettiParadeContent } from './content';

export function HeroSection({ content }: { content: ConfettiParadeContent }) {
  return <section className="min-h-screen min-h-[100dvh] flex flex-col items-center justify-center relative px-4 text-center">
      <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 1, ease: 'easeOut' }} className="z-10 max-w-4xl">
        {content.heroKicker && (
          <motion.span initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.5, duration: 0.8 }}
            className="inline-block text-birthday-accent font-lz-serif italic text-xl md:text-2xl mb-4">
            {content.heroKicker}
          </motion.span>
        )}

        <h1 className="text-5xl md:text-7xl lg:text-8xl font-bold text-birthday-text mb-6 leading-tight break-words">
          {content.heroGreeting} <br />
          <span className="text-transparent bg-clip-text bg-gradient-to-r from-birthday-coral to-birthday-lavender">
            {content.recipient}
          </span>
          <span className="inline-block ml-4 animate-wiggle">🎉</span>
        </h1>

        <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1, duration: 0.8 }}
          className="text-lg md:text-xl text-gray-600 max-w-2xl mx-auto leading-relaxed whitespace-pre-line">
          {content.heroText}
        </motion.p>
      </motion.div>

      <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 2, duration: 1, repeat: Infinity, repeatType: 'reverse' }}
        className="absolute bottom-10 left-1/2 transform -translate-x-1/2">
        <ArrowDown className="w-8 h-8 text-birthday-coral" />
      </motion.div>
    </section>;
}
