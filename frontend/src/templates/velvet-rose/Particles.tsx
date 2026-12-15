import React, { useMemo } from 'react';
import { motion } from 'framer-motion';
interface DustParticle {
  id: number;
  x: number;
  y: number;
  size: number;
  duration: number;
  delay: number;
  dx: number;
  dy: number;
}
export function DustParticles({ count = 30 }: {count?: number;}) {
  const particles = useMemo<DustParticle[]>(() => {
    return Array.from(
      {
        length: count
      },
      (_, i) => ({
        id: i,
        x: Math.random() * 100,
        y: Math.random() * 100,
        size: Math.random() * 3 + 1,
        duration: Math.random() * 8 + 6,
        delay: Math.random() * 5,
        dx: (Math.random() - 0.5) * 80,
        dy: (Math.random() - 0.5) * 60
      })
    );
  }, [count]);
  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden z-10">
      {particles.map((p) =>
      <motion.div
        key={p.id}
        className="absolute rounded-full"
        style={{
          left: `${p.x}%`,
          top: `${p.y}%`,
          width: p.size,
          height: p.size,
          background: `radial-gradient(circle, rgba(232, 212, 139, ${0.6 + Math.random() * 0.4}) 0%, rgba(201, 168, 76, 0.1) 100%)`
        }}
        animate={{
          x: [0, p.dx, -p.dx * 0.5, p.dx * 0.3],
          y: [0, p.dy, -p.dy * 0.7, p.dy * 0.5],
          opacity: [0, 0.7, 0.5, 0],
          scale: [0.5, 1, 0.8, 0.3]
        }}
        transition={{
          duration: p.duration,
          delay: p.delay,
          repeat: Infinity,
          ease: 'easeInOut'
        }} />

      )}
    </div>);

}
interface Sparkle {
  id: number;
  x: number;
  y: number;
  size: number;
  delay: number;
}
export function GoldenSparkles({ count = 15 }: {count?: number;}) {
  const sparkles = useMemo<Sparkle[]>(() => {
    return Array.from(
      {
        length: count
      },
      (_, i) => ({
        id: i,
        x: Math.random() * 100,
        y: Math.random() * 100,
        size: Math.random() * 6 + 3,
        delay: Math.random() * 3
      })
    );
  }, [count]);
  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden">
      {sparkles.map((s) =>
      <motion.div
        key={s.id}
        className="absolute"
        style={{
          left: `${s.x}%`,
          top: `${s.y}%`
        }}
        animate={{
          opacity: [0, 1, 0],
          scale: [0, 1, 0],
          rotate: [0, 180, 360]
        }}
        transition={{
          duration: 2.5,
          delay: s.delay,
          repeat: Infinity,
          repeatDelay: Math.random() * 4 + 2,
          ease: 'easeInOut'
        }}>

          <svg width={s.size} height={s.size} viewBox="0 0 20 20" fill="none">
            <path
            d="M10 0L12.5 7.5L20 10L12.5 12.5L10 20L7.5 12.5L0 10L7.5 7.5L10 0Z"
            fill="url(#sparkleGrad)" />

            <defs>
              <radialGradient id="sparkleGrad">
                <stop offset="0%" stopColor="#fff8e0" />
                <stop offset="100%" stopColor="#c9a84c" />
              </radialGradient>
            </defs>
          </svg>
        </motion.div>
      )}
    </div>);

}