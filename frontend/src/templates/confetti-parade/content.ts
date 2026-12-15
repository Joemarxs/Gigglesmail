export type MomentVisual = 'checkers' | 'chess' | 'hearts' | 'music' | 'football' | 'stars';
export type TraitIcon = 'heart' | 'star' | 'shield' | 'flame' | 'sparkles' | 'trophy' | 'sun' | 'music';

export interface ConfettiParadeContent {
  recipient: string;
  envelopeTitle: string;
  openHint: string;
  heroKicker: string;
  heroGreeting: string;
  heroText: string;
  notesTitle: string;
  notes: { title: string; body: string }[];
  notesSignoff: string;
  momentsTitle: string;
  momentsAccent: string;
  momentsIntro: string;
  moments: { title: string; body: string; badge: string; visual: MomentVisual }[];
  momentsQuote: string;
  traitsTitle: string;
  traitsIntro: string;
  traits: { text: string; icon: TraitIcon }[];
  photosTitle: string;
  photosIntro: string;
  photos: { url: string; caption: string }[];
  closingQuote: string;
  footer: string;
}

export const confettiParadeDemo: ConfettiParadeContent = {
  recipient: 'Njeri',
  envelopeTitle: 'Happy Birthday, Njeri!',
  openHint: 'Click to open ✨',
  heroKicker: 'To someone whose elegance turns heads and whose kindness turns hearts',
  heroGreeting: 'Happy Birthday,',
  heroText: "Another year around the sun, and you just keep shining brighter. Here's a little something to remind you how special you are.",
  notesTitle: 'Notes from the Heart',
  notes: [
    { title: 'Remember when...', body: 'We played that draughts battle I lost, laughing at my moves and drifting into endless conversations. Those are the moments I treasure.' },
    { title: "Why you're amazing", body: "Your kindness isn't just a trait, it's a superpower. The way you listen and care for everyone around you inspires me every single day." },
    { title: 'My wish for you', body: 'May your year be filled with laughter, unforgettable adventures, and all the success and joy you deserve. Never stop being the incredible you.' },
  ],
  notesSignoff: 'Made for smiles',
  momentsTitle: 'Queens, Kings &',
  momentsAccent: 'Checkmates',
  momentsIntro: 'From intense draughts battles to chess across the board, every game with you is a memory I cherish.',
  moments: [
    { title: 'Draughts Champion', body: "Fast, fun, and full of laughter. You're always three jumps ahead of me! \"King me!\" is basically your catchphrase now.", badge: 'Unbeatable', visual: 'checkers' },
    { title: 'Chess Master', body: "Strategic brilliance and calculated moves. The way you understood the knight's moves and spotted patterns so quickly was amazing.", badge: 'Grandmaster Njeri', visual: 'chess' },
  ],
  momentsQuote: 'Win or lose, playing with you is always my favorite part of the day.',
  traitsTitle: 'Things I Love About You',
  traitsIntro: "Just a few of the million reasons why you're special.",
  traits: [
    { text: 'Kind in the quietest ways', icon: 'heart' },
    { text: 'Boldly ambitious', icon: 'star' },
    { text: 'Confident in who you are', icon: 'shield' },
    { text: 'A rare balance of softness and fire', icon: 'flame' },
    { text: 'Naturally inspiring', icon: 'sparkles' },
    { text: 'Fiercely competitive in draughts', icon: 'trophy' },
  ],
  photosTitle: 'Our Memories',
  photosIntro: 'Moments frozen in time, just like us.',
  photos: [],
  closingQuote: 'Count your life by smiles, not tears. Measure time in friendships held, not years passed.',
  footer: 'Made with ❤️ just for you',
};
