import { useCallback, useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import { FloatingElements } from './FloatingElements';
import { LandingPhase } from './LandingPhase';
import { QuizPhase } from './QuizPhase';
import { LoadingPhase } from './LoadingPhase';
import { RevealPhase } from './RevealPhase';
import { AudioDock, useCardAudio } from '../shared/audio';
import type { PurrfectQuestionContent } from './content';

type Phase = 'landing' | 'quiz' | 'loading' | 'reveal';

export default function PurrfectQuestion({ content }: { content: PurrfectQuestionContent }) {
  const [phase, setPhase] = useState<Phase>('landing');
  const audio = useCardAudio();
  const handleLandingNext = useCallback(() => {
    // Music (and the voice note) start on the first button tap
    audio.start();
    setPhase('quiz');
  }, [audio]);
  const toLoading = useCallback(() => setPhase('loading'), []);
  const toReveal = useCallback(() => setPhase('reveal'), []);
  return (
    <div className="tpl-purrfect min-h-[100dvh] w-full relative overflow-hidden font-nunito selection:bg-pastel-pink selection:text-white">
      <FloatingElements />
      <AudioDock variant="pastel" />

      <AnimatePresence mode="wait">
        {phase === 'landing' && <LandingPhase key="landing" onNext={handleLandingNext} content={content} />}
        {phase === 'quiz' && <QuizPhase key="quiz" onComplete={toLoading} content={content} />}
        {phase === 'loading' && <LoadingPhase key="loading" onComplete={toReveal} content={content} />}
        {phase === 'reveal' && <RevealPhase key="reveal" content={content} />}
      </AnimatePresence>
    </div>
  );
}
