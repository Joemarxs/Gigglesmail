import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { animate, motion, useMotionValue, useTransform } from 'framer-motion';
import { AudioDock, useCardAudio } from '@/templates/shared/audio';
import { isSafeUrl, plainText } from '@/templates/shared/RichText';

interface Content {
  recipient: string; bride: string; groom: string; welcome: string;
  dateText: string; dateISO: string; venue: string; address: string; mapLink: string;
  programme: { time: string; what: string }[]; dressCode: string;
  photos: { url: string; caption?: string }[]; rsvpPhone: string; rsvpBy: string;
}

const P = '/pack/golden-thread/';
/* sewing space is 1000 x 1000, laid over the fabric inside the hoop */
const FROM = { x: 230, y: 500 }, TO = { x: 770, y: 500 };
const HEART = 'M500 610 C330 500 350 360 440 360 C480 360 500 400 500 420 C500 400 520 360 560 360 C650 360 670 500 500 610 Z';
const gold = { fill: 'none', stroke: '#B8912F', strokeWidth: 9, strokeLinecap: 'round', strokeLinejoin: 'round', strokeDasharray: '34 10' } as const;
const script = "font-['Great_Vibes'] leading-tight break-words";
const button = 'inline-block rounded-full bg-[#8A6D2F] px-6 py-3 text-base text-white';

/** A portrait stretched in its own embroidery hoop; shows the initial until a photo is added. */
function Portrait({ photo, name }: { photo?: { url: string }; name: string }) {
  return (
    <motion.figure className="w-1/2 text-center" initial={{ opacity: 0, scale: 0.85 }} whileInView={{ opacity: 1, scale: 1 }} viewport={{ once: true }} transition={{ duration: 0.9 }}>
      <div className="relative w-full" style={{ aspectRatio: '1183 / 1252' }}>
        <img src={`${P}hoop.webp`} alt="" className="absolute inset-0 h-full w-full drop-shadow-lg" />
        <div className="absolute flex items-center justify-center overflow-hidden rounded-full" style={{ left: '5%', width: '90%', top: '10.5%', aspectRatio: '1' }}>
          {photo ? <img src={photo.url} alt={name} className="h-full w-full object-cover" /> : <span className={`text-6xl text-[#8A6D2F] ${script}`}>{name.trim().charAt(0)}</span>}
        </div>
      </div>
      <figcaption className={`mt-2 px-1 text-[32px] text-[#6F5520] ${script}`}>{name}</figcaption>
    </motion.figure>
  );
}

const arch = 'overflow-hidden rounded-t-full rounded-b-md';
const stitched = 'rounded-t-full rounded-b-xl border-2 border-dashed border-[#B8912F] p-2';

/** A short loop of thread that sews itself in between two pieces. */
function Thread({ flip }: { flip?: boolean }) {
  return (
    <svg viewBox="0 0 200 90" className="mx-auto block h-20 w-44" style={{ transform: flip ? 'scaleX(-1)' : undefined }} aria-hidden>
      <motion.path d="M60 0 C60 45 150 30 140 90" fill="none" stroke="#B8912F" strokeWidth="2.5" strokeLinecap="round" initial={{ pathLength: 0 } as any} whileInView={{ pathLength: 1 } as any} viewport={{ once: true }} transition={{ duration: 1.1 }} />
    </svg>
  );
}

/** A drawn, decorative map: streets, a stitched path and a heart at the venue. */
function StitchedMap() {
  return (
    <svg viewBox="0 0 300 320" preserveAspectRatio="xMidYMid slice" width="100%" height="100%" className="block bg-[#EDE5D3]" aria-hidden>
      <g fill="#D8DDC8">
        <circle cx="62" cy="92" r="38" />
        <circle cx="252" cy="232" r="46" />
      </g>
      <g fill="none" stroke="#FBF7EE" strokeLinecap="round">
        <path d="M-10 250 C80 225 130 265 310 180" strokeWidth="16" />
        <path d="M70 -10 C95 90 60 190 110 330" strokeWidth="13" />
        <path d="M-10 140 L310 105 M205 -10 L230 330" strokeWidth="8" />
        <path d="M110 40 L310 40 M-10 60 L80 45 M130 330 L160 200" strokeWidth="5" />
      </g>
      <motion.path d="M40 300 C90 270 70 220 130 215 S225 190 165 150" fill="none" stroke="#B8912F" strokeWidth="3.5" strokeDasharray="9 7" strokeLinecap="round" initial={{ opacity: 0 }} whileInView={{ opacity: 1 }} viewport={{ once: true }} transition={{ duration: 1.6 }} />
      <circle cx="40" cy="300" r="6" fill="#B8912F" />
      <path d="M165 150 C125 122 134 92 152 94 C160 95 165 101 165 108 C165 101 170 95 178 94 C196 92 205 122 165 150 Z" fill="#8A6D2F" stroke="#FBF7EE" strokeWidth="3" />
    </svg>
  );
}

function Patch({ title, children }: { title: string; children: ReactNode }) {
  return (
    <>
      <div className="mx-auto h-14 w-0 border-l-[3px] border-dashed border-[#B8912F]" />
      <motion.section className="mx-auto w-[min(90%,420px)] px-10 py-12 text-center text-[#4A3A1C] drop-shadow-lg" style={{ backgroundImage: `url(${P}patch.webp)`, backgroundSize: '100% 100%' }} initial={{ opacity: 0, y: 40 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.2 }} transition={{ duration: 0.8 }}>
        <h2 className={`mb-3 text-[34px] text-[#8A6D2F] ${script}`}>{title}</h2>
        <div className="font-['Cormorant_Garamond'] text-[19px] font-semibold leading-relaxed break-words">{children}</div>
      </motion.section>
    </>
  );
}

/** Opens the venue map in a pop-up. The guest can then carry on to the Maps app or the website with the Open button. */
function MapPopup({ venue, address, link, onClose }: { venue: string; address: string; link?: string; onClose: () => void }) {
  const [choosing, setChoosing] = useState(false);
  const query = encodeURIComponent([venue, address].filter(Boolean).join(', '));
  const web = link && isSafeUrl(link) ? link : `https://www.google.com/maps/search/?api=1&query=${query}`;
  const ua = typeof navigator === 'undefined' ? '' : navigator.userAgent;
  const ios = /iPhone|iPad|iPod/i.test(ua), android = /Android/i.test(ua);
  const app = ios ? `comgooglemaps://?q=${query}` : android ? `geo:0,0?q=${query}` : '';

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const choice = 'block w-full rounded-lg border border-[#B8912F]/50 bg-[#FBF7EE] px-4 py-3 text-center text-base font-semibold text-[#6F5520]';
  return (
    <motion.div className="absolute inset-0 z-[60] flex items-center justify-center bg-black/55 p-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.25 }} onClick={onClose} onPointerDown={(e) => e.stopPropagation()}>
      <motion.div role="dialog" aria-modal="true" aria-label={`Map of ${venue}`} className="flex max-h-full w-full max-w-md flex-col overflow-hidden rounded-2xl border-2 border-[#B8912F] bg-[#F3EDE1] shadow-2xl" initial={{ y: 30, scale: 0.96 }} animate={{ y: 0, scale: 1 }} transition={{ duration: 0.3 }} onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between gap-3 px-4 py-3">
          <div className="min-w-0">
            <p className={`truncate text-[28px] text-[#8A6D2F] ${script}`}>{venue || 'The venue'}</p>
            {address && <p className="truncate font-['Cormorant_Garamond'] text-base font-semibold text-[#4A3A1C]">{address}</p>}
          </div>
          <button type="button" aria-label="Close the map" className="shrink-0 rounded-full bg-[#8A6D2F] px-3 py-1 text-xl leading-none text-white" onClick={onClose}>×</button>
        </div>
        <iframe title={`Map of ${venue}`} className="block w-full border-0 bg-[#EDE5D3]" style={{ height: 'min(46vh, 340px)' }} loading="lazy" referrerPolicy="no-referrer-when-downgrade"
          src={`https://www.google.com/maps?q=${query}&output=embed`} />
        <div className="space-y-2 p-4">
          {!choosing ? (
            <button type="button" className="block w-full rounded-full bg-[#8A6D2F] px-6 py-3 text-base font-semibold text-white" onClick={() => setChoosing(true)}>Open</button>
          ) : (
            <>
              {app && <a className={choice} href={app} onClick={onClose}>Open in the Maps app</a>}
              <a className={choice} href={web} target="_blank" rel="noopener noreferrer" onClick={onClose}>Open on the web</a>
            </>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
}

/** Opening scene: the invitation waits inside an embroidered pouch. */
function Pouch({ guest, couple, width, onTap, onDone }: { guest: string; couple: string; width: number; onTap: () => void; onDone: () => void }) {
  const [tapped, setTapped] = useState(false);
  const height = width * 1.1;
  const layer = (name: string) => <img src={`${P}${name}.webp`} alt="" draggable={false} className="pointer-events-none absolute inset-0 h-full w-full" />;
  const caps = "font-['Cormorant_Garamond'] text-sm font-semibold uppercase tracking-[0.35em] text-[#8A6D2F]";

  return (
    <motion.div className="absolute inset-0 z-10 flex flex-col items-center justify-center px-6 text-center" animate={{ opacity: tapped ? 0 : 1 }} transition={{ delay: tapped ? 2.5 : 0, duration: 0.8 }} onAnimationComplete={() => { if (tapped) onDone(); }}>
      <div className="pointer-events-none absolute inset-3 border border-[#B8912F]/60" />
      <div className="pointer-events-none absolute inset-[18px] border border-[#B8912F]/30" />
      <motion.div animate={{ opacity: tapped ? 0 : 1 }}>
        <p className={caps}>Wedding invitation</p>
        {guest && <p className={`mt-2 text-[36px] text-[#6F5520] ${script}`}>for {guest}</p>}
      </motion.div>
      <motion.button type="button" aria-label="Open the invitation" className="relative my-4 shrink-0 cursor-pointer" style={{ width, height }}
        animate={{ y: tapped ? 40 : [0, -7, 0] }} transition={tapped ? { delay: 1.6, duration: 1 } : { duration: 4, repeat: Infinity, ease: 'easeInOut' }}
        onClick={() => { if (!tapped) { setTapped(true); onTap(); } }}>
        {tapped && layer('bag_open')}
        {tapped && (
          <motion.img src={`${P}hoop.webp`} alt="" className="absolute left-[29%] w-[42%]" style={{ top: '30%' }} initial={{ y: 0, scale: 0.8 }} animate={{ y: -height * 0.42, scale: 1.35 }} transition={{ delay: 0.6, duration: 1.7, ease: [0.45, 0.05, 0.2, 1] }} />
        )}
        {tapped && layer('bag_front')}
        <motion.span className="absolute inset-0" initial={false} animate={{ opacity: tapped ? 0 : 1 }} transition={{ duration: 0.6 }}>{layer('bag_closed')}</motion.span>
      </motion.button>
      <motion.div animate={{ opacity: tapped ? 0 : 1 }}>
        <p className={`text-[30px] text-[#6F5520] ${script}`}>{couple}</p>
        <motion.p className={`mt-3 ${caps}`} animate={{ opacity: [0.45, 1, 0.45] }} transition={{ duration: 2.6, repeat: Infinity }}>Tap to open</motion.p>
      </motion.div>
    </motion.div>
  );
}

export default function GoldenThread({ content }: { content: Content }) {
  const audio = useCardAudio();
  const root = useRef<HTMLDivElement>(null);
  const fabric = useRef<SVGSVGElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const stop = useRef<(() => void) | null>(null);
  const [opened, setOpened] = useState(false);
  const [size, setSize] = useState({ w: 390, h: 780 });
  const [trail, setTrail] = useState([FROM]);
  const [done, setDone] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);
  const bloom = useMotionValue(0);
  const mask = useTransform(bloom, (a) => (a >= 360 ? 'none' : `conic-gradient(#000 ${a}deg, transparent ${a}deg)`));
  const needle = trail[trail.length - 1];

  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const read = () => setSize({ w: el.clientWidth || window.innerWidth, h: el.clientHeight || window.innerHeight });
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  useEffect(() => () => stop.current?.(), []);

  const finish = () => {
    setDone(true);
    const run = animate(bloom, 360, { duration: 2.6, delay: 0.5, ease: 'easeInOut' });
    stop.current = () => run.stop();
  };

  /* sews by itself shortly after the card appears */
  useEffect(() => {
    if (!opened) return;
    let run: { stop: () => void } | undefined;
    const timer = window.setTimeout(() => {
      run = animate(0, 1, {
        duration: 3.2,
        ease: 'easeInOut',
        onUpdate: (p) => setTrail((t) => [...t, { x: FROM.x + (TO.x - FROM.x) * p, y: 500 + Math.sin(p * Math.PI) * 200 }]),
        onComplete: finish,
      });
      stop.current = () => run?.stop();
    }, 1200);
    stop.current = () => window.clearTimeout(timer);
    return () => { window.clearTimeout(timer); run?.stop(); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opened]);

  /* once the thread is sewn and the flowers have bloomed, the invitation drifts upward very slowly to show there is more.
     Any touch, scroll or key press hands control back to the guest for good. */
  useEffect(() => {
    if (!done) return;
    const el = scroller.current;
    if (!el || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const SPEED = 22; // pixels per second
    let raf = 0, last = 0, pos = 0, stopped = false;
    const stopAuto = () => { stopped = true; cancelAnimationFrame(raf); };
    const tick = (t: number) => {
      if (stopped) return;
      const dt = last ? Math.min((t - last) / 1000, 0.1) : 0;
      last = t;
      pos += SPEED * dt;
      const max = el.scrollHeight - el.clientHeight;
      if (pos >= max) { el.scrollTop = max; return; }
      el.scrollTop = pos;
      raf = requestAnimationFrame(tick);
    };
    const timer = window.setTimeout(() => { pos = el.scrollTop; raf = requestAnimationFrame(tick); }, 5200);
    const events = ['wheel', 'touchstart', 'pointerdown', 'mousedown'] as const;
    events.forEach((e) => el.addEventListener(e, stopAuto, { passive: true }));
    window.addEventListener('keydown', stopAuto);
    return () => {
      window.clearTimeout(timer);
      stopAuto();
      events.forEach((e) => el.removeEventListener(e, stopAuto));
      window.removeEventListener('keydown', stopAuto);
    };
  }, [done]);

  const { w, h } = size;
  const hoop = Math.min(w * 0.92, h * 0.68, 600);
  const hoopH = hoop * (1252 / 1183);
  const fab = hoop * 0.93;
  const centerY = hoopH * 0.53;
  const a = (content.bride || 'A').trim().charAt(0), b = (content.groom || 'B').trim().charAt(0);

  const days = Math.ceil((new Date(`${content.dateISO}T00:00:00`).getTime() - Date.now()) / 86400000);
  const phone = (content.rsvpPhone || '').replace(/\D/g, '');
  const reply = `Hello! ${content.recipient || 'I'} here. I would love to come to ${content.bride} and ${content.groom}'s wedding.`;
  const programme = (content.programme || []).filter((m) => m.what);
  const photos = (content.photos || []).filter((p) => isSafeUrl(p.url));

  return (
    <div ref={root} className="relative h-screen h-[100dvh] w-full select-none bg-[#F3EDE1]">
      <img src={`${P}${w < h ? 'linen_portrait' : 'linen_landscape'}.webp`} alt="" draggable={false} className="pointer-events-none absolute inset-0 h-full w-full object-cover" />
      {!opened && <Pouch guest={content.recipient} couple={`${content.bride} & ${content.groom}`} width={Math.min(w * 0.76, h * 0.47, 420)} onTap={() => audio.start()} onDone={() => setOpened(true)} />}
      {opened && <div ref={scroller} className="absolute inset-0" style={{ overflowY: done ? 'auto' : 'hidden', overflowX: 'hidden' }}>
        <div className="relative flex h-full flex-col items-center justify-center">
          {content.recipient && <p className={`mb-1 px-4 text-center text-[34px] text-[#8A6D2F] ${script}`}>Dear {content.recipient}</p>}
          <div className="relative shrink-0" style={{ width: hoop, height: hoopH }}>
            <img src={`${P}hoop.webp`} alt="" draggable={false} className="pointer-events-none absolute inset-0 h-full w-full drop-shadow-xl" />
            <svg ref={fabric} viewBox="0 0 1000 1000" className="absolute" style={{ width: fab, height: fab, left: (hoop - fab) / 2, top: centerY - fab / 2 }} aria-hidden>
              {!done && (
                <>
                  <text x={FROM.x} y={FROM.y - 40} textAnchor="middle" fontSize="150" fill="#8A6D2F" fontFamily="Great Vibes">{a}</text>
                  <text x={TO.x} y={TO.y - 40} textAnchor="middle" fontSize="150" fill="#8A6D2F" fontFamily="Great Vibes">{b}</text>
                  <circle cx={TO.x} cy={TO.y} r="30" fill="none" stroke="#B8912F" strokeWidth="6" strokeDasharray="12 10" />
                  <circle cx={FROM.x} cy={FROM.y} r="10" fill="#B8912F" />
                  <polyline points={trail.map((p) => `${p.x},${p.y}`).join(' ')} {...gold} />
                </>
              )}
              {done && <motion.path d={HEART} {...gold} strokeDasharray="none" initial={{ pathLength: 0, opacity: 1 } as any} animate={{ pathLength: 1, opacity: 0 } as any} transition={{ pathLength: { duration: 1 }, opacity: { delay: 1.4, duration: 0.8 } }} />}
            </svg>
            {done && (
              <>
                <motion.img src={`${P}wreath.webp`} alt="" draggable={false} className="pointer-events-none absolute left-0" style={{ width: hoop, top: centerY - hoop / 2, WebkitMaskImage: mask, maskImage: mask }} />
                <motion.h1 className={`absolute inset-x-[24%] -translate-y-1/2 text-center text-[#6F5520] ${script}`} style={{ top: centerY, fontSize: hoop * 0.095 }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.8, duration: 1.2 }}>
                  {content.bride}<br />&amp;<br />{content.groom}
                </motion.h1>
              </>
            )}
            {!done && (
              <img src={`${P}needle.webp`} alt="" draggable={false} className="pointer-events-none absolute max-w-none drop-shadow-md" style={{ width: hoop * 0.3, left: (hoop - fab) / 2 + (needle.x / 1000) * fab, top: centerY - fab / 2 + (needle.y / 1000) * fab, transform: 'translateY(-100%)' }} />
            )}
          </div>
          {done ? (
            <motion.p className="mt-4 text-center font-hand text-2xl text-[#6F5520]" initial={{ opacity: 0 }} animate={{ opacity: [0, 1, 0.5, 1] }} transition={{ delay: 2.8, duration: 2 }}>{content.dateText}<br />scroll down ↓</motion.p>
          ) : (
            <>
              <p className="mt-3 px-6 text-center font-hand text-2xl text-[#6F5520]">Two hearts, one golden thread</p>
            </>
          )}
        </div>

        {done && (
          <div className="relative pb-24">
            <Patch title="Together">{plainText(content.welcome)}</Patch>
            <div className="mx-auto mt-10 flex w-[min(94%,460px)] items-start gap-3">
              <Portrait photo={photos[0]} name={content.bride || ''} />
              <Portrait photo={photos[1]} name={content.groom || ''} />
            </div>
            <Patch title="Save the day">
              <p>{content.dateText}</p>
              {days > 0 && <p className="mt-2 text-[#8A6D2F]"><span className="text-5xl">{days}</span><br />days to go</p>}
            </Patch>
            <Thread />
            <section className="mx-auto w-[min(84%,400px)] text-center text-[#4A3A1C]">
              <h2 className={`mb-4 text-[40px] text-[#8A6D2F] ${script}`}>Find us</h2>
              <button type="button" className={`${stitched} block w-full cursor-pointer`} aria-label={`Show ${content.venue} on a map`} onClick={() => setMapOpen(true)}>
                <div className={`${arch} w-full`} style={{ height: 320 }}>
                  <StitchedMap />
                </div>
              </button>
              <p className="mt-2 font-hand text-lg text-[#8A6D2F]">tap the map to open it</p>
              <p className="mt-4 font-['Cormorant_Garamond'] text-2xl font-semibold break-words">{content.venue}</p>
              <p className="mb-4 font-['Cormorant_Garamond'] text-lg break-words">{content.address}</p>
            </section>
            {programme.length > 0 && (
              <Patch title="The programme">
                {programme.map((m, i) => <p key={i} className="mb-2"><span className="text-[#8A6D2F]">{m.time}</span><br />{m.what}</p>)}
              </Patch>
            )}
            {photos.length > 2 && (
              <section className="mx-auto w-[min(90%,440px)] pt-8 text-center">
                <h2 className={`text-[40px] text-[#8A6D2F] ${script}`}>Our moments</h2>
                {photos.slice(2).map((p, i) => (
                  <div key={i}>
                    <Thread flip={i % 2 === 1} />
                    <motion.figure className={`w-[68%] ${i % 2 ? 'ml-auto' : 'mr-auto'}`} initial={{ opacity: 0, y: 36 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.3 }} transition={{ duration: 0.9 }}>
                      <div className={stitched}>
                        <img src={p.url} alt={p.caption || 'The couple'} loading="lazy" className={`${arch} aspect-[3/4] w-full object-cover`} />
                      </div>
                      {p.caption && <figcaption className="mt-2 font-hand text-xl text-[#6F5520]">{p.caption}</figcaption>}
                    </motion.figure>
                  </div>
                ))}
              </section>
            )}
            {content.dressCode && <Patch title="What to wear">{content.dressCode}</Patch>}
            {phone && (
              <Patch title="Will you come?">
                {content.rsvpBy && <p className="mb-3">Please reply by {content.rsvpBy}</p>}
                <a className={button} href={`https://wa.me/${phone}?text=${encodeURIComponent(reply)}`} target="_blank" rel="noopener noreferrer">Reply on WhatsApp</a>
              </Patch>
            )}
          </div>
        )}
      </div>}
      {mapOpen && <MapPopup venue={content.venue} address={content.address} link={content.mapLink} onClose={() => setMapOpen(false)} />}
      <AudioDock variant="velvet" />
    </div>
  );
}
