import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { AudioDock, useCardAudio } from '../shared/audio';
import { RichText } from '../shared/RichText';
import { ScenePlayer, type SceneDef } from '../shared/three/story/ScenePlayer';
import { makeGlobe, type GlobeRig } from '../shared/three/objects/globe';
import { makeCabinNight, type CabinRig } from '../shared/three/objects/cabin';
import { makeCozy, type RoomRig } from '../shared/three/objects/rooms';
import { Confetti } from '../shared/Confetti';
import { sfx } from '../shared/sfx';
import type { SnowGlobeContent } from './content';

export const SCENES = [{ value: 'cabin', label: 'Cosy cabin' }, { value: 'tree', label: 'Christmas tree' }, { value: 'snowman', label: 'Snowman' }];

export default function SnowGlobe({ content }: { content: SnowGlobeContent }) {
  const audio = useCardAudio();
  const [done, setDone] = useState(false);
  const [burst, setBurst] = useState(false);
  const paras = (content.paragraphs || []).filter(Boolean);
  const scenes = useMemo<SceneDef[]>(() => [
    { key: 'globe', make: makeGlobe({ scene: content.scene }), sky: ['#14224A', '#3C5C9A'], ink: '#FFF3DA',
      async play(rig, b) { await b.say(`A snow globe for ${content.recipient}.`, 2200); void b.dolly({ pos: [0, 2.2, 5.2], target: [0, 1.5, 0] }, 3.5); sfx.chime(); await (rig as GlobeRig).shake(); await b.wait(2200); await b.say('Something is glowing inside…', 2200); } },
    { key: 'cabin', make: makeCabinNight(), sky: ['#0c1533', '#2c4a82'], ink: '#FFF3DA',
      async play(rig, b) { await b.say('A little cabin, windows glowing.', 2400); void b.dolly({ pos: [0, 1.6, 5.6], target: [0, 1.0, 0] }, 4); await b.wait(1800); (rig as CabinRig).glowUp(); sfx.knock(2); await b.wait(1000); sfx.creak(); await b.say(`Come in out of the snow, ${content.recipient}.`); } },
    { key: 'cozy', make: makeCozy(), sky: ['#2a1810', '#4b2a18'], ink: '#FFF3DA',
      async play(rig, b) {
        await b.say('Warm in here, but the fire has gone out…', 2200); void b.dolly({ pos: [0.6, 2.0, 6.4], target: [0.4, 1.4, -0.5] }, 3.2); sfx.pop(); await (rig as RoomRig).light(); sfx.chime();
        await b.say(content.greeting); await b.say('There is a present under the tree for you.', 2200); sfx.pop(); setBurst(true); sfx.chime(); window.setTimeout(() => setBurst(false), 3500); await b.say(paras[0] || 'Merry Christmas.');
      } },
  ], [content]);

  if (!done) return (
    <div className="relative w-full h-screen h-[100dvh] overflow-hidden">
      <ScenePlayer scenes={scenes} title={{ kicker: 'A little snow for', name: content.recipient, from: content.sender, button: 'Shake the globe' }} onStart={() => audio.start()} onDone={() => setDone(true)} />
      {burst && <Confetti colors={['#C8262E', '#FFD66B', '#2F7D4E', '#FFFFFF']} count={80} x={50} y={55} />}
      <AudioDock variant="velvet" />
    </div>
  );
  return (
    <div className="relative w-full h-screen h-[100dvh] overflow-y-auto overflow-x-hidden overscroll-contain" style={{ background: 'linear-gradient(180deg,#14224A 0%,#24407A 60%,#3C5C9A 100%)' }}>
      <section className="min-h-[100dvh] px-5 py-16 flex items-center">
        <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} className="max-w-md mx-auto w-full rounded-xl bg-[#FFFDF6] px-7 py-9 shadow-2xl border-4 border-double border-[#C9A04A]">
          <h2 className="font-['Great_Vibes'] text-5xl text-[#9B2335]">{content.greeting}</h2>
          <div className="mt-4 space-y-4 font-['Cormorant_Garamond'] text-[21px] leading-[1.5] text-[#3C2E2A]">{paras.map((p, i) => <p key={i}><RichText text={p} /></p>)}</div>
          <p className="font-['Cormorant_Garamond'] italic text-xl mt-5 text-[#6B5650]">{content.closing}</p>
          <p className="font-['Great_Vibes'] text-4xl text-[#9B2335]">{content.signature}</p>
        </motion.div>
      </section>
      <AudioDock variant="velvet" />
    </div>
  );
}
