export interface SecretGardenContent {
  recipient: string;
  sender: string;
  lockLine: string;
  pin: string;
  pinHint: string;
  palette: string;
  envelopeHint: string;
  greeting: string;
  paragraphs: string[];
  closing: string;
  signature: string;
  photosTitle: string;
  photos: { url: string; caption: string }[];
  reasonsTitle: string;
  reasons: string[];
  finalTitle: string;
  finalLine: string;
}

export const secretGardenDemo: SecretGardenContent = {
  recipient: 'Amani',
  sender: 'Zawadi',
  lockLine: 'a little secret…',
  pin: '1412',
  pinHint: 'The day we met (DDMM)',
  palette: 'blush',
  envelopeHint: 'tap to open',
  greeting: 'Dear Amani,',
  paragraphs: [
    'I wanted to give you something that could not be bought in a hurry, so I grew you a garden instead. Every flower here is a thing I noticed about you and never said out loud.',
    'You laugh with your whole face. You remember the names of strangers. You make ordinary Tuesdays feel like they were planned for you.',
    'Thank you for being the person I run to with good news first. I hope this finds you on a day you needed it.',
  ],
  closing: 'Always yours,',
  signature: 'Zawadi',
  photosTitle: 'Little moments',
  photos: [],
  reasonsTitle: 'Things I love about you',
  reasons: ['The way you hum when you cook', 'How you never let me walk home alone', 'Your terrible, wonderful jokes', 'That you believe in me loudly'],
  finalTitle: 'For you, always',
  finalLine: 'May every day bloom a little more.',
};
