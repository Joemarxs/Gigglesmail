import { useState } from 'react';
import { motion } from 'framer-motion';

/** Polaroids that drop onto the screen one by one; tap the top one to flip to the next. */
export function Moments({ title, photos }: { title: string; photos: { url: string; caption: string }[] }) {
  const [order, setOrder] = useState(() => photos.map((_, i) => i));
  const [flying, setFlying] = useState(false);
  const tilt = [-4, 3, -7, 5, -2, 6, -5, 4];
  const next = () => { if (flying || photos.length < 2) return; setFlying(true); window.setTimeout(() => { setOrder((o) => [...o.slice(1), o[0]]); setFlying(false); }, 380); };
  return (
    <motion.div className="absolute inset-0 z-20 flex flex-col items-center justify-center px-6 pb-24" style={{ background: 'rgba(24,10,10,.5)', backdropFilter: 'blur(4px)' }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.7 }}>
      <motion.p className="font-['Great_Vibes'] text-[#FFF6EC] text-[40px] sm:text-[52px] text-center mb-6" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3 }}>{title}</motion.p>
      <div className="relative w-[250px] h-[320px] sm:w-[290px] sm:h-[370px]">
        {order.slice(0, 4).map((idx, pos) => {
          const p = photos[idx]; const top = pos === 0;
          return (
            <motion.button key={idx} type="button" onClick={top ? next : undefined} tabIndex={top ? 0 : -1} aria-label={top ? 'Next photo' : undefined}
              className="absolute inset-0 bg-[#FBF6EC] p-3 pb-12 text-left" style={{ zIndex: 10 - pos, boxShadow: '0 18px 40px rgba(0,0,0,.5)' }}
              initial={{ y: -520, rotate: tilt[(idx + 3) % tilt.length] * 3, opacity: 0 }}
              animate={top && flying ? { x: 340, rotate: 26, opacity: 0 } : { x: 0, y: pos * -6, rotate: tilt[(idx + pos) % tilt.length], opacity: 1 }}
              transition={top && flying ? { duration: 0.38 } : { type: 'spring', stiffness: 70, damping: 11, delay: 0.5 + (photos.length - 1 - idx) * 0.28 }}>
              <img src={p.url} alt={p.caption || `Photo ${idx + 1}`} className="w-full h-full object-cover bg-[#eadfce]" draggable={false} />
              <span className="absolute left-3 right-3 bottom-3 font-['Great_Vibes'] text-[26px] text-[#5C4636] truncate">{p.caption}</span>
            </motion.button>
          );
        })}
      </div>
      {photos.length > 1 && <p className="font-['Cormorant_Garamond'] italic text-[18px] text-[#FFF3E4]/80 mt-5">tap a photo for the next one</p>}
    </motion.div>
  );
}
