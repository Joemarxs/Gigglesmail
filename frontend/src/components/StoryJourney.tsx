import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, useMotionValue, useMotionValueEvent, useScroll, useTransform } from 'framer-motion';
import { DesignArt } from './Stamp';
import type { CardTemplateInfo } from '../lib/types';

interface Chapter { line: string; sub: string }
const STORY: Record<string, Chapter> = {
  birthday: { line: 'It is their birthday. Do not just text it.', sub: 'Make a noise they can hear from the next room.' },
  love: { line: 'Then there is the thing you keep almost saying.', sub: 'Put it somewhere only they can open.' },
  flowers: { line: 'Some feelings are easier with flowers.', sub: 'Thank you. I am sorry. I see you.' },
  surprise: { line: 'Or skip the envelope altogether.', sub: 'Knock on a door. Untie a bow. Break a seal.' },
  celebration: { line: 'Somebody finally did the thing.', sub: 'Throw the confetti before they ask.' },
  playful: { line: 'And for the ones who love a little silliness.', sub: 'Cats optional. Chaos encouraged.' },
  wedding: { line: 'Two people, one very big day.', sub: 'Invite them properly.' },
  event: { line: 'You are gathering everyone.', sub: 'Make the invitation part of the party.' },
  sympathy: { line: 'And sometimes there are no words.', sub: 'Say them gently anyway.' },
};
const ORDER = Object.keys(STORY);
const BLOBS = ['60% 40% 55% 45% / 50% 55% 45% 50%', '45% 55% 40% 60% / 55% 45% 55% 45%', '55% 45% 60% 40% / 45% 60% 40% 55%', '40% 60% 45% 55% / 60% 40% 60% 40%'];

function Plane({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 40" className={className} aria-hidden>
      <path d="M2 18 L46 2 L32 38 L22 24Z" fill="#fff" stroke="#14213D" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M22 24 L46 2" stroke="#14213D" strokeWidth="2.5" />
      <path d="M22 24 L20 34 L27 28" fill="#DCE4F7" stroke="#14213D" strokeWidth="2.2" strokeLinejoin="round" />
    </svg>
  );
}

/** One long scroll. A paper plane flies a winding route, and every stop on it is a design. */
export function StoryJourney({ templates }: { templates: CardTemplateInfo[] }) {
  const wrap = useRef<HTMLDivElement>(null);
  const route = useRef<SVGPathElement>(null);
  const [box, setBox] = useState({ w: 0, h: 0 });
  const chapters = useMemo(() => {
    const by: Record<string, CardTemplateInfo[]> = {};
    templates.forEach((t) => (by[t.category] ||= []).push(t));
    const keys = [...ORDER.filter((k) => by[k]), ...Object.keys(by).filter((k) => !ORDER.includes(k))];
    return keys.map((k) => ({ key: k, items: by[k], ...(STORY[k] || { line: 'And a few more.', sub: 'Have a look around.' }) }));
  }, [templates]);

  useLayoutEffect(() => {
    const el = wrap.current; if (!el) return;
    const measure = () => setBox({ w: el.offsetWidth, h: el.offsetHeight });
    measure();
    const ro = new ResizeObserver(measure); ro.observe(el);
    return () => ro.disconnect();
  }, [chapters]);

  // Route: weaves left to right down the whole column.
  const d = useMemo(() => {
    const { w, h } = box; if (!w || !h) return '';
    const n = Math.max(4, Math.round(h / 420));
    const amp = w * 0.32; let s = `M ${w / 2} 20`;
    for (let i = 0; i < n; i++) {
      const y0 = 20 + ((h - 120) / n) * i, y1 = 20 + ((h - 120) / n) * (i + 1), side = i % 2 ? -1 : 1;
      s += ` C ${w / 2 + amp * side} ${y0 + (y1 - y0) * 0.25}, ${w / 2 + amp * side} ${y0 + (y1 - y0) * 0.75}, ${w / 2} ${y1}`;
    }
    return s;
  }, [box]);

  const { scrollYProgress } = useScroll({ target: wrap, offset: ['start 0.6', 'end 0.7'] });
  const drawn = useTransform(scrollYProgress, [0, 1], [0, 1]);
  const px = useMotionValue(-100), py = useMotionValue(-100), rot = useMotionValue(0);
  const place = (p: number) => {
    const path = route.current; if (!path) return;
    const len = path.getTotalLength(); const at = Math.min(Math.max(p, 0), 1) * len;
    const a = path.getPointAtLength(at), b = path.getPointAtLength(Math.min(at + 4, len));
    px.set(a.x); py.set(a.y); rot.set((Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI);
  };
  useMotionValueEvent(scrollYProgress, 'change', place);
  useEffect(() => { if (d) place(scrollYProgress.get()); }, [d]); // eslint-disable-line react-hooks/exhaustive-deps

  let stop = 0;
  return (
    <div>
      <div className="text-center pt-6 pb-16 px-4">
        <p className="font-hand text-3xl text-post">once upon a card…</p>
        <h1 className="font-hand text-6xl sm:text-8xl font-bold leading-[0.9] text-ink mt-2">Every card starts<br />with somebody.</h1>
        <p className="mt-5 text-ink-soft max-w-md mx-auto">Follow the paper plane. Wherever it lands, there is a design waiting. Tap one to try it.</p>
        <motion.div className="mt-8 text-ink-faint font-hand text-2xl" animate={{ y: [0, 8, 0] }} transition={{ duration: 1.8, repeat: Infinity }}>scroll ↓</motion.div>
      </div>

      <div ref={wrap} className="relative">
        {d && (
          <svg className="absolute inset-0 pointer-events-none" width={box.w} height={box.h} aria-hidden>
            <path d={d} fill="none" stroke="#14213D" strokeOpacity=".18" strokeWidth="3" strokeDasharray="2 12" strokeLinecap="round" />
            <path ref={route} d={d} fill="none" stroke="transparent" />
            <motion.path d={d} fill="none" stroke="#C8102E" strokeWidth="3" strokeLinecap="round" strokeDasharray="2 12" style={{ pathLength: drawn }} />
          </svg>
        )}
        {d && <motion.div className="absolute top-0 left-0 z-20 pointer-events-none" style={{ x: px, y: py }}><motion.div style={{ rotate: rot }} className="-translate-x-1/2 -translate-y-1/2"><Plane className="w-12 drop-shadow-[0_6px_6px_rgba(20,33,61,.25)]" /></motion.div></motion.div>}

        {chapters.map((c) => (
          <section key={c.key} className="relative pb-10">
            <motion.div className="text-center max-w-md mx-auto px-6 pt-8 pb-10 relative z-10" initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-15%' }} transition={{ duration: 0.6 }}>
              <h2 className="font-hand text-4xl sm:text-5xl font-bold leading-[1.02] text-ink bg-airmail-paper/80 rounded-3xl py-1">{c.line}</h2>
              <p className="text-ink-soft mt-2 bg-airmail-paper/80 rounded-xl inline-block px-2">{c.sub}</p>
            </motion.div>
            {c.items.map((t) => {
              const i = stop++; const left = i % 2 === 0;
              return (
                <motion.div key={t.key} className={`relative z-10 mb-16 sm:mb-24 w-[66%] sm:w-[34%] ${left ? 'mr-auto sm:ml-[6%]' : 'ml-auto sm:mr-[6%]'}`}
                  initial={{ opacity: 0, scale: 0.6, rotate: left ? -12 : 12 }} whileInView={{ opacity: 1, scale: 1, rotate: left ? -3 : 3 }}
                  viewport={{ once: true, margin: '-12%' }} transition={{ type: 'spring', stiffness: 160, damping: 13 }}>
                  <Link to={`/designs/${t.key}`} className="sticker group block text-center focus-visible:outline-offset-8" style={{ ['--tilt' as string]: '0deg', ['--d' as string]: `${(i % 5) * 0.4}s` }}>
                    <div className="relative aspect-square grid place-items-center">
                      <span aria-hidden className="absolute inset-[4%] transition-transform duration-500 group-hover:scale-110 group-hover:rotate-6" style={{ background: t.accent, opacity: 0.35, borderRadius: BLOBS[i % 4] }} />
                      <span aria-hidden className="absolute inset-[13%] border-2 border-dashed opacity-40 transition-transform duration-700 group-hover:rotate-90" style={{ borderColor: t.accent, borderRadius: BLOBS[(i + 2) % 4] }} />
                      <div className="sticker-art relative w-[68%]"><DesignArt template={t} /></div>
                      {t.is_new && <span className="absolute top-[6%] right-[6%] grid place-items-center w-11 h-11 rounded-full bg-stamp text-white font-hand text-lg leading-none rotate-12 shadow-[0_3px_0_#A00D25]">new!</span>}
                      <span className="absolute bottom-[8%] left-[6%] grid place-items-center w-11 h-11 rounded-full bg-seal text-ink font-display font-extrabold text-lg leading-none -rotate-12 shadow-[0_3px_0_#B8860B]" aria-label={`${t.token_cost} tokens`}>{t.token_cost}</span>
                    </div>
                    <h3 className="font-hand text-3xl sm:text-4xl font-bold leading-none text-ink -mt-1">{t.name}</h3>
                    <p className="text-sm text-ink-soft leading-snug mx-auto max-w-[16rem] mt-1 bg-airmail-paper/85 rounded-lg px-1">{t.tagline}</p>
                  </Link>
                </motion.div>
              );
            })}
          </section>
        ))}

        <section className="relative z-10 text-center px-6 pt-8 pb-24">
          <h2 className="font-hand text-5xl sm:text-6xl font-bold text-ink leading-none bg-airmail-paper/80 rounded-3xl inline-block px-3">The plane lands.</h2>
          <p className="text-ink-soft mt-3 max-w-sm mx-auto">Pick the one that sounds like you. Or, if you cannot find it, we will draw it from scratch.</p>
          <Link to="/custom" className="inline-block mt-6 h-12 leading-[3rem] px-7 rounded-full bg-ink text-white font-hand text-2xl hover:-translate-y-0.5 transition-transform shadow-[0_4px_0_#C8102E]">Ask for a custom design</Link>
        </section>
      </div>
    </div>
  );
}
