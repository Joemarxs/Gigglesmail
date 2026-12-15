import { sealChoiceOf } from '../shared/seals';
import { motion } from 'framer-motion';
import { HeroSection } from './HeroSection';
import { MessageCards } from './MessageCards';
import { MomentsSection } from './MomentsSection';
import { PersonalityHighlights } from './PersonalityHighlights';
import { PhotoGallery } from './PhotoGallery';
import { FloatingElements } from './FloatingElements';
import { ConfettiEffect } from './ConfettiEffect';
import { EnvelopeOpening } from './EnvelopeOpening';
import { AudioDock } from '../shared/audio';
import type { ConfettiParadeContent } from './content';

export default function ConfettiParade({ content }: { content: ConfettiParadeContent }) {
  return <div className="tpl-confetti-parade">
    <EnvelopeOpening seal={sealChoiceOf(content as unknown as Record<string, unknown>)} title={content.envelopeTitle} hint={content.openHint || 'Click to open ✨'}>
      <div className="min-h-screen bg-birthday-cream relative overflow-hidden selection:bg-birthday-coral selection:text-white">
        <FloatingElements />
        <ConfettiEffect />
        <AudioDock variant="candy" />

        <main className="relative z-10">
          <HeroSection content={content} />

          <div className="space-y-12 pb-32">
            <MessageCards content={content} />
            <MomentsSection content={content} />
            <PersonalityHighlights content={content} />
            <PhotoGallery content={content} />

            <motion.footer initial={{ opacity: 0 }} whileInView={{ opacity: 1 }} className="text-center py-20 px-4">
              {content.closingQuote && (
                <p className="font-lz-serif italic text-2xl text-birthday-text mb-4 max-w-3xl mx-auto">"{content.closingQuote}"</p>
              )}
              <p className="text-gray-500 text-sm">{content.footer}</p>
            </motion.footer>
          </div>
        </main>
      </div>
    </EnvelopeOpening>
  </div>;
}
