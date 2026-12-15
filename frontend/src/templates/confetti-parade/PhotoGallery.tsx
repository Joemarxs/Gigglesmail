import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X } from 'lucide-react';
import { isSafeUrl } from '../shared/RichText';
import type { ConfettiParadeContent } from './content';

export function PhotoGallery({ content }: { content: ConfettiParadeContent }) {
  const photos = content.photos.filter((p) => isSafeUrl(p.url));
  const [selected, setSelected] = useState<number | null>(null);
  if (!photos.length) return null;
  const current = selected !== null ? photos[selected] : null;
  return <section className="py-20 px-4 max-w-7xl mx-auto">
      <div className="text-center mb-16">
        <h2 className="text-4xl md:text-5xl font-bold text-birthday-text mb-4">{content.photosTitle}</h2>
        {content.photosIntro && <p className="text-gray-600 text-lg">{content.photosIntro}</p>}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
        {photos.map((photo, i) => <motion.button type="button" key={i} layoutId={`photo-${i}`} onClick={() => setSelected(i)}
          whileHover={{ scale: 1.03, y: -5 }} initial={{ opacity: 0, scale: 0.9 }} whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: true }} transition={{ duration: 0.5 }}
          className="cursor-pointer overflow-hidden rounded-xl shadow-lg aspect-[3/4] relative group text-left">
            <img src={photo.url} alt={photo.caption || 'Memory'} loading="lazy" className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110" />
            {photo.caption && (
              <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-end p-6">
                <p className="text-white font-lz-serif text-lg">{photo.caption}</p>
              </div>
            )}
          </motion.button>)}
      </div>

      <AnimatePresence>
        {current && <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm" onClick={() => setSelected(null)}>
            <motion.div layoutId={`photo-${selected}`} className="relative max-w-4xl w-full max-h-[90vh] rounded-2xl overflow-hidden bg-white" onClick={e => e.stopPropagation()}>
              <button onClick={() => setSelected(null)} aria-label="Close photo" className="absolute top-4 right-4 z-10 p-2 bg-white/20 hover:bg-white/40 rounded-full text-white transition-colors">
                <X className="w-6 h-6" />
              </button>
              <div className="flex flex-col h-full">
                <div className="flex-1 overflow-hidden bg-black flex items-center justify-center">
                  <img src={current.url} alt={current.caption || 'Memory'} className="max-w-full max-h-[80vh] object-contain" />
                </div>
                {current.caption && (
                  <div className="p-6 bg-white text-center">
                    <h3 className="text-2xl font-lz-serif text-birthday-text">{current.caption}</h3>
                  </div>
                )}
              </div>
            </motion.div>
          </motion.div>}
      </AnimatePresence>
    </section>;
}
