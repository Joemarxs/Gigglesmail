import React from 'react';
import { motion } from 'framer-motion';
interface SpeechBubbleProps {
  text: string;
  className?: string;
  tailPosition?: 'bottom-left' | 'bottom-right' | 'left' | 'right';
}
export function SpeechBubble({
  text,
  className = '',
  tailPosition = 'bottom-left'
}: SpeechBubbleProps) {
  const tailClasses = {
    'bottom-left':
    'bottom-[-16px] left-8 border-t-[16px] border-t-white border-l-[16px] border-l-transparent border-r-[16px] border-r-transparent',
    'bottom-right':
    'bottom-[-16px] right-8 border-t-[16px] border-t-white border-l-[16px] border-l-transparent border-r-[16px] border-r-transparent',
    left: 'left-[-16px] top-1/2 -translate-y-1/2 border-r-[16px] border-r-white border-t-[16px] border-t-transparent border-b-[16px] border-b-transparent',
    right:
    'right-[-16px] top-1/2 -translate-y-1/2 border-l-[16px] border-l-white border-t-[16px] border-t-transparent border-b-[16px] border-b-transparent'
  };
  const borderTailClasses = {
    'bottom-left':
    'bottom-[-22px] left-[28px] border-t-[20px] border-t-pastel-pink border-l-[20px] border-l-transparent border-r-[20px] border-r-transparent',
    'bottom-right':
    'bottom-[-22px] right-[28px] border-t-[20px] border-t-pastel-pink border-l-[20px] border-l-transparent border-r-[20px] border-r-transparent',
    left: 'left-[-22px] top-1/2 -translate-y-1/2 border-r-[20px] border-r-pastel-pink border-t-[20px] border-t-transparent border-b-[20px] border-b-transparent',
    right:
    'right-[-22px] top-1/2 -translate-y-1/2 border-l-[20px] border-l-pastel-pink border-t-[20px] border-t-transparent border-b-[20px] border-b-transparent'
  };
  return (
    <motion.div
      initial={{
        opacity: 0,
        scale: 0.8,
        y: 10
      }}
      animate={{
        opacity: 1,
        scale: 1,
        y: 0
      }}
      exit={{
        opacity: 0,
        scale: 0.8,
        y: 10
      }}
      transition={{
        type: 'spring',
        bounce: 0.5
      }}
      className={`relative animate-bounce-gentle ${className}`}>
      
      {/* Gradient Border Wrapper */}
      <div className="bg-gradient-to-br from-pastel-pink via-pastel-lilac to-pastel-blue p-1 rounded-[2rem] shadow-xl shadow-pink-200/50">
        {/* Inner White Bubble */}
        <div className="bg-white/95 backdrop-blur-sm rounded-[1.8rem] p-4 md:p-6 shadow-inner relative overflow-hidden">
          {/* Subtle inner top highlight */}
          <div className="absolute top-0 left-0 right-0 h-4 bg-gradient-to-b from-white to-transparent opacity-80 rounded-t-[1.8rem]" />

          <p className="font-nunito text-base md:text-xl font-bold text-gray-800 text-center leading-relaxed relative z-10">
            {text}
          </p>

          {/* Cute decorative elements */}
          <div className="absolute top-2 right-3 text-xs opacity-60 animate-pulse">
            ✨
          </div>
          <div className="absolute bottom-2 left-3 text-xs opacity-40">💕</div>
        </div>
      </div>

      {/* Tail */}
      <div className={`absolute w-0 h-0 z-10 ${tailClasses[tailPosition]}`} />
      {/* Border for tail */}
      <div
        className={`absolute w-0 h-0 z-0 ${borderTailClasses[tailPosition]}`} />
      
    </motion.div>);

}