import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useCardAudio } from '../shared/audio';

import { Seal, type SealChoice } from '../shared/seals';
interface EnvelopeOpeningProps {
  seal?: SealChoice;
  children: React.ReactNode;
  title: string;
  hint: string;
}

export function EnvelopeOpening({ children, title, hint, seal }: EnvelopeOpeningProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [showContent, setShowContent] = useState(false);

  const audio = useCardAudio();

  const handleOpen = () => {
    if (isOpen) return;
    setIsOpen(true);
    audio.start();
    setTimeout(() => setShowContent(true), 1500);
  };

  return (
    <>
      <AnimatePresence>
        {!showContent && (
          <motion.div
            initial={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.8, delay: 0.5 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-gradient-to-br from-birthday-cream via-birthday-pink/20 to-birthday-lavender/20 p-4"
          >
            <div className="relative w-full max-w-2xl aspect-[3/2] perspective-1000">
              <motion.div
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ duration: 0.8, ease: 'easeOut' }}
                className="relative w-full h-full"
              >
                {/* Back of envelope */}
                <div className="absolute inset-0 bg-gradient-to-br from-amber-50 to-amber-100 rounded-lg shadow-2xl border border-amber-200/50">
                  <div
                    className="absolute inset-0 opacity-30 rounded-lg"
                    style={{
                      backgroundImage: `url("data:image/svg+xml,%3Csvg width='100' height='100' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noise'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' /%3E%3C/filter%3E%3Crect width='100' height='100' filter='url(%23noise)' opacity='0.05' /%3E%3C/svg%3E")`,
                    }}
                  />
                  <div className="absolute inset-4 border-2 border-amber-300/30 rounded"></div>
                </div>

                {/* Envelope Flap */}
                <motion.div
                  animate={isOpen ? { rotateX: -180 } : { rotateX: 0 }}
                  transition={{ duration: 1.2, ease: 'easeInOut' }}
                  style={{ transformOrigin: 'top center', transformStyle: 'preserve-3d' }}
                  className="absolute inset-x-0 top-0 h-1/2 bg-gradient-to-br from-amber-100 to-amber-200 rounded-t-lg shadow-xl border border-amber-200/50 z-10"
                >
                  <div className="absolute bottom-0 left-1/2 transform -translate-x-1/2 w-0 h-0 border-l-[100px] border-r-[100px] border-b-[60px] border-l-transparent border-r-transparent border-b-amber-50/50"></div>
                  <div
                    className="absolute inset-0 opacity-20 rounded-t-lg"
                    style={{
                      backgroundImage: `url("data:image/svg+xml,%3Csvg width='100' height='100' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noise'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' /%3E%3C/filter%3E%3Crect width='100' height='100' filter='url(%23noise)' opacity='0.05' /%3E%3C/svg%3E")`,
                    }}
                  />
                </motion.div>

                {/* Happy Birthday Text */}
                {!isOpen && (
                  <motion.div
                    className="absolute top-10 sm:top-12 md:top-16 left-1/2 transform -translate-x-1/2 text-center z-20 px-2 sm:px-4"
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 1, delay: 0.5 }}
                  >
                    <h1 className="text-xl sm:text-2xl md:text-3xl lg:text-4xl xl:text-5xl font-bold text-red-700 drop-shadow-lg break-words">
                      {title}
                    </h1>
                  </motion.div>
                )}

                {/* Wax Seal */}
                <motion.div
                  initial={{ scale: 0, rotate: -180 }}
                  animate={isOpen ? { scale: 0, opacity: 0, rotate: 180 } : { scale: 1, opacity: 1, rotate: 0 }}
                  transition={{ duration: 0.8, ease: 'backOut' }}
                  className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 z-20 cursor-pointer"
                  onClick={handleOpen}
                  role="button"
                  tabIndex={0}
                  aria-label="Open the envelope"
                  onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); handleOpen(); } }}
                >
                  <Seal sealColor={seal?.sealColor || 'burgundy'} sealMark={seal?.sealMark || 'crown'} sealInitial={seal?.sealInitial} size={104} className="hover:scale-110 transition-transform duration-300" />
                                    {!isOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 1.5, duration: 0.8 }}
                      className="absolute -bottom-16 left-1/2 transform -translate-x-1/2 whitespace-nowrap"
                    >
                      <motion.p
                        animate={{ scale: [1, 1.05, 1] }}
                        transition={{ duration: 2, repeat: Infinity }}
                        className="text-birthday-accent font-lz-serif italic text-lg drop-shadow-sm"
                      >
                        {hint}
                      </motion.p>
                    </motion.div>
                  )}
                </motion.div>
              </motion.div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Birthday Card Content */}
      <AnimatePresence>
        {showContent && (
          <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.8, ease: 'easeOut' }}>
            {children}
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
