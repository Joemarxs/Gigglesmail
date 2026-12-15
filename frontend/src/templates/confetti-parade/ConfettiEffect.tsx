import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
const colors = ['#FFB5A7', '#E0BBE4', '#FEC8D8', '#FFD700', '#87CEEB'];
interface Particle {
  id: number;
  x: number;
  y: number;
  color: string;
  rotation: number;
  scale: number;
}
export function ConfettiEffect() {
  const [particles, setParticles] = useState<Particle[]>([]);
  useEffect(() => {
    // Generate particles
    const particleCount = 50;
    const newParticles = Array.from({
      length: particleCount
    }).map((_, i) => ({
      id: i,
      x: Math.random() * 100,
      y: -10 - Math.random() * 20,
      color: colors[Math.floor(Math.random() * colors.length)],
      rotation: Math.random() * 360,
      scale: 0.5 + Math.random() * 0.5
    }));
    setParticles(newParticles);
  }, []);
  return <div className="fixed inset-0 pointer-events-none z-50 overflow-hidden">
      {particles.map(p => <motion.div key={p.id} initial={{
      x: `${p.x}vw`,
      y: `${p.y}vh`,
      rotate: p.rotation,
      opacity: 1
    }} animate={{
      y: '120vh',
      rotate: p.rotation + 360 + Math.random() * 180,
      x: `${p.x + (Math.random() * 10 - 5)}vw`
    }} transition={{
      duration: 4 + Math.random() * 3,
      ease: 'easeOut',
      delay: Math.random() * 0.5
    }} style={{
      position: 'absolute',
      width: '10px',
      height: '10px',
      backgroundColor: p.color,
      borderRadius: Math.random() > 0.5 ? '50%' : '2px'
    }} />)}
    </div>;
}