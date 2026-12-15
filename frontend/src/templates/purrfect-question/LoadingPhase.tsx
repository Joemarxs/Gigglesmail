import { useEffect, useState } from 'react';
import type { PurrfectQuestionContent } from './content';
import { motion } from 'framer-motion';
import { CatHost } from './CatHost';
import { SpeechBubble } from './SpeechBubble';
import { Sparkles } from './Sparkles';
interface LoadingPhaseProps {
  onComplete: () => void;
  content: PurrfectQuestionContent;
}
const DEFAULT_MESSAGES = [
'Analyzing cuteness levels...',
'Consulting the kitten council...',
'Reading your aura... ✨',
'Almost there, meow~'];

export function LoadingPhase({ onComplete, content }: LoadingPhaseProps) {
  const filtered = content.loadingMessages.filter(Boolean);
  const LOADING_MESSAGES = filtered.length ? filtered : DEFAULT_MESSAGES;
  const [msgIndex, setMsgIndex] = useState(0);
  useEffect(() => {
    const timer = setTimeout(() => {
      onComplete();
    }, 4000);
    const msgTimer = setInterval(() => {
      setMsgIndex((prev) => (prev + 1) % LOADING_MESSAGES.length);
    }, 1000);
    return () => {
      clearTimeout(timer);
      clearInterval(msgTimer);
    };
  }, [onComplete, LOADING_MESSAGES.length]);
  return (
    <motion.div
      initial={{
        opacity: 0
      }}
      animate={{
        opacity: 1
      }}
      exit={{
        opacity: 0,
        scale: 1.5,
        filter: 'blur(10px)'
      }}
      transition={{
        duration: 0.5
      }}
      className="flex flex-col items-center justify-center min-h-[100dvh] p-4 z-10 relative">
      
      {/* Pulsing background glow */}
      <motion.div
        animate={{
          opacity: [0.3, 0.6, 0.3],
          scale: [1, 1.1, 1]
        }}
        transition={{
          repeat: Infinity,
          duration: 2
        }}
        className="absolute inset-0 bg-gradient-to-tr from-pastel-pink/20 via-transparent to-pastel-blue/20 pointer-events-none" />
      

      <div className="max-w-[calc(100vw-2rem)] md:max-w-md w-full flex flex-col items-center gap-8 md:gap-12 relative z-10">
        <div className="relative w-full flex flex-col items-center">
          <div className="mb-6 md:mb-8 w-full max-w-sm">
            <SpeechBubble text={content.thinkingLine} />
          </div>

          <div className="relative">
            {/* Rotating Sparkle Ring */}
            <motion.div
              animate={{
                rotate: 360
              }}
              transition={{
                repeat: Infinity,
                duration: 4,
                ease: 'linear'
              }}
              className="absolute inset-[-40px] border-2 border-dashed border-pastel-pink/30 rounded-full">
              
              {[0, 60, 120, 180, 240, 300].map((deg) =>
              <div
                key={deg}
                className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2"
                style={{
                  transform: `rotate(${deg}deg) translateY(-80px)`
                }}>
                
                  ✨
                </div>
              )}
            </motion.div>

            <Sparkles count={8}>
              <CatHost
                pose="tilting"
                className="w-40 h-40 md:w-64 md:h-64 drop-shadow-[0_10px_15px_rgba(255,182,193,0.5)]" />
              
            </Sparkles>
          </div>
        </div>

        <div className="flex flex-col items-center gap-4 w-full max-w-xs bg-white/60 backdrop-blur-sm p-6 rounded-3xl shadow-lg border-2 border-white">
          <motion.h2
            key={msgIndex}
            initial={{
              opacity: 0,
              y: 10
            }}
            animate={{
              opacity: 1,
              y: 0
            }}
            className="font-bubblegum text-xl md:text-2xl text-pastel-hotpink text-center h-8">
            
            {LOADING_MESSAGES[msgIndex % LOADING_MESSAGES.length]}
          </motion.h2>

          <div className="flex gap-3 mb-2">
            {[0, 1, 2].map((i) =>
            <motion.div
              key={i}
              className="text-xl md:text-2xl text-pastel-hotpink drop-shadow-sm"
              animate={{
                y: [0, -15, 0],
                scale: [1, 1.2, 1]
              }}
              transition={{
                duration: 0.6,
                repeat: Infinity,
                delay: i * 0.2,
                ease: 'easeInOut'
              }}>
              
                ❤️
              </motion.div>
            )}
          </div>

          {/* Cute Progress Bar */}
          <div className="w-full h-3 bg-gray-100 rounded-full overflow-hidden shadow-inner">
            <motion.div
              initial={{
                width: '0%'
              }}
              animate={{
                width: '100%'
              }}
              transition={{
                duration: 4,
                ease: 'linear'
              }}
              className="h-full bg-gradient-to-r from-pastel-pink via-pastel-yellow to-pastel-blue rounded-full" />
            
          </div>
        </div>
      </div>
    </motion.div>);

}