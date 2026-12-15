import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { motion, useAnimationControls } from 'framer-motion';
import { AudioDock, useCardAudio } from '@/templates/shared/audio';
import { RichText } from '@/templates/shared/RichText';
import { Confetti } from '@/templates/shared/Confetti';
import { sfx } from '@/templates/shared/sfx';


interface PartyBarrelContent {
  recipient: string; sender: string; headline: string; age: string; sealHint: string; palette: string;
  paragraphs: string[]; wishesTitle: string; wishes: string[]; closing: string; signature: string;
}

const PARTY: Record<string, { bg: string; colors: string[]; ink: string; label: string }> = {
  party: { bg: 'linear-gradient(180deg,#FFE9A8 0%,#FFC7D9 55%,#C9B8FF 100%)', colors: ['#FF5A7A', '#FFC93C', '#3DB8F5', '#6BD66B', '#B070F0'], ink: '#8A2B58', label: 'Rainbow party' },
  pinkgold: { bg: 'linear-gradient(180deg,#FFF1E6 0%,#FFD6E0 60%,#F6B6C8 100%)', colors: ['#F28BA8', '#E9B64B', '#FFF0C8', '#F7A6BF', '#D9923A'], ink: '#8F3050', label: 'Pink and gold' },
  bluesilver: { bg: 'linear-gradient(180deg,#E6F1FF 0%,#BBD4F5 60%,#8FB2E6 100%)', colors: ['#4F7FC4', '#C8D3E6', '#8FB2E6', '#FFFFFF', '#2C4F8F'], ink: '#1F3A6E', label: 'Blue and silver' },
};

const P = '/pack/party-barrel/';
/** Everything is placed in "plate units": the room picture is 2576 wide and 2299 tall. */
const PW = 2576, PH = 2299;
const px = (x: number) => `${(x / PW) * 100}%`;
const py = (y: number) => `${(y / PH) * 100}%`;
const BARREL = { x: 835, y: 749, w: 908, h: 1204 };
const LID = { x: 940, y: 780, w: 720, h: 160 };
const MOUTH = { x: 1297, y: 850 };

type Item = { src: string; w: number; to: { x: number; y: number }; kind: 'balloon' | 'land'; rot: number; delay: number };
const ITEMS: Item[] = [
  { src: 'i_red', w: 360, to: { x: 985, y: 680 }, kind: 'balloon', rot: -7, delay: 0.05 },
  { src: 'i_gold', w: 340, to: { x: 1150, y: 450 }, kind: 'balloon', rot: 4, delay: 0.14 },
  { src: 'i_teal', w: 340, to: { x: 1440, y: 500 }, kind: 'balloon', rot: -5, delay: 0.2 },
  { src: 'i_pink', w: 330, to: { x: 1610, y: 720 }, kind: 'balloon', rot: 8, delay: 0.1 },
  { src: 'i_gift', w: 330, to: { x: 930, y: 2010 }, kind: 'land', rot: -12, delay: 0.2 },
  { src: 'i_hat', w: 270, to: { x: 1690, y: 1990 }, kind: 'land', rot: 16, delay: 0.26 },
  { src: 'i_horn', w: 330, to: { x: 1420, y: 2110 }, kind: 'land', rot: 38, delay: 0.3 },
  { src: 'i_str_blue', w: 190, to: { x: 1120, y: 2120 }, kind: 'land', rot: 25, delay: 0.14 },
  { src: 'i_str_orange', w: 180, to: { x: 1660, y: 1900 }, kind: 'land', rot: -30, delay: 0.22 },
  { src: 'i_str_purple', w: 190, to: { x: 1230, y: 2170 }, kind: 'land', rot: 12, delay: 0.32 },
];

function useFit(ref: React.RefObject<HTMLElement>) {
  const calc = (w: number, h: number) => Math.max(0.05, Math.min(h / (PH * (w / h > 1.25 ? 0.92 : 1)), (w * 0.94) / BARREL.w));
  const [s, setS] = useState(() => calc(window.innerWidth, window.innerHeight));
  useLayoutEffect(() => {
    const el = ref.current; if (!el) return;
    const ro = new ResizeObserver(() => setS(calc(el.clientWidth, el.clientHeight)));
    ro.observe(el); setS(calc(el.clientWidth, el.clientHeight));
    return () => ro.disconnect();
  }, [ref]);
  return s;
}

export default function PartyBarrel({ content }: { content: PartyBarrelContent }) {
  const audio = useCardAudio();
  const pal = PARTY[content.palette] || PARTY.party;
  const [taps, setTaps] = useState(0);
  const [popped, setPopped] = useState(false);
  const [showCard, setShowCard] = useState(false);
  const barrel = useAnimationControls();
  const bottom = useRef<HTMLDivElement>(null);
  const section = useRef<HTMLElement>(null);
  const busy = useRef(false);
  const s = useFit(section);
  const wishes = (content.wishes || []).filter(Boolean);

  const rattle = (a: number) => barrel.start({ x: [0, -a, a, -a * 0.7, a * 0.5, 0].map((v) => `${v}%`), rotate: [0, -a * 0.9, a * 0.9, -a * 0.6, a * 0.35, 0], y: [0, -a * 0.4, 0, -a * 0.2, 0, 0].map((v) => `${v}%`), transition: { duration: 0.5, ease: 'easeInOut' } });
  const tap = () => {
    if (popped || busy.current) return;
    audio.start();
    const n = taps + 1;
    setTaps(n);
    if (n < 3) { sfx.knock(1); void rattle(1.2 + n * 1.1); return; }
    busy.current = true; sfx.crack(); void rattle(5);
    window.setTimeout(() => { sfx.pop(); sfx.chime(); setPopped(true); void barrel.start({ y: ['0%', '-3.5%', '0%'], scaleY: [1, 1.025, 0.985, 1], transition: { duration: 0.5, times: [0, 0.35, 1] } }); }, 520);
  };
  useEffect(() => {
    if (!popped) return;
    const t = window.setTimeout(() => setShowCard(true), 4200);
    return () => window.clearTimeout(t);
  }, [popped]);
  useEffect(() => { if (showCard) bottom.current?.scrollIntoView({ behavior: 'smooth' }); }, [showCard]);

  const left = Math.max(0, 3 - taps);
  return (
    <div className="tpl-barrel relative w-full h-screen h-[100dvh] overflow-y-auto overflow-x-hidden overscroll-contain" style={{ background: '#d2c3b0' }}>
      <section ref={section} className="relative h-[100dvh] overflow-hidden" style={{ background: '#d2c3b0' }}>
        <div className="absolute" style={{ left: '50%', top: '50%', width: PW * s, height: PH * s, transform: 'translate(-50%,-50%)' }}>
          {/* the empty room, repeated sideways so it always fills the screen */}
          <img src={`${P}plate.webp`} alt="" draggable={false} className="absolute select-none pointer-events-none max-w-none" style={{ left: '-100%', top: 0, width: '300%', height: '100%' }} />
          {/* where the barrel touches the floor */}
          <div className="absolute pointer-events-none" style={{ left: px(BARREL.x - 90), top: py(1815), width: px(BARREL.w + 180), height: py(260), background: 'radial-gradient(ellipse 50% 50% at 50% 50%, rgba(35,18,6,.62), rgba(35,18,6,.3) 55%, transparent 74%)' }} />

          {/* only the barrel moves when it is knocked */}
          <motion.div className="absolute" animate={barrel} style={{ left: px(BARREL.x), top: py(BARREL.y), width: px(BARREL.w), height: py(BARREL.h), transformOrigin: '50% 97%' }}>
            <img src={`${P}barrel.webp`} alt="A wooden party barrel" draggable={false} className="absolute inset-0 w-full h-full select-none pointer-events-none" />
            <motion.img src={`${P}lid.webp`} alt="" draggable={false} className="absolute select-none pointer-events-none"
              style={{ left: `${((LID.x - BARREL.x) / BARREL.w) * 100}%`, top: `${((LID.y - BARREL.y) / BARREL.h) * 100}%`, width: `${(LID.w / BARREL.w) * 100}%`, transformOrigin: '50% 60%', filter: 'drop-shadow(0 6px 8px rgba(30,15,5,.45))' }}
              initial={false} animate={popped ? { y: ['0%', '-520%', '-1500%'], x: ['0%', '55%', '210%'], rotate: [0, 22, 80], scale: [1, 1.06, 0.9], opacity: [1, 1, 0] } : { y: 0, x: 0, rotate: 0, scale: 1, opacity: 1 }}
              transition={popped ? { duration: 1.1, ease: 'easeOut', times: [0, 0.35, 1] } : { duration: 0 }} />
          </motion.div>

          {popped && (
            <>
              <motion.img src={`${P}burst.webp`} alt="" draggable={false} className="absolute select-none pointer-events-none max-w-none" style={{ left: px(MOUTH.x), top: py(MOUTH.y), width: px(1500), x: '-50%', y: '-100%', transformOrigin: '50% 100%', zIndex: 5 }}
                initial={{ scale: 0.05, opacity: 0 }} animate={{ scale: [0.05, 1, 1.12, 1.25], opacity: [0, 1, 0.9, 0], y: ['-100%', '-104%', '-92%', '-78%'] }} transition={{ duration: 3.4, times: [0, 0.14, 0.55, 1], ease: 'easeOut' }} />
              {ITEMS.map((it, i) => {
                const mx = (MOUTH.x + it.to.x) / 2;
                const peakY = it.kind === 'balloon' ? it.to.y - 120 : MOUTH.y - 520 - (i % 3) * 90;
                return (
                  <motion.div key={it.src} style={{ position: 'absolute', width: px(it.w), x: '-50%', y: '-50%', zIndex: it.kind === 'balloon' ? 7 : 4, pointerEvents: 'none' } as any}
                    initial={{ left: px(MOUTH.x), top: py(MOUTH.y), scale: 0.2, rotate: 0, opacity: 0 }}
                    animate={{ left: [px(MOUTH.x), px(mx), px(it.to.x)], top: [py(MOUTH.y), py(peakY), py(it.to.y)], scale: [0.2, 1.05, 1], rotate: [0, it.rot * 2, it.rot], opacity: [0, 1, 1] }}
                    transition={{ delay: it.delay, duration: it.kind === 'balloon' ? 2 : 1.5, times: [0, 0.45, 1], ease: [0.2, 0.7, 0.35, 1] }}>
                    {it.kind === 'balloon'
                      ? <motion.img src={`${P}${it.src}.webp`} alt="" draggable={false} className="w-full select-none" style={{ transformOrigin: '50% 100%', filter: 'drop-shadow(0 8px 10px rgba(40,20,10,.22))' }} animate={{ y: ['0%', '-3%', '0%'], rotate: [0, i % 2 ? 3 : -3, 0] }} transition={{ duration: 3.6 + i * 0.5, repeat: Infinity, ease: 'easeInOut', delay: 2.2 }} />
                      : <img src={`${P}${it.src}.webp`} alt="" draggable={false} className="w-full select-none" style={{ filter: 'drop-shadow(0 6px 6px rgba(40,20,10,.38))' }} />}
                  </motion.div>
                );
              })}
              <motion.div className="absolute z-20 grid place-items-center rounded-full text-white font-extrabold shadow-xl" style={{ left: px(1390), top: py(1250), width: px(250), height: px(250), fontSize: `${Math.max(18, 100 * s)}px`, background: pal.colors[0] }} initial={{ scale: 0, rotate: -40 }} animate={{ scale: 1, rotate: 8 }} transition={{ type: 'spring', delay: 1.8 }} aria-label={`${content.age} years`}>{content.age}</motion.div>
            </>
          )}
          {!popped && <button type="button" onClick={tap} aria-label="Tap the barrel" className="absolute z-20 rounded-[18%] focus-visible:outline focus-visible:outline-2 focus-visible:outline-white" style={{ left: px(BARREL.x), top: py(BARREL.y), width: px(BARREL.w), height: py(BARREL.h) }} />}
        </div>

        <header className="absolute top-[4dvh] inset-x-0 text-center px-6 z-30 pointer-events-none">
          <motion.div animate={{ opacity: popped ? 0 : 1, y: popped ? -20 : 0 }} transition={{ duration: 0.6 }}>
            <h1 className="font-['Great_Vibes'] text-5xl leading-none" style={{ color: '#5a3320', textShadow: '0 1px 0 rgba(255,255,255,.55)' }}>A surprise for {content.recipient}</h1>
            <p className="font-hand text-2xl mt-2" style={{ color: '#5a3320' }}>from {content.sender}</p>
          </motion.div>
        </header>

        {popped && <Confetti colors={pal.colors} count={90} x={50} y={40} />}
        {!popped && (
          <p className="absolute bottom-[10dvh] sm:bottom-[3dvh] inset-x-0 text-center z-30 px-4" role="status">
            <span className="inline-block rounded-full px-5 py-1.5 font-['Great_Vibes'] text-3xl text-[#FFF3DC]" style={{ background: 'rgba(60,30,12,.55)', backdropFilter: 'blur(3px)' }}>{left === 3 ? content.sealHint : `${left} more…`}</span>
          </p>
        )}
        {showCard && <p className="absolute bottom-3 inset-x-0 text-center text-sm font-semibold z-30" style={{ color: '#FFF3DC', textShadow: '0 1px 3px rgba(0,0,0,.6)' }}>scroll for your card ↓</p>}
      </section>

      {popped && (
        <section ref={bottom} className="relative min-h-[100dvh] px-5 py-14 flex items-center" style={{ background: "linear-gradient(rgba(255,247,232,.80),rgba(255,247,232,.88)), url('/pack/party-barrel/room.webp') center/cover" }}>
          <div className="max-w-md mx-auto w-full space-y-10">
            <motion.div initial={{ opacity: 0, y: 30 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="rounded-xl bg-white/90 px-7 py-8 shadow-xl">
              <h2 className="font-['Great_Vibes'] text-5xl" style={{ color: pal.ink }}>{content.headline}</h2>
              <div className="mt-4 space-y-4 font-['Cormorant_Garamond'] text-[21px] leading-[1.5] text-[#3C2E3A]">
                {content.paragraphs.filter(Boolean).map((p, i) => <p key={i}><RichText text={p} strongClassName="font-bold" /></p>)}
              </div>
              <p className="font-['Cormorant_Garamond'] italic text-xl mt-5 text-[#6B5666]">{content.closing}</p>
              <p className="font-['Great_Vibes'] text-4xl" style={{ color: pal.ink }}>{content.signature}</p>
            </motion.div>
            {wishes.length > 0 && (
              <div>
                <h3 className="font-['Great_Vibes'] text-4xl text-center mb-5" style={{ color: pal.ink }}>{content.wishesTitle}</h3>
                <ul className="flex flex-wrap gap-3 justify-center">
                  {wishes.map((w, i) => (
                    <motion.li key={i} initial={{ opacity: 0, scale: 0.6, rotate: 0 }} whileInView={{ opacity: 1, scale: 1, rotate: i % 2 ? 2 : -2 }} viewport={{ once: true }} transition={{ type: 'spring', delay: i * 0.08 }}
                      className="rounded-full px-5 py-2.5 font-semibold text-white shadow-md text-[15px]" style={{ background: pal.colors[i % pal.colors.length] }}><RichText text={w} /></motion.li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </section>
      )}
      <AudioDock variant="candy" />
    </div>
  );
}
