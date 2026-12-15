import { motion } from 'framer-motion';
import { Seal, type SealChoice } from '../shared/seals';
interface EnvelopeProps {
  isOpen: boolean;
  onClick: () => void;
  label: string;
  hint: string;
  seal?: SealChoice;
}
export function Envelope({ isOpen, onClick, label, hint, seal }: EnvelopeProps) {
  return (
    <motion.div
      className="relative"
      initial={{
        scale: 1
      }}
      animate={{
        scale: isOpen ? 0.85 : 1,
        y: isOpen ? 100 : 0,
        opacity: isOpen ? 0 : 1
      }}
      transition={{
        duration: 0.6,
        ease: 'easeInOut'
      }}>
      
      {/* Envelope Body */}
      <div className="relative w-[280px] sm:w-[400px] md:w-[450px] h-[175px] sm:h-[250px] md:h-[280px] envelope-shadow rounded-sm bg-[#D5BCA3]">
        {/* Inside Back */}
        <div className="absolute inset-0 bg-[#C4A991] paper-texture rounded-sm overflow-hidden" />

        {/* Front Flaps - all pointer-events-none */}
        <div className="absolute inset-0 pointer-events-none overflow-hidden rounded-sm">
          <div
            className="absolute inset-0 bg-[#F9EFE5] paper-texture"
            style={{
              clipPath: 'polygon(0 0, 50% 55%, 0 100%)'
            }} />
          
          <div
            className="absolute inset-0 bg-[#F9EFE5] paper-texture"
            style={{
              clipPath: 'polygon(100% 0, 100% 100%, 50% 55%)'
            }} />
          
          <div
            className="absolute inset-0 bg-[#F4E4E0] paper-texture"
            style={{
              clipPath: 'polygon(0 100%, 50% 55%, 100% 100%)'
            }} />
          
        </div>

        {/* Address & Stamp - pointer-events-none */}
        <div className="absolute inset-0 pointer-events-none z-10">
          <div className="absolute top-3 right-3 sm:top-4 sm:right-4 w-8 h-10 sm:w-10 sm:h-12 border-2 border-dashed border-[#C9A96E] bg-[#FFF8F0] flex items-center justify-center opacity-80 rotate-2">
            <span className="text-[#722F37] text-xs sm:text-sm">♥</span>
          </div>
          <div className="absolute bottom-6 sm:bottom-10 left-1/2 -translate-x-1/2 font-['Cormorant_Garamond'] italic text-xl sm:text-3xl text-[#2D2D2D] opacity-80 whitespace-nowrap">
            {label}
          </div>
        </div>

        {/* Top Flap (Animated) - pointer-events-none */}
        <motion.div
          className="absolute top-0 left-0 w-full h-full origin-top z-20 pointer-events-none overflow-hidden rounded-sm"
          style={{
            transformStyle: 'preserve-3d'
          }}
          animate={{
            rotateX: isOpen ? -180 : 0
          }}
          transition={{
            duration: 0.8,
            ease: 'easeOut'
          }}>
          
          <div
            className="absolute inset-0 bg-[#FFF8F0] paper-texture pointer-events-none"
            style={{
              clipPath: 'polygon(0 0, 100% 0, 50% 55%)',
              backfaceVisibility: 'hidden'
            }} />
          
          <div
            className="absolute inset-0 bg-[#E8D5C4] paper-texture pointer-events-none"
            style={{
              clipPath: 'polygon(0 0, 100% 0, 50% 55%)',
              transform: 'rotateX(180deg)',
              backfaceVisibility: 'hidden'
            }} />
          
        </motion.div>

        {/* Wax Seal - OUTSIDE the flap, highest z-index, nothing can block it */}
        <motion.button
          type="button"
          aria-label="Open the envelope"
          className="absolute top-[45%] sm:top-[48%] left-1/2 z-30 w-[72px] h-[72px] rounded-full flex items-center justify-center cursor-pointer"
          style={{
            transform: 'translate(-50%, -50%)'
          }}
          onClick={(e) => {
            e.stopPropagation();
            if (!isOpen) onClick();
          }}
          animate={{
            scale: isOpen ? 0 : 1,
            opacity: isOpen ? 0 : 1,
            boxShadow: isOpen ?
            '0 0 0px rgba(201,169,110,0)' :
            [
            '0 0 0px rgba(201,169,110,0)',
            '0 0 20px rgba(201,169,110,0.6)',
            '0 0 0px rgba(201,169,110,0)']

          }}
          transition={{
            scale: {
              duration: 0.4
            },
            opacity: {
              duration: 0.4
            },
            boxShadow: {
              duration: 2,
              repeat: Infinity,
              ease: 'easeInOut'
            }
          }}
          whileHover={
          !isOpen ?
          {
            scale: 1.15
          } :
          {}
          }
          whileTap={
          !isOpen ?
          {
            scale: 0.9
          } :
          {}
          }>
          
          <Seal sealColor={seal?.sealColor || 'gold'} sealMark={seal?.sealMark || 'heart'} sealInitial={seal?.sealInitial} size={72} className="pointer-events-none" />
        </motion.button>
      </div>

      {/* Hint */}
      {!isOpen &&
      <motion.p
        className="absolute -bottom-10 sm:-bottom-12 left-1/2 -translate-x-1/2 text-[#722F37] text-xs sm:text-sm font-['Inter'] whitespace-nowrap pointer-events-none"
        animate={{
          opacity: [0.5, 1, 0.5]
        }}
        transition={{
          duration: 2,
          repeat: Infinity
        }}>
        
          {hint}
        </motion.p>
      }
    </motion.div>);

}