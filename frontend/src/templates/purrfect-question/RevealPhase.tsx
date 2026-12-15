import { useEffect, useState } from 'react';
import type { PurrfectQuestionContent } from './content';
import { motion, AnimatePresence } from 'framer-motion';
import { CatHost } from './CatHost';
import { SpeechBubble } from './SpeechBubble';
import { Button } from './Button';
import { Confetti } from './Confetti';
import { Sparkles } from './Sparkles';
export function RevealPhase({ content }: { content: PurrfectQuestionContent }) {
  const [accepted, setAccepted] = useState(false);
  const [showNag, setShowNag] = useState(false);
  const [rejectPos, setRejectPos] = useState({
    x: 0,
    y: 0
  });
  const [nagCount, setNagCount] = useState(0);
  const nagFromContent = content.nagMessages.filter(Boolean);
  const DEFAULT_NAGS = [
  'Um... what are you waiting for? 😼',
  'Hello?? The button is RIGHT THERE 👆',
  "You can't escape this... 😏",
  "I'm not going anywhere, meow~ 🐱"];
  const NAG_MESSAGES = nagFromContent.length ? nagFromContent : DEFAULT_NAGS;

  useEffect(() => {
    if (!accepted) {
      const timer = setTimeout(() => {
        setShowNag(true);
      }, 5000);
      const nagTimer = setInterval(() => {
        setNagCount((prev) => (prev + 1) % NAG_MESSAGES.length);
      }, 4000);
      return () => {
        clearTimeout(timer);
        clearInterval(nagTimer);
      };
    }
  }, [accepted, NAG_MESSAGES.length]);
  const dodgeRejectButton = () => {
    const newX = (Math.random() - 0.5) * 120;
    const newY = (Math.random() - 0.5) * 80;
    setRejectPos({
      x: newX,
      y: newY
    });
  };
  return (
    <>
      <Confetti active={accepted} />
      <motion.div
        initial={{
          opacity: 0,
          scale: 0.5
        }}
        animate={{
          opacity: 1,
          scale: 1
        }}
        transition={{
          type: 'spring',
          bounce: 0.5,
          duration: 0.8
        }}
        className="flex flex-col items-center justify-center min-h-[100dvh] px-3 py-6 md:p-4 z-10 relative">
        
        {/* Pulsing Aura */}
        <motion.div
          animate={{
            scale: [1, 1.15, 1],
            opacity: [0.2, 0.4, 0.2]
          }}
          transition={{
            repeat: Infinity,
            duration: 3
          }}
          className="absolute w-[90vw] h-[90vw] md:w-[600px] md:h-[600px] bg-gradient-to-br from-pastel-pink/40 via-pastel-lilac/30 to-pastel-blue/40 rounded-full blur-3xl -z-10" />
        

        <div className="max-w-[calc(100vw-1.5rem)] md:max-w-xl w-full flex flex-col items-center">
          <AnimatePresence mode="wait">
            {!accepted ?
            <motion.div
              key="reveal"
              initial={{
                opacity: 0,
                y: 30
              }}
              animate={{
                opacity: 1,
                y: 0
              }}
              exit={{
                opacity: 0,
                y: -50,
                scale: 0.9
              }}
              className="w-full relative">
              
                {/* Main Card */}
                <div className="bg-white/95 backdrop-blur-md rounded-[2rem] md:rounded-[3rem] shadow-2xl shadow-pink-200/50 relative overflow-hidden">
                  {/* Top gradient stripe */}
                  <div className="h-2 md:h-3 bg-gradient-to-r from-pastel-pink via-pastel-yellow to-pastel-blue" />

                  {/* Animated side accents */}
                  <div className="absolute top-0 left-0 w-2 h-full bg-gradient-to-b from-pastel-pink via-pastel-lilac to-pastel-blue opacity-60" />
                  <div className="absolute top-0 right-0 w-2 h-full bg-gradient-to-b from-pastel-blue via-pastel-yellow to-pastel-pink opacity-60" />

                  <div className="px-5 py-6 md:px-10 md:py-10">
                    {/* Congratulations Header */}
                    <div className="text-center mb-4 md:mb-6">
                      <motion.div
                      animate={{
                        scale: [1, 1.05, 1]
                      }}
                      transition={{
                        repeat: Infinity,
                        duration: 2
                      }}
                      className="text-3xl md:text-5xl mb-2">
                      
                        🎉🎊✨
                      </motion.div>

                      <Sparkles count={8} className="w-full">
                        <h1 className="font-bubblegum text-3xl md:text-6xl candy-text leading-tight">
                          {content.revealHeadline}
                        </h1>
                      </Sparkles>
                    </div>

                    <p className="font-nunito text-base md:text-2xl font-bold text-gray-600 text-center mb-2 md:mb-3">
                      {content.revealLead}
                    </p>

                    <motion.p
                    animate={{
                      scale: [1, 1.02, 1]
                    }}
                    transition={{
                      repeat: Infinity,
                      duration: 3
                    }}
                    className="font-bubblegum text-xl md:text-4xl text-center mb-5 md:mb-8 candy-text-fast leading-snug">
                    
                      {content.revealQuestion}
                    </motion.p>

                    <div className="text-center mb-4 md:mb-6 flex items-center justify-center gap-3">
                      <motion.span
                      animate={{
                        rotate: [0, 15, -15, 0],
                        y: [0, -5, 0]
                      }}
                      transition={{
                        repeat: Infinity,
                        duration: 2
                      }}
                      className="inline-block text-4xl md:text-6xl">
                      
                        😺
                      </motion.span>
                      <motion.span
                      animate={{
                        scale: [1, 1.3, 1]
                      }}
                      transition={{
                        repeat: Infinity,
                        duration: 1
                      }}
                      className="inline-block text-3xl md:text-5xl">
                      
                        💕
                      </motion.span>
                      <motion.span
                      animate={{
                        rotate: [0, -15, 15, 0],
                        y: [0, -5, 0]
                      }}
                      transition={{
                        repeat: Infinity,
                        duration: 2,
                        delay: 0.3
                      }}
                      className="inline-block text-4xl md:text-6xl">
                      
                        🐱
                      </motion.span>
                    </div>

                    {/* Cat host + Nag */}
                    <div className="flex justify-center mb-4 md:mb-6">
                      <div className="relative">
                        <AnimatePresence>
                          {showNag &&
                        <motion.div
                          key={nagCount}
                          initial={{
                            opacity: 0,
                            scale: 0.5,
                            y: 10
                          }}
                          animate={{
                            opacity: 1,
                            scale: 1,
                            y: 0
                          }}
                          exit={{
                            opacity: 0,
                            scale: 0.8
                          }}
                          className="absolute -top-[5.5rem] md:-top-24 left-1/2 -translate-x-1/2 w-44 md:w-52 z-30">
                          
                              <SpeechBubble
                            text={NAG_MESSAGES[nagCount % NAG_MESSAGES.length]}
                            tailPosition="bottom-left" />
                          
                            </motion.div>
                        }
                        </AnimatePresence>
                        <CatHost
                        pose="dancing"
                        className="w-28 h-28 md:w-44 md:h-44 drop-shadow-[0_8px_12px_rgba(255,182,193,0.5)]" />
                      
                      </div>
                    </div>

                    <p className="font-nunito text-[11px] md:text-sm text-gray-400 italic text-center mb-4 md:mb-6 px-2">
                      {content.finePrint}
                    </p>

                    {/* Buttons */}
                    <div className="relative flex flex-col items-center gap-3 min-h-[100px] md:min-h-[80px] overflow-hidden rounded-2xl py-2">
                      <Button
                      variant="danger"
                      onClick={() => setAccepted(true)}
                      className="text-lg md:text-2xl px-6 py-3 md:px-10 md:py-5 animate-bounce z-10 shadow-lg">
                      
                        {content.acceptLabel}
                      </Button>

                      <motion.div
                      animate={{
                        x: rejectPos.x,
                        y: rejectPos.y
                      }}
                      transition={{
                        type: 'spring',
                        stiffness: 500,
                        damping: 12
                      }}
                      className="z-20"
                      onHoverStart={dodgeRejectButton}
                      onTouchStart={(e) => {
                        e.preventDefault();
                        dodgeRejectButton();
                      }}>
                      
                        <button
                        className="font-nunito text-xs md:text-sm px-4 py-2 rounded-full bg-gray-100 text-gray-400 border border-dashed border-gray-300 hover:bg-gray-200 transition-colors cursor-pointer"
                        onClick={(e) => {
                          e.preventDefault();
                          dodgeRejectButton();
                        }}>
                        
                          {content.rejectLabel}
                        </button>
                      </motion.div>
                    </div>
                  </div>
                </div>

                {/* Floating decorations outside card */}
                <motion.div
                animate={{
                  y: [-8, 8, -8]
                }}
                transition={{
                  repeat: Infinity,
                  duration: 2.5
                }}
                className="absolute -top-4 -left-2 text-2xl md:text-3xl">
                
                  💖
                </motion.div>
                <motion.div
                animate={{
                  y: [6, -6, 6]
                }}
                transition={{
                  repeat: Infinity,
                  duration: 3
                }}
                className="absolute -top-3 -right-2 text-xl md:text-2xl">
                
                  ⭐
                </motion.div>
                <motion.div
                animate={{
                  y: [-5, 5, -5],
                  rotate: [0, 15, 0]
                }}
                transition={{
                  repeat: Infinity,
                  duration: 2
                }}
                className="absolute -bottom-3 -left-1 text-xl md:text-2xl">
                
                  🌸
                </motion.div>
                <motion.div
                animate={{
                  y: [5, -5, 5]
                }}
                transition={{
                  repeat: Infinity,
                  duration: 2.8
                }}
                className="absolute -bottom-4 -right-2 text-2xl md:text-3xl">
                
                  ✨
                </motion.div>
              </motion.div> :

            <motion.div
              key="accepted"
              initial={{
                opacity: 0,
                scale: 0.3,
                rotate: -15
              }}
              animate={{
                opacity: 1,
                scale: 1,
                rotate: 0
              }}
              transition={{
                type: 'spring',
                bounce: 0.6
              }}
              className="flex flex-col items-center gap-6 md:gap-8 w-full py-8">
              
                <motion.div
                animate={{
                  scale: [1, 1.1, 1]
                }}
                transition={{
                  repeat: Infinity,
                  duration: 1.5
                }}
                className="text-5xl md:text-7xl text-center">
                
                  🎉🥳🎊
                </motion.div>

                <Sparkles count={12}>
                  <h1 className="font-bubblegum text-3xl md:text-6xl text-center drop-shadow-lg px-4 candy-text leading-tight">
                    {content.successTitle}
                  </h1>
                </Sparkles>

                <motion.div
                animate={{
                  scale: [1, 1.2, 1]
                }}
                transition={{
                  repeat: Infinity,
                  duration: 1
                }}
                className="text-4xl md:text-6xl">
                
                  💖
                </motion.div>

                <div className="relative flex flex-col items-center w-full">
                  <div className="mb-4 w-full max-w-xs md:max-w-sm z-20">
                    <SpeechBubble text={content.successLine} />
                  </div>
                  <Sparkles count={10}>
                    <CatHost
                    pose="celebrating"
                    className="w-40 h-40 md:w-64 md:h-64 drop-shadow-[0_15px_25px_rgba(255,182,193,0.7)]" />
                  
                  </Sparkles>
                </div>
              </motion.div>
            }
          </AnimatePresence>
        </div>
      </motion.div>
    </>);

}