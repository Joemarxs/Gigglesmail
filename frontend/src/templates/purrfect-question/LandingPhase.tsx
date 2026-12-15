import { motion } from 'framer-motion';
import type { PurrfectQuestionContent } from './content';
import { CatHost } from './CatHost';
import { SpeechBubble } from './SpeechBubble';
import { Button } from './Button';
import { Sparkles } from './Sparkles';
interface LandingPhaseProps {
  onNext: () => void;
  content: PurrfectQuestionContent;
}
export function LandingPhase({ onNext, content }: LandingPhaseProps) {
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
        y: -20
      }}
      className="flex flex-col items-center justify-center min-h-[100dvh] p-4 z-10 relative overflow-hidden">
      
      <div className="max-w-[calc(100vw-2rem)] md:max-w-md w-full flex flex-col items-center gap-6 md:gap-8">
        {/* Decorative Ribbon/Banner */}
        <motion.div
          initial={{
            y: -50,
            opacity: 0
          }}
          animate={{
            y: 0,
            opacity: 1
          }}
          transition={{
            type: 'spring',
            bounce: 0.5,
            delay: 0.1
          }}
          className="bg-gradient-to-r from-pastel-pink via-pastel-lilac to-pastel-blue text-white px-6 py-1 rounded-full text-sm font-nunito font-bold shadow-sm mb-[-1rem] z-20">
          
          {content.welcomeBadge}
        </motion.div>

        <motion.div
          initial={{
            y: -20,
            opacity: 0,
            scale: 0.9
          }}
          animate={{
            y: 0,
            opacity: 1,
            scale: 1
          }}
          transition={{
            type: 'spring',
            bounce: 0.6,
            delay: 0.2
          }}>
          
          <Sparkles count={8}>
            <h1 className="font-bubblegum text-4xl md:text-6xl text-pastel-hotpink text-center drop-shadow-md mb-2 md:mb-4 leading-tight">
              {content.title}
              <br />
              <span className="text-pastel-blue text-2xl md:text-4xl relative inline-block">
                {content.subtitle}
                <motion.span
                  animate={{
                    rotate: [0, 15, -15, 0]
                  }}
                  transition={{
                    repeat: Infinity,
                    duration: 2
                  }}
                  className="absolute -right-6 -top-2 text-xl">
                  
                  ⭐
                </motion.span>
              </span>
            </h1>
          </Sparkles>
        </motion.div>

        <div className="relative w-full flex flex-col items-center mt-4">
          <motion.div
            initial={{
              scale: 0,
              opacity: 0
            }}
            animate={{
              scale: 1,
              opacity: 1
            }}
            transition={{
              type: 'spring',
              bounce: 0.5,
              delay: 0.6
            }}
            className="mb-4 w-full max-w-sm z-20">
            
            <SpeechBubble text={content.introLine} />
          </motion.div>

          <motion.div
            initial={{
              y: 50,
              opacity: 0
            }}
            animate={{
              y: 0,
              opacity: 1
            }}
            transition={{
              type: 'spring',
              bounce: 0.5,
              delay: 0.4
            }}>
            
            <Sparkles count={5}>
              <CatHost
                pose="waving"
                className="w-40 h-40 md:w-64 md:h-64 drop-shadow-[0_10px_15px_rgba(255,182,193,0.5)]" />
              
            </Sparkles>
          </motion.div>
        </div>

        <motion.div
          initial={{
            y: 20,
            opacity: 0
          }}
          animate={{
            y: 0,
            opacity: 1
          }}
          transition={{
            delay: 0.8
          }}
          className="flex flex-col sm:flex-row gap-4 md:gap-6 mt-2 md:mt-4 w-full sm:w-auto justify-center">
          
          <Button
            variant="primary"
            onClick={onNext}
            className="w-full sm:w-auto">
            
            {content.startYes}
          </Button>
          <Button
            variant="secondary"
            onClick={onNext}
            className="w-full sm:w-auto">
            
            {content.startNo}
          </Button>
        </motion.div>
      </div>
    </motion.div>);

}