import { Mic, Music2, QrCode } from 'lucide-react';
import { PetalRain } from './petals';

const NOTES = [
  { title: 'Pick a design', body: 'Each one opens its own way: a wax seal, a music box, a tree that lights up, a front door you knock on.', tilt: -2.2 },
  { title: 'Make it yours', body: 'Write your words, add photos, pick a song from our library or upload your own, and record a voice note they hear when the card opens.', tilt: 1.4 },
  { title: 'Send the link', body: 'Share it on WhatsApp in one tap, or download the QR code for a printed invite, a gift tag or a programme.', tilt: -1.1 },
];
const EXTRAS = [
  { icon: Music2, title: 'Music', body: 'Starts the moment they open it. Pick from our library, paste a YouTube link or upload your own song.' },
  { icon: Mic, title: 'Your voice', body: 'Record a message in the browser. It plays over the music, a few seconds after opening.' },
  { icon: QrCode, title: 'Link and QR code', body: "A short link that previews nicely on WhatsApp, and a QR code in your card's colours." },
];

export function Steps() {
  return (
    <section className="relative overflow-hidden bg-[#0A0F1E] text-white py-20 sm:py-28 border-t border-white/10">
      <PetalRain count={9} tone="petal" />
      <img src="/landing/bouquet.webp" alt="" aria-hidden loading="lazy" className="hidden xl:block absolute -right-28 top-10 w-[420px] opacity-90 rotate-[14deg] pointer-events-none"
        style={{ filter: 'drop-shadow(0 30px 40px rgba(0,0,0,.6))' }} />
      <div className="relative max-w-6xl mx-auto px-4 sm:px-6">
        <h2 className="font-serif-elegant italic font-semibold text-[clamp(38px,6vw,64px)] leading-[0.98] max-w-2xl">From idea to their phone in a few minutes</h2>
        <ol className="grid md:grid-cols-3 gap-8 md:gap-6 mt-14">
          {NOTES.map((n, i) => (
            <li key={n.title} className="relative rounded-[3px] px-6 pt-7 pb-8 text-[#2b2118]"
              style={{ transform: `rotate(${n.tilt}deg)`, backgroundImage: 'url(/papers/aged-paper.jpg)', backgroundSize: 'cover', boxShadow: '0 26px 40px -16px rgba(0,0,0,.75)' }}>
              <span className="absolute -top-3 left-1/2 -translate-x-1/2 w-3.5 h-3.5 rounded-full bg-[#8b1a2b] shadow-[0_3px_5px_rgba(0,0,0,.5)]" aria-hidden />
              <span className="font-hand text-5xl text-[#8b1a2b] leading-none">{i + 1}.</span>
              <h3 className="font-serif-elegant text-2xl font-semibold mt-2">{n.title}</h3>
              <p className="mt-2 text-[15.5px] leading-relaxed text-[#46372b]">{n.body}</p>
            </li>
          ))}
        </ol>
        <ul className="grid sm:grid-cols-3 gap-x-10 gap-y-8 mt-20 max-w-4xl">
          {EXTRAS.map(({ icon: Icon, title, body }) => (
            <li key={title}>
              <Icon className="w-6 h-6 text-[#F4C77E]" aria-hidden />
              <h3 className="font-display text-lg font-bold mt-3">{title}</h3>
              <p className="text-white/70 text-[15px] mt-1 leading-relaxed">{body}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
