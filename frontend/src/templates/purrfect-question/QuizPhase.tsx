import React, { useState } from 'react';
import type { PurrfectQuestionContent } from './content';
import { motion, AnimatePresence } from 'framer-motion';
import { CatHost, Pose } from './CatHost';
import { SpeechBubble } from './SpeechBubble';
import { Button } from './Button';
import { Sparkles } from './Sparkles';
interface QuizPhaseProps {
  onComplete: () => void;
  content: PurrfectQuestionContent;
}
const DEFAULT_QUESTIONS = [
{
  text: 'Do you like kittens?',
  pose: 'tilting' as Pose,
  reaction: 'Aww, yay! 💕',
  icon: '🐱'
},
{
  text: 'Are you awesome?',
  pose: 'jumping' as Pose,
  reaction: 'I knew it! ✨',
  icon: '✨'
},
{
  text: 'Are you cute?',
  pose: 'dancing' as Pose,
  reaction: 'Hehe, so cute! 🌸',
  icon: '🌸'
},
{
  text: 'Do you have a cute smile?',
  pose: 'celebrating' as Pose,
  reaction: 'The cutest! 😻',
  icon: '💕'
},
{
  text: 'Do you trust me?',
  pose: 'tilting' as Pose,
  reaction: 'Purrfect... 😼',
  icon: '😺'
}];

export function QuizPhase({ onComplete, content }: QuizPhaseProps) {
  const QUESTIONS = content.questions.filter((q) => q.text).length
    ? content.questions.filter((q) => q.text)
    : DEFAULT_QUESTIONS;
  const safeIndex = (i: number) => Math.min(i, QUESTIONS.length - 1);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isAnimatingReaction, setIsAnimatingReaction] = useState(false);
  const [kittenPose, setKittenPose] = useState<Pose>('idle');
  const [burstPos, setBurstPos] = useState<{
    x: number;
    y: number;
  } | null>(null);
  const handleAnswer = (e: React.MouseEvent) => {
    const rect = (e.target as HTMLElement).getBoundingClientRect();
    setBurstPos({
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2
    });
    setIsAnimatingReaction(true);
    setKittenPose(QUESTIONS[safeIndex(currentIndex)].pose);
    setTimeout(() => {
      setIsAnimatingReaction(false);
      setKittenPose('idle');
      setBurstPos(null);
      if (safeIndex(currentIndex) < QUESTIONS.length - 1) {
        setCurrentIndex((prev) => prev + 1);
      } else {
        onComplete();
      }
    }, 1500);
  };
  const handleBack = () => {
    if (currentIndex > 0 && !isAnimatingReaction) {
      setCurrentIndex((prev) => prev - 1);
    }
  };
  return (
    <motion.div
      initial={{
        opacity: 0,
        scale: 0.9
      }}
      animate={{
        opacity: 1,
        scale: 1
      }}
      exit={{
        opacity: 0,
        scale: 1.1
      }}
      className="flex flex-col items-center justify-center min-h-[100dvh] p-4 z-10 relative">
      
      {/* Sparkle Burst on Click */}
      <AnimatePresence>
        {burstPos &&
        <motion.div
          initial={{
            opacity: 1
          }}
          exit={{
            opacity: 0
          }}
          className="fixed pointer-events-none z-50"
          style={{
            left: burstPos.x,
            top: burstPos.y
          }}>
          
            {Array.from({
            length: 8
          }).map((_, i) =>
          <motion.div
            key={i}
            initial={{
              x: 0,
              y: 0,
              scale: 0
            }}
            animate={{
              x: Math.cos(i * 45 * Math.PI / 180) * 60,
              y: Math.sin(i * 45 * Math.PI / 180) * 60,
              scale: [0, 1.5, 0],
              rotate: 180
            }}
            transition={{
              duration: 0.6,
              ease: 'easeOut'
            }}
            className="absolute text-xl">
            
                ✨
              </motion.div>
          )}
          </motion.div>
        }
      </AnimatePresence>

      <div className="max-w-[calc(100vw-2rem)] md:max-w-md w-full flex flex-col items-center gap-4 md:gap-8">
        <div className="relative w-full flex flex-col items-center">
          <div className="mb-4 md:mb-8 w-full max-w-sm z-20">
            <SpeechBubble
              text={
              isAnimatingReaction ?
              QUESTIONS[safeIndex(currentIndex)].reaction :
              content.quizIntro
              } />
            
          </div>
          <Sparkles count={isAnimatingReaction ? 10 : 3}>
            <CatHost
              pose={kittenPose}
              className="w-36 h-36 md:w-56 md:h-56 drop-shadow-[0_10px_15px_rgba(255,182,193,0.5)]" />
            
          </Sparkles>
        </div>

        <div className="w-full bg-white/90 backdrop-blur-md p-5 md:p-8 rounded-[2rem] shadow-xl shadow-blue-200/50 border-4 border-pastel-blue text-center relative overflow-hidden group">
          {/* Animated rainbow border effect on active state */}
          <div className="absolute inset-0 bg-gradient-to-r from-pastel-pink via-pastel-yellow to-pastel-blue opacity-20 animate-rainbow pointer-events-none" />

          <AnimatePresence mode="wait">
            <motion.div
              key={currentIndex}
              initial={{
                opacity: 0,
                x: 50
              }}
              animate={{
                opacity: 1,
                x: 0
              }}
              exit={{
                opacity: 0,
                x: -50
              }}
              className="flex flex-col items-center gap-5 md:gap-8 relative z-10">
              
              <h2 className="font-bubblegum text-2xl md:text-4xl text-gray-800 flex items-center justify-center gap-2">
                <span className="animate-bounce-gentle inline-block">
                  {QUESTIONS[safeIndex(currentIndex)].icon}
                </span>
                {QUESTIONS[safeIndex(currentIndex)].text}
              </h2>

              <div className="flex gap-3 md:gap-4 w-full justify-center">
                <Button
                  variant="primary"
                  onClick={handleAnswer}
                  disabled={isAnimatingReaction}
                  className="w-28 md:w-32">
                  
                  {content.yesLabel}
                </Button>
                <Button
                  variant="secondary"
                  onClick={handleAnswer}
                  disabled={isAnimatingReaction}
                  className="w-28 md:w-32">
                  
                  {content.noLabel}
                </Button>
              </div>
            </motion.div>
          </AnimatePresence>

          <div className="mt-5 md:mt-6 flex flex-col items-center gap-3 relative z-10">
            <div className="flex justify-center gap-2 text-sm md:text-base">
              {QUESTIONS.map((_, idx) =>
              <motion.span
                key={idx}
                animate={
                idx === currentIndex ?
                {
                  scale: [1, 1.2, 1],
                  transition: {
                    repeat: Infinity,
                    duration: 1.5
                  }
                } :
                {}
                }
                className={`transition-colors ${idx <= currentIndex ? 'text-pastel-hotpink' : 'text-gray-300 opacity-50'}`}>
                
                  {idx < currentIndex ?
                '🐾' :
                idx === currentIndex ?
                '🐾' :
                '○'}
                </motion.span>
              )}
            </div>

            <div className="h-6 flex items-center justify-center">
              {currentIndex > 0 &&
              <motion.button
                initial={{
                  opacity: 0
                }}
                animate={{
                  opacity: 1
                }}
                onClick={handleBack}
                disabled={isAnimatingReaction}
                className="text-gray-400 hover:text-pastel-hotpink font-nunito text-xs md:text-sm transition-colors flex items-center gap-1 bg-white/50 px-3 py-1 rounded-full">
                
                  <span>←</span> {content.backLabel}
                </motion.button>
              }
            </div>
          </div>
        </div>
      </div>
    </motion.div>);

}