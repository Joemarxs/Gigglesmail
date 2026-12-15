import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { AudioDock, useCardAudio } from '../shared/audio';
import { RichText, isSafeUrl } from '../shared/RichText';
import { FlowerDefs, FlowerShapes, type FlowerKind } from '../shared/flowers';
import { ScenePlayer, type SceneDef } from '../shared/three/story/ScenePlayer';
import { makeDoor, type DoorRig } from '../shared/three/objects/door';
import { makeHall, makeLiving, makeKitchen, type RoomRig } from '../shared/three/objects/rooms';
import { sfx } from '../shared/sfx';
import type { FrontDoorContent } from './content';

export const DOOR_COLORS: Record<string, { hi: string; base: string; lo: string; label: string }> = {
  sage: { hi: '#9DBD9B', base: '#6F9A73', lo: '#47694C', label: 'Sage green' },
  navy: { hi: '#4A6FA5', base: '#274472', lo: '#14284A', label: 'Navy' },
  rose: { hi: '#EFA3B1', base: '#D4738A', lo: '#9B4660', label: 'Rose' },
  mustard: { hi: '#F1C95E', base: '#D9A22B', lo: '#9C6F12', label: 'Mustard' },
  red: { hi: '#E0605C', base: '#B5322F', lo: '#7A1B1A', label: 'Cherry red' },
  teal: { hi: '#5CB8B2', base: '#2E8A86', lo: '#16524F', label: 'Teal' },
};

/** The closed door scene. Also used for the design tile. */

function Interior({ c }: { c: FrontDoorContent }) {
  const photos = (c.photos || []).filter((p) => isSafeUrl(p.url));
  const wishes = (c.wishes || []).filter(Boolean);
  const reveal = { initial: { opacity: 0, y: 26 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true, margin: '-50px' }, transition: { duration: 0.7 } };
  return (
    <motion.div className="relative min-h-screen min-h-[100dvh] bg-gradient-to-b from-[#FFF3DA] via-[#FBE3BC] to-[#F5CF9B] overflow-x-hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 1 }}>
      <div className="absolute inset-x-0 top-0 h-56 bg-[radial-gradient(ellipse_at_top,rgba(255,255,255,0.8),transparent_70%)]" aria-hidden />
      {[...Array(10)].map((_, i) => (
        <motion.span key={i} className="absolute rounded-full bg-white/80" style={{ left: `${(i * 37) % 100}%`, top: `${(i * 53) % 60}%`, width: 3 + (i % 3) * 2, height: 3 + (i % 3) * 2 }}
          animate={{ y: [0, -14, 0], opacity: [0.3, 0.9, 0.3] }} transition={{ duration: 4 + (i % 4), repeat: Infinity, delay: i * 0.4 }} aria-hidden />
      ))}
      <div className="relative z-10 max-w-md mx-auto px-6 pt-20 pb-24 space-y-16">
        <motion.section {...reveal} className="text-center">
          <h1 className="font-['Great_Vibes'] text-5xl text-[#7A3B1E] leading-tight">{c.welcomeTitle}</h1>
          <div className="mt-6 rounded-md bg-[#FFFDF8] px-7 py-8 text-left shadow-[0_10px_30px_rgba(120,70,20,0.18)] border border-[#EADFCB] space-y-4 font-['Cormorant_Garamond'] text-[21px] leading-[1.55] text-[#4A3B34]">
            {c.paragraphs.filter(Boolean).map((p, i) => <p key={i}><RichText text={p} strongClassName="font-bold" /></p>)}
            <p className="italic text-[#7A5A3E] pt-2">{c.closing}</p>
            <p className="font-['Great_Vibes'] text-4xl text-[#7A3B1E] -mt-2">{c.signature}</p>
          </div>
        </motion.section>
        {photos.length > 0 && (
          <motion.section {...reveal}>
            <h2 className="font-['Great_Vibes'] text-4xl text-center text-[#7A3B1E] mb-8">{c.photosTitle}</h2>
            <div className="relative grid grid-cols-2 gap-x-4 gap-y-8 pt-6">
              <div className="absolute left-0 right-0 top-2 h-px bg-[#8A6A4A]/50" aria-hidden />
              {photos.slice(0, 6).map((p, i) => (
                <motion.figure key={i} initial={{ rotate: 0 }} whileInView={{ rotate: i % 2 ? 3 : -3 }} viewport={{ once: true }} className="relative bg-[#FFFDF8] p-2 pb-8 shadow-md" style={{ transformOrigin: '50% 0' }}>
                  <span className="absolute -top-4 left-1/2 -translate-x-1/2 w-3 h-8 rounded bg-[#D9A864] shadow" aria-hidden />
                  <img src={p.url} alt={p.caption || `Photo ${i + 1}`} className="w-full aspect-[4/5] object-cover bg-[#eadfce]" />
                  <figcaption className="absolute bottom-1.5 inset-x-2 text-center font-hand text-lg text-[#6B5646] truncate">{p.caption}</figcaption>
                </motion.figure>
              ))}
            </div>
          </motion.section>
        )}
        {wishes.length > 0 && (
          <section>
            <h2 className="font-['Great_Vibes'] text-4xl text-center text-[#7A3B1E] mb-6">{c.wishesTitle}</h2>
            <ul className="space-y-3">
              {wishes.map((w, i) => (
                <motion.li key={i} initial={{ opacity: 0, x: i % 2 ? 30 : -30 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }} transition={{ duration: 0.6 }}
                  className="rounded-md bg-[#FFFDF8]/90 border border-[#EADFCB] px-5 py-3.5 font-['Cormorant_Garamond'] text-xl text-[#4A3B34] shadow-sm">
                  <span className="mr-2 text-[#D9A22B]" aria-hidden>✦</span><RichText text={w} />
                </motion.li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </motion.div>
  );
}

export default function FrontDoor({ content }: { content: FrontDoorContent }) {
  const audio = useCardAudio();
  const [inside, setInside] = useState(false);

  const paras = (content.paragraphs || []).filter(Boolean);
  const scenes = useMemo<SceneDef[]>(() => [
    { key: 'step', make: makeDoor({ color: content.doorColor }), sky: ['#2B2F5B', '#F0B58C'],
      async play(rig, b) {
        const r = rig as DoorRig; await b.say('Someone is home.', 1800);
        sfx.knock(1); const k = r.knock(); window.setTimeout(() => sfx.knock(2), 280); window.setTimeout(() => sfx.knock(3), 560); await k; await b.wait(700);
        void b.say(`Knock knock, ${content.recipient}…`, 1600); sfx.creak(); await r.open();
        await Promise.all([b.dolly({ pos: [0, 1.7, 3.2], target: [0, 1.5, -1] }, 2.6), b.wait(300)]); await b.say(`Welcome home, ${content.recipient}.`);
      } },
    { key: 'hall', make: makeHall(), sky: ['#0b1118', '#1f2b36'],
      async play(rig, b) { await b.say('It is dark in the hallway…', 1800); sfx.tap(); void b.dolly({ pos: [-1.2, 2.2, 6.4], target: [-1.4, 1.6, -1] }, 3); await (rig as RoomRig).light(); sfx.chime(); await b.say(paras[0] || 'We cannot wait to be the first knock at your door.'); } },
    { key: 'living', make: makeLiving(), sky: ['#1b1010', '#3a2420'],
      async play(rig, b) { await b.say('The living room is cold…', 1800); sfx.pop(); void b.dolly({ pos: [1.2, 2.1, 6.4], target: [1.2, 1.5, -1] }, 3); await (rig as RoomRig).light(); sfx.chime(); await b.say(paras[1] || 'May every room here be warm and full of laughter.'); } },
    { key: 'kitchen', make: makeKitchen(), sky: ['#2a2016', '#5a4630'],
      async play(rig, b) { await b.say('And the kettle is waiting…', 1800); sfx.tap(); void b.dolly({ pos: [-0.6, 2.0, 6.2], target: [-0.8, 1.2, 0] }, 3); await (rig as RoomRig).light(); sfx.chime(); await b.say(`${content.closing} ${content.signature}`); } },
  ], [content]);

  return (
    <div className="tpl-front-door relative w-full h-screen h-[100dvh] overflow-hidden">
      <FlowerDefs />
      {!inside ? (
        <ScenePlayer scenes={scenes} title={{ kicker: 'Welcome home', name: content.recipient, from: content.sender, button: 'Knock on the door' }} onStart={() => audio.start()} onDone={() => setInside(true)} />
      ) : (
        <div className="absolute inset-0 overflow-y-auto overscroll-contain"><Interior c={content} /></div>
      )}
      <AudioDock variant="pastel" />
    </div>
  );
}
