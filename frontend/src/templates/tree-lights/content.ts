export interface TreeLightsContent {
  recipient: string; sender: string; kicker: string; startLabel: string; giftsHint: string;
  letterLabel: string; photosLabel: string; wishLabel: string;
  greeting: string; paragraphs: string[]; closing: string; signature: string;
  photosTitle: string; photos: { url: string; caption: string }[];
  wishLine: string; finalLine: string;
}
export const treeLightsDemo: TreeLightsContent = {
  recipient: 'Wanjiru', sender: 'Kamau', kicker: 'A quiet room is waiting for', startLabel: 'Light the tree', giftsHint: 'Three gifts are waiting. Tap one.',
  letterLabel: 'A letter', photosLabel: 'Our moments', wishLabel: 'A wish',
  greeting: 'Merry Christmas, Wanjiru',
  paragraphs: [
    'I wanted you to walk into a room that was waiting just for you, and watch it come alive.',
    'This year was long, and you carried more than anyone saw. I hope today is warm, loud with laughter and full of the food you always make for everyone else.',
    'Wherever I am, home is wherever you are.',
  ],
  closing: 'With all my love,', signature: 'Kamau',
  photosTitle: 'Our favourite moments', photos: [],
  wishLine: 'Close your eyes and make a wish', finalLine: 'May the new year be kind to you.',
};
export const SAMPLE_PHOTOS = [
  { url: '/films/tree/lit.jpg', caption: 'Home' },
  { url: '/films/tree/dark.jpg', caption: 'Waiting' },
];
