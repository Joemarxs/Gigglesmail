import { motion } from 'framer-motion';
import { RichText } from './RichText';

export interface WeddingContent {
  partner1: string; partner2: string; intro: string; date: string; time: string; venue: string; address: string;
  message: string; schedule: { time: string; title: string }[]; dressCode: string; rsvpBy: string; rsvpContact: string;
}
export const weddingDemo = {
  partner1: 'Amelia', partner2: 'Daniel', intro: 'Together with their families',
  date: 'Saturday, 14 November 2026', time: '2:00 pm', venue: 'Rosewood Garden Estate', address: '12 Rosewood Lane',
  message: 'We have loved each other for a long time. Now we would love for you to be there as we say it out loud.',
  schedule: [{ time: '2:00 pm', title: 'Ceremony' }, { time: '4:00 pm', title: 'Photos and drinks' }, { time: '6:00 pm', title: 'Dinner and dancing' }],
  dressCode: 'Garden formal. Soft colours, comfortable shoes.', rsvpBy: 'Please reply by 1 October', rsvpContact: 'Call or message Amelia on 555 010 0000',
};
export const weddingFields = [
  { kind: 'text', key: 'partner1', label: 'First name', max: 40 },
  { kind: 'text', key: 'partner2', label: 'Second name', max: 40 },
  { kind: 'text', key: 'intro', label: 'Line above the names', max: 60 },
  { kind: 'text', key: 'date', label: 'Date', max: 60 },
  { kind: 'text', key: 'time', label: 'Time', max: 30 },
  { kind: 'text', key: 'venue', label: 'Venue', max: 80 },
  { kind: 'text', key: 'address', label: 'Address or directions', max: 120 },
  { kind: 'textarea', key: 'message', label: 'A few words for your guests', rows: 3 },
  { kind: 'objectList', key: 'schedule', label: 'The day', itemLabel: 'Moment', max: 8, fields: [{ key: 'time', label: 'Time', kind: 'text' }, { key: 'title', label: 'What happens', kind: 'text' }] },
  { kind: 'text', key: 'dressCode', label: 'Dress code', max: 100 },
  { kind: 'text', key: 'rsvpBy', label: 'Reply by', max: 80 },
  { kind: 'text', key: 'rsvpContact', label: 'How to reply', max: 120 },
] as const;

/** The invitation itself, shared by the wedding designs. */
export function WeddingDetails({ c, ink, accent, paper = '#FFFDF8' }: { c: WeddingContent; ink: string; accent: string; paper?: string }) {
  const rise = { initial: { opacity: 0, y: 26 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true, margin: '-10%' }, transition: { duration: 0.7 } } as const;
  const sched = (c.schedule || []).filter((s) => s.title || s.time);
  return (
    <div className="max-w-md mx-auto w-full text-center rounded-t-[999px] rounded-b-2xl px-7 pt-16 pb-10 shadow-2xl border" style={{ background: paper, borderColor: accent + '55', color: '#3C2E3A' }}>
      <motion.p {...rise} className="font-['Cormorant_Garamond'] italic text-xl">{c.intro}</motion.p>
      <motion.h2 {...rise} className="font-['Great_Vibes'] text-6xl leading-[0.95] mt-3" style={{ color: ink }}>{c.partner1}<span className="block text-3xl my-1" style={{ color: accent }}>&amp;</span>{c.partner2}</motion.h2>
      <motion.p {...rise} className="font-['Cormorant_Garamond'] text-xl leading-snug mt-6"><RichText text={c.message} /></motion.p>
      <motion.div {...rise} className="mt-8 py-5 border-y" style={{ borderColor: accent + '66' }}>
        <p className="font-['Playfair_Display'] text-2xl" style={{ color: ink }}>{c.date}</p>
        <p className="font-['Cormorant_Garamond'] text-xl mt-1">{c.time} at {c.venue}</p>
        <p className="font-['Cormorant_Garamond'] italic text-lg opacity-80">{c.address}</p>
      </motion.div>
      {sched.length > 0 && (
        <motion.ul {...rise} className="mt-7 space-y-2 list-none p-0">
          {sched.map((s, i) => <li key={i} className="flex gap-4 justify-center items-baseline font-['Cormorant_Garamond'] text-xl"><span className="w-24 text-right font-semibold" style={{ color: accent }}>{s.time}</span><span className="w-40 text-left">{s.title}</span></li>)}
        </motion.ul>
      )}
      {c.dressCode && <motion.p {...rise} className="mt-7 font-['Cormorant_Garamond'] text-lg"><span className="font-semibold" style={{ color: ink }}>Dress code.</span> {c.dressCode}</motion.p>}
      <motion.div {...rise} className="mt-7 rounded-xl px-4 py-4" style={{ background: accent + '22' }}>
        <p className="font-['Great_Vibes'] text-3xl" style={{ color: ink }}>RSVP</p>
        <p className="font-['Cormorant_Garamond'] text-lg">{c.rsvpBy}</p>
        <p className="font-['Cormorant_Garamond'] text-lg font-semibold">{c.rsvpContact}</p>
      </motion.div>
    </div>
  );
}
