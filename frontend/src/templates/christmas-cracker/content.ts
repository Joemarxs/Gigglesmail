export interface ChristmasCrackerContent {
  recipient: string; sender: string; kicker: string; hint: string;
  jokeSetup: string; jokePunch: string;
  greeting: string; paragraphs: string[]; closing: string; signature: string;
}
export const christmasCrackerDemo: ChristmasCrackerContent = {
  recipient: 'Wanjiru', sender: 'Kamau', kicker: 'A Christmas cracker for', hint: 'Drag the ends apart to pull it',
  jokeSetup: 'What do you get if you cross a snowman with a vampire?',
  jokePunch: 'Frostbite.',
  greeting: 'Merry Christmas, Wanjiru',
  paragraphs: [
    'Every year I save a seat for you at the table, even when you are far away.',
    'I hope today is loud, warm and full of terrible jokes just like that one.',
    'Wear the crown. That is an order.',
  ],
  closing: 'Love always,', signature: 'Kamau',
};
