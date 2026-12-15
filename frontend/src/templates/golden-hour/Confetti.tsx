import { useMemo } from 'react';
import { motion } from 'framer-motion';
interface ConfettiProps {
  isActive: boolean;
}
const colors = ['#C9A96E', '#722F37', '#F4E4E0', '#D4AF37', '#E8B4B8'];
const shapes = ['circle', 'square', 'rectangle'];
const generateConfetti = (count: number) => {
  return Array.from(
    {
      length: count
    },
    (_, i) => ({
      id: i,
      color: colors[Math.floor(Math.random() * colors.length)],
      shape: shapes[Math.floor(Math.random() * shapes.length)],
      startX: Math.random() * 100,
      delay: Math.random() * 0.5,
      duration: 2 + Math.random() * 2,
      size: 6 + Math.random() * 8,
      rotation: Math.random() * 360
    })
  );
};
export function Confetti({ isActive }: ConfettiProps) {
  const confettiPieces = useMemo(() => generateConfetti(40), []);
  if (!isActive) return null;
  return (
    <div className="fixed inset-0 pointer-events-none overflow-hidden z-50">
      {confettiPieces.map((piece) =>
      <motion.div
        key={piece.id}
        className={`absolute ${piece.shape === 'circle' ? 'rounded-full' : piece.shape === 'square' ? 'rounded-sm' : 'rounded-[1px]'}`}
        style={{
          backgroundColor: piece.color,
          width: piece.shape === 'rectangle' ? piece.size * 1.5 : piece.size,
          height: piece.shape === 'rectangle' ? piece.size * 0.5 : piece.size,
          left: `${piece.startX}%`,
          top: '50%'
        }}
        initial={{
          y: 0,
          x: 0,
          opacity: 1,
          rotate: 0
        }}
        animate={{
          y: [0, -150, window.innerHeight],
          x: [(Math.random() - 0.5) * 100, (Math.random() - 0.5) * 200],
          opacity: [1, 1, 0],
          rotate: [
          piece.rotation,
          piece.rotation + 360 * (Math.random() > 0.5 ? 1 : -1)]

        }}
        transition={{
          duration: piece.duration,
          delay: piece.delay,
          ease: [0.25, 0.46, 0.45, 0.94]
        }} />

      )}
    </div>);

}