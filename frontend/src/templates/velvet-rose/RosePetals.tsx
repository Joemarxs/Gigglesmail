import React, { useMemo } from 'react';
import { motion } from 'framer-motion';
interface Petal {
  id: number;
  startX: number;
  size: number;
  duration: number;
  delay: number;
  driftX: number;
  rotation: number;
  color: string;
  opacity: number;
}
const PETAL_COLORS = [
'#d4626e',
'#c94c5a',
'#e88090',
'#b83a4a',
'#f2a0aa',
'#a02040',
'#e06878'];

export function RosePetals({ count = 12 }: {count?: number;}) {
  const petals = useMemo<Petal[]>(() => {
    return Array.from(
      {
        length: count
      },
      (_, i) => ({
        id: i,
        startX: Math.random() * 100,
        size: Math.random() * 18 + 10,
        duration: Math.random() * 12 + 10,
        delay: Math.random() * 8,
        driftX: (Math.random() - 0.5) * 200,
        rotation: Math.random() * 720 - 360,
        color: PETAL_COLORS[Math.floor(Math.random() * PETAL_COLORS.length)],
        opacity: Math.random() * 0.4 + 0.3
      })
    );
  }, [count]);
  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden z-0">
      {petals.map((petal) =>
      <motion.div
        key={petal.id}
        className="absolute"
        style={{
          left: `${petal.startX}%`,
          top: -30
        }}
        animate={{
          y: [
          0,
          typeof window !== 'undefined' ? window.innerHeight + 60 : 900],

          x: [0, petal.driftX],
          rotate: [0, petal.rotation],
          opacity: [0, petal.opacity, petal.opacity, 0]
        }}
        transition={{
          duration: petal.duration,
          delay: petal.delay,
          repeat: Infinity,
          ease: 'easeInOut'
        }}>

          <svg
          width={petal.size}
          height={petal.size * 1.3}
          viewBox="0 0 30 40"
          fill="none">

            <path
            d="M15 0C15 0 30 12 28 25C26 38 15 40 15 40C15 40 4 38 2 25C0 12 15 0 15 0Z"
            fill={petal.color}
            opacity={0.85} />

            <path
            d="M15 5C15 5 22 15 21 24C20 33 15 36 15 36"
            stroke={petal.color}
            strokeWidth="0.5"
            opacity={0.4}
            fill="none" />

          </svg>
        </motion.div>
      )}
    </div>);

}