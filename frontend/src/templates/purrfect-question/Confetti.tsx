import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
const COLORS = [
'#FFB6C1',
'#FF69B4',
'#87CEEB',
'#A8D8EA',
'#FFD700',
'#FFFACD',
'#FFFFFF',
'#DDA0DD',
'#B5EAD7'];

const SHAPES = ['rect', 'circle', 'star', 'heart'];
export function Confetti({ active }: {active: boolean;}) {
  const [particles, setParticles] = useState<
    {
      id: number;
      x: number;
      color: string;
      size: number;
      delay: number;
      shape: string;
      spinSpeed: number;
    }[]>(
    []);
  useEffect(() => {
    if (active) {
      // First wave
      const wave1 = Array.from({
        length: 100
      }).map((_, i) => createParticle(i));
      setParticles(wave1);
      // Second wave after 1 second
      const timer = setTimeout(() => {
        const wave2 = Array.from({
          length: 100
        }).map((_, i) => createParticle(i + 100, 1));
        setParticles((prev) => [...prev, ...wave2]);
      }, 1000);
      return () => clearTimeout(timer);
    } else {
      setParticles([]);
    }
  }, [active]);
  const createParticle = (id: number, baseDelay = 0) => ({
    id,
    x: Math.random() * 100,
    color: COLORS[Math.floor(Math.random() * COLORS.length)],
    size: 8 + Math.random() * 15,
    delay: baseDelay + Math.random() * 0.8,
    shape: SHAPES[Math.floor(Math.random() * SHAPES.length)],
    spinSpeed: (Math.random() > 0.5 ? 1 : -1) * (360 + Math.random() * 720)
  });
  if (!active) return null;
  return (
    <div className="fixed inset-0 pointer-events-none z-50 overflow-hidden">
      {particles.map((p) => {
        let borderRadius = '0px';
        let content = '';
        let bg = p.color;
        if (p.shape === 'circle') borderRadius = '50%';
        if (p.shape === 'star') {
          bg = 'transparent';
          content = '⭐';
        }
        if (p.shape === 'heart') {
          bg = 'transparent';
          content = '❤️';
        }
        return (
          <motion.div
            key={p.id}
            className="absolute top-[-30px] flex items-center justify-center text-xl"
            initial={{
              x: `${p.x}vw`,
              y: -30,
              rotate: 0,
              scale: 0
            }}
            animate={{
              y: '120vh',
              rotate: p.spinSpeed,
              scale: [0, 1, 1, 0.8],
              x: `${p.x + (Math.random() * 30 - 15)}vw`
            }}
            transition={{
              duration: 2.5 + Math.random() * 2,
              delay: p.delay,
              ease: [0.25, 0.46, 0.45, 0.94] // Custom ease out
            }}
            style={{
              left: `${p.x}%`,
              width:
              p.shape === 'rect' || p.shape === 'circle' ? p.size : 'auto',
              height:
              p.shape === 'rect' || p.shape === 'circle' ?
              p.size * (p.shape === 'rect' ? 0.6 : 1) :
              'auto',
              backgroundColor: bg,
              borderRadius,
              color: p.color
            }}>
            
            {content}
          </motion.div>);

      })}
    </div>);

}