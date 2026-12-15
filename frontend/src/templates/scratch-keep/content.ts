export interface ScratchKeepContent {
  recipient: string;
  sender: string;
  title: string;
  subtitle: string;
  palette: string;
  cards: { label: string; message: string }[];
  photos: { url: string; caption: string }[];
  doneTitle: string;
  doneMessage: string;
  signature: string;
}

export const scratchKeepDemo: ScratchKeepContent = {
  recipient: 'Neema',
  sender: 'Baraka',
  title: 'Scratch me, Neema',
  subtitle: 'Six little surprises are hiding under the sparkle. Scratch to find them.',
  palette: 'blush',
  cards: [
    { label: 'Reason 1', message: 'You make everything feel like it is going to be okay.' },
    { label: 'Reason 2', message: 'Your voice notes are my favourite podcast.' },
    { label: 'Reason 3', message: 'You remember the small things, always.' },
    { label: 'A promise', message: 'I will keep choosing you on the boring days too.' },
    { label: 'A memory', message: 'That rainy matatu ride. Best date I never planned.' },
    { label: 'A wish', message: 'Many more years of terrible dancing together.' },
  ],
  photos: [],
  doneTitle: 'You found them all',
  doneMessage: 'Here is a bouquet for the girl who makes every day bloom. Happy anniversary.',
  signature: 'Baraka',
};
