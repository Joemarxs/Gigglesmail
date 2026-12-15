import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
interface SparklesProps {
  children: React.ReactNode;
  count?: number;
  className?: string;
}
const SPARKLE_COLORS = ['#FFB6C1', '#FFD700', '#87CEEB', '#DDA0DD', '#B5EAD7'];
const SparkleSVG = ({ color }: {color: string;}) =>
<svg
  width="16"
  height="16"
  viewBox="0 0 16 16"
  fill="none"
  xmlns="http://www.w3.org/2000/svg">
  
    <path
    d="M8 0C8 4.41828 4.41828 8 0 8C4.41828 8 8 11.5817 8 16C8 11.5817 11.5817 8 16 8C11.5817 8 8 4.41828 8 0Z"
    fill={color} />
  
  </svg>;

export function Sparkles({
  children,
  count = 6,
  className = ''
}: SparklesProps) {
  const [sparkles, setSparkles] = useState<
    {
      id: number;
      top: string;
      left: string;
      color: string;
      delay: number;
      scale: number;
    }[]>(
    []);
  useEffect(() => {
    const newSparkles = Array.from({
      length: count
    }).map((_, i) => ({
      id: i,
      top: `${Math.random() * 100}%`,
      left: `${Math.random() * 100}%`,
      color: SPARKLE_COLORS[Math.floor(Math.random() * SPARKLE_COLORS.length)],
      delay: Math.random() * 2,
      scale: 0.5 + Math.random() * 0.8
    }));
    setSparkles(newSparkles);
  }, [count]);
  return (
    <div className={`relative inline-block ${className}`}>
      {children}
      {sparkles.map((sparkle) =>
      <motion.div
        key={sparkle.id}
        className="absolute pointer-events-none z-10"
        style={{
          top: sparkle.top,
          left: sparkle.left
        }}
        initial={{
          scale: 0,
          opacity: 0,
          rotate: 0
        }}
        animate={{
          scale: [0, sparkle.scale, 0],
          opacity: [0, 1, 0],
          rotate: [0, 90, 180]
        }}
        transition={{
          duration: 1.5 + Math.random(),
          repeat: Infinity,
          delay: sparkle.delay,
          ease: 'easeInOut'
        }}>
        
          <SparkleSVG color={sparkle.color} />
        </motion.div>
      )}
    </div>);

}