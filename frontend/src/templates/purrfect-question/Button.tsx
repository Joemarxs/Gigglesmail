import React, { useState } from 'react';
import { motion, AnimatePresence, type HTMLMotionProps } from 'framer-motion';
interface ButtonProps extends Omit<HTMLMotionProps<'button'>, 'children'> {
  variant?: 'primary' | 'secondary' | 'danger';
  children: React.ReactNode;
}
export function Button({
  variant = 'primary',
  children,
  className = '',
  disabled,
  ...props
}: ButtonProps) {
  const [isHovered, setIsHovered] = useState(false);
  const baseClasses =
  'font-bubblegum text-lg md:text-2xl px-5 py-3 md:px-8 md:py-4 rounded-full transition-all relative overflow-hidden group flex items-center justify-center gap-2';
  const variants = {
    primary:
    'bg-gradient-to-b from-pastel-pink to-pastel-hotpink text-white shadow-[0_6px_0_0_#d53f8c,0_10px_20px_rgba(255,105,180,0.4)]',
    secondary:
    'bg-gradient-to-b from-pastel-lightblue to-pastel-blue text-white shadow-[0_6px_0_0_#3182ce,0_10px_20px_rgba(135,206,235,0.4)]',
    danger:
    'bg-gradient-to-b from-pastel-lightyellow to-pastel-yellow text-gray-800 shadow-[0_6px_0_0_#d69e2e,0_10px_20px_rgba(255,215,0,0.4)]'
  };
  const disabledClasses =
  'opacity-60 cursor-not-allowed saturate-50 transform-none shadow-[0_2px_0_0_rgba(0,0,0,0.1)]';
  const emojis = {
    primary: '💖',
    secondary: '✨',
    danger: '🌟'
  };
  return (
    <motion.button
      whileHover={
      disabled ?
      {} :
      {
        scale: 1.05,
        y: -2
      }
      }
      whileTap={
      disabled ?
      {} :
      {
        scale: 0.95,
        y: 4,
        boxShadow: '0_0px_0_0_rgba(0,0,0,0.1)'
      }
      }
      onHoverStart={() => setIsHovered(true)}
      onHoverEnd={() => setIsHovered(false)}
      className={`${baseClasses} ${variants[variant]} ${disabled ? disabledClasses : ''} ${className}`}
      disabled={disabled}
      {...props}>
      
      {/* Glossy top highlight */}
      <div className="absolute top-0 left-0 right-0 h-1/3 bg-gradient-to-b from-white/40 to-transparent rounded-t-full pointer-events-none" />

      <span className="relative z-10 flex items-center gap-2 drop-shadow-sm">
        <span className="text-sm md:text-lg">{emojis[variant]}</span>
        {children}
      </span>

      {/* Hover Sparkle */}
      <AnimatePresence>
        {isHovered && !disabled &&
        <motion.div
          initial={{
            scale: 0,
            opacity: 0,
            rotate: -45
          }}
          animate={{
            scale: 1,
            opacity: 1,
            rotate: 0
          }}
          exit={{
            scale: 0,
            opacity: 0,
            rotate: 45
          }}
          className="absolute top-1 right-2 text-white text-xs pointer-events-none">
          
            ✦
          </motion.div>
        }
      </AnimatePresence>

      <div className="absolute inset-0 bg-white opacity-0 group-hover:opacity-10 transition-opacity pointer-events-none" />
    </motion.button>);

}