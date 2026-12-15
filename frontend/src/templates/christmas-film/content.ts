export interface ChristmasFilmContent {
  recipient: string; sender: string; kicker: string; startLabel: string;
  storyLines: string[]; openHint: string;
  greeting: string; paragraphs: string[]; closing: string; signature: string;
}
export const christmasFilmDemo: ChristmasFilmContent = {
  recipient: 'Mama', sender: 'Wambui', kicker: 'A little something for', startLabel: 'Play',
  storyLines: ['Wrapped by hand.', 'Every word, meant.', 'Waiting under the tree.'],
  openHint: 'Tap the gift to open it',
  greeting: 'Merry Christmas, Mama',
  paragraphs: [
    'This year was long, and you carried more than anyone saw.',
    'I hope today is quiet, warm and full of the food you always make for everyone else.',
    'Wherever I am, home is wherever you are.',
  ],
  closing: 'With all my love,', signature: 'Wambui',
};
