import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
const ELEMENTS = [
'❤️',
'💖',
'✨',
'🌸',
'🐾',
'🦋',
'⭐',
'🌈',
'🍬',
'🧁',
'🎀',
'💫',
'🌙'];

export function FloatingElements() {
  const [elements, setElements] = useState<
    {
      id: number;
      char: string;
      left: number;
      delay: number;
      duration: number;
      size: number;
      sway: number;
    }[]>(
    []);
  useEffect(() => {
    const newElements = Array.from({
      length: 40
    }).map((_, i) => ({
      id: i,
      char: ELEMENTS[Math.floor(Math.random() * ELEMENTS.length)],
      left: Math.random() * 100,
      delay: Math.random() * 20,
      duration: 15 + Math.random() * 25,
      size: 0.8 + Math.random() * 2,
      sway: (Math.random() - 0.5) * 50 // Horizontal sway amount
    }));
    setElements(newElements);
  }, []);
  return (
    <div className="fixed inset-0 pointer-events-none overflow-hidden z-0 opacity-50">
      {elements.map((el) =>
      <motion.div
        key={el.id}
        className="absolute bottom-[-100px]"
        initial={{
          y: '110vh',
          x: `${el.left}vw`,
          rotate: 0,
          scale: el.size
        }}
        animate={{
          y: '-20vh',
          x: [
          `${el.left}vw`,
          `${el.left + el.sway / 10}vw`,
          `${el.left - el.sway / 10}vw`,
          `${el.left}vw`],

          rotate: 360
        }}
        transition={{
          y: {
            duration: el.duration,
            delay: el.delay,
            repeat: Infinity,
            ease: 'linear'
          },
          x: {
            duration: el.duration * 0.3,
            delay: el.delay,
            repeat: Infinity,
            ease: 'easeInOut'
          },
          rotate: {
            duration: el.duration * 0.8,
            delay: el.delay,
            repeat: Infinity,
            ease: 'linear'
          }
        }}
        style={{
          left: `${el.left}%`,
          fontSize: '24px',
          filter: el.size > 2 ? 'blur(2px)' : 'none' // Larger elements slightly blurred for depth
        }}>
        
          {el.char}
        </motion.div>
      )}
    </div>);

}