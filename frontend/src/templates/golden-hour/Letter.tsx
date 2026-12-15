import { motion } from 'framer-motion';
import { RichText } from '../shared/RichText';
import type { GoldenHourContent } from './content';
interface LetterProps {
  isVisible: boolean;
  content: GoldenHourContent;
}
export function Letter({ isVisible, content }: LetterProps) {
  return (
    <motion.div
      className="fixed inset-0 z-20 flex items-center justify-center p-4 sm:p-6 md:p-8 pointer-events-none"
      initial={{
        opacity: 0
      }}
      animate={{
        opacity: isVisible ? 1 : 0
      }}
      transition={{
        duration: 0.3,
        delay: 0.4
      }}>
      
      <motion.div
        className={`w-full max-w-[92vw] sm:max-w-[500px] md:max-w-[600px] max-h-[85vh] sm:max-h-[80vh] overflow-y-auto ${isVisible ? 'pointer-events-auto' : 'pointer-events-none'}`}
        initial={{
          y: 60,
          scale: 0.92
        }}
        animate={{
          y: isVisible ? 0 : 60,
          scale: isVisible ? 1 : 0.92
        }}
        transition={{
          duration: 0.8,
          delay: 0.6,
          ease: 'easeOut'
        }}
        style={{
          WebkitOverflowScrolling: 'touch'
        }}>
        
        <div className="bg-[#FFF8F0] paper-texture letter-shadow rounded-sm p-5 sm:p-8 md:p-12 border-2 border-[#C9A96E]/30">
          {/* Decorative Top Border */}
          <div className="flex justify-center mb-4 sm:mb-6">
            <div className="w-12 sm:w-16 h-[2px] bg-gradient-to-r from-transparent via-[#C9A96E] to-transparent" />
          </div>

          {/* Letter Content */}
          <motion.div
            initial={{
              opacity: 0
            }}
            animate={{
              opacity: isVisible ? 1 : 0
            }}
            transition={{
              duration: 1,
              delay: 1
            }}
            className="space-y-4 sm:space-y-6">
            
            <h1 className="font-['Playfair_Display'] text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-bold text-[#722F37] text-center mb-4 sm:mb-8">
              {content.headline}
            </h1>

            <div className="font-['Cormorant_Garamond'] text-base sm:text-lg md:text-xl lg:text-2xl text-[#2D2D2D] leading-relaxed space-y-4 sm:space-y-6">
              {content.tagline && (
                <p className="text-center italic text-[#722F37] font-['Playfair_Display'] text-lg sm:text-xl md:text-2xl">
                  {content.tagline}
                </p>
              )}

              {content.paragraphs.filter(Boolean).map((paragraph, i) => (
                <p key={i} className="whitespace-pre-line">
                  <RichText text={paragraph} />
                </p>
              ))}

              <p className="pt-2 sm:pt-4 font-['Playfair_Display'] text-xl sm:text-2xl md:text-3xl text-[#722F37]">
                {content.closing}
                {content.closing && content.signature && <br />}
                <span className="italic">{content.signature}</span>
              </p>
            </div>
          </motion.div>

          {/* Decorative Bottom Border */}
          <div className="flex justify-center mt-4 sm:mt-8">
            <div className="w-12 sm:w-16 h-[2px] bg-gradient-to-r from-transparent via-[#C9A96E] to-transparent" />
          </div>
        </div>
      </motion.div>
    </motion.div>);

}