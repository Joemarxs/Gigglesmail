export interface VelvetRoseContent {
  recipient: string;
  coverTitle: string;
  occasion: string;
  openHint: string;
  dateLine: string;
  salutation: string;
  paragraphs: string[];
  sparkleWords: string;
  closing: string;
  signature: string;
  footer: string;
}

export const velvetRoseDemo: VelvetRoseContent = {
  recipient: 'Amani',
  coverTitle: 'A Letter For Amani',
  occasion: "Valentine's Day",
  openHint: 'tap to open',
  dateLine: 'February 14th',
  salutation: 'My Dearest Amani',
  paragraphs: [
    'Amani, there are words the world uses loosely — beautiful, powerful, graceful — but when I think of you, those words finally find their true meaning. You carry a quiet fire within you, a strength that moves through every room like a warm current no one can resist.',
    'You are rare in a way that is hard to put on paper. In every room you walk into, you are the one I look for first, and the only one I would ever choose again.',
    'Your smile lights up my world more gently than sunrise — not with blinding force, but with a warmth that reaches the deepest corners of who I am.',
    "I don't write these words to impress you. I write them because they are true, and because you deserve to hear them — not just today, but forever.",
  ],
  sparkleWords: 'love, forever, heart, destiny, rare, beautiful',
  closing: 'Forever and always yours,',
  signature: 'With All My Love',
  footer: 'crafted with love',
};
