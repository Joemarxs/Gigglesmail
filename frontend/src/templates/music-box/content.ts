export interface MusicBoxContent {
  recipient: string; sender: string; title: string; sealHint: string; wood?: string;
  lines: string[]; finalTitle: string; closing: string; signature: string;
}

export const musicBoxDemo: MusicBoxContent = {
  recipient: 'Zuri',
  sender: 'Papa',
  title: 'For my little dancer',
  sealHint: 'tap the lid to open the music box',
  lines: [
    'When you were small, you danced on my feet.',
    'Now you dance wherever you go, and the world is lighter for it.',
    'Whatever song you choose, I will be clapping loudest.',
    'Keep spinning, my love.',
  ],
  finalTitle: 'Happy birthday, Zuri',
  closing: 'Always in your corner,',
  signature: 'Papa',
};
