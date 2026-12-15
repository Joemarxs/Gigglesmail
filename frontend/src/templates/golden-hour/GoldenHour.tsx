import { sealChoiceOf } from '../shared/seals';
import { useState } from 'react';
import { motion } from 'framer-motion';
import { Envelope } from './Envelope';
import { Letter } from './Letter';
import { Confetti } from './Confetti';
import { AudioDock, useCardAudio } from '../shared/audio';
import { sfx } from '../shared/sfx';
import type { GoldenHourContent } from './content';

export default function GoldenHour({ content }: { content: GoldenHourContent }) {
  const [isEnvelopeOpen, setIsEnvelopeOpen] = useState(false);
  const audio = useCardAudio();
  const handleEnvelopeClick = () => {
    setIsEnvelopeOpen(true);
    audio.start();
    sfx.paper();
    window.setTimeout(() => sfx.chime(), 450);
  };
  return (
    <div className="tpl-golden-hour">
      {/* Background + Envelope layer */}
      <div className="relative w-full min-h-screen min-h-[100dvh] bg-gradient-to-br from-[#FFF8F0] via-[#F4E4E0] to-[#FFF8F0] flex items-center justify-center overflow-hidden">
        <div
          className="absolute inset-0 opacity-[0.03]"
          style={{
            backgroundImage: 'radial-gradient(circle at 2px 2px, #722F37 1px, transparent 0)',
            backgroundSize: '40px 40px'
          }} />

        {/* Floating Sparkles */}
        <motion.div
          className="absolute top-[20%] left-[15%] w-2 h-2 rounded-full bg-[#C9A96E]"
          animate={{ y: [0, -20, 0], opacity: [0.3, 0.8, 0.3] }}
          transition={{ duration: 3, repeat: Infinity }} />
        <motion.div
          className="absolute top-[30%] right-[20%] w-1.5 h-1.5 rounded-full bg-[#D4AF37]"
          animate={{ y: [0, -15, 0], opacity: [0.4, 1, 0.4] }}
          transition={{ duration: 2.5, repeat: Infinity, delay: 0.5 }} />
        <motion.div
          className="absolute bottom-[25%] left-[25%] w-2 h-2 rounded-full bg-[#F4E4E0]"
          animate={{ y: [0, -18, 0], opacity: [0.5, 0.9, 0.5] }}
          transition={{ duration: 3.5, repeat: Infinity, delay: 1 }} />

        <div className="relative z-10 flex items-center justify-center px-4">
          <Envelope seal={sealChoiceOf(content as unknown as Record<string, unknown>)}
            isOpen={isEnvelopeOpen}
            onClick={handleEnvelopeClick}
            label={content.envelopeLabel || `To: ${content.recipient}`}
            hint={content.sealHint || 'tap the seal ✨'} />
        </div>
      </div>

      {/* Outside the overflow-hidden container so fixed positioning works */}
      <Letter isVisible={isEnvelopeOpen} content={content} />
      <Confetti isActive={isEnvelopeOpen} />
      <AudioDock variant="gold" />
    </div>
  );
}
