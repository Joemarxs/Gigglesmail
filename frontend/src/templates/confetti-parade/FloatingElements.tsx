import { motion } from 'framer-motion';
const emojis = ['🎂', '🎈', '🎁', '✨', '💝', '🌸', '🧁'];
export function FloatingElements() {
  return <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
      {emojis.map((emoji, index) => <motion.div key={index} className="absolute text-2xl md:text-4xl opacity-20" initial={{
      x: Math.random() * (typeof window !== 'undefined' ? window.innerWidth : 1000),
      y: Math.random() * (typeof window !== 'undefined' ? window.innerHeight : 800)
    }} animate={{
      y: [0, -30, 0],
      x: [0, Math.random() * 20 - 10, 0],
      rotate: [0, 10, -10, 0]
    }} transition={{
      duration: 5 + Math.random() * 5,
      repeat: Infinity,
      ease: 'easeInOut',
      delay: index * 0.5
    }} style={{
      left: `${index / emojis.length * 100}%`,
      top: `${Math.random() * 100}%`
    }}>
          {emoji}
        </motion.div>)}
    </div>;
}