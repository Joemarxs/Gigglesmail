export interface TreasureChestContent {
  recipient: string; sender: string; title: string; sealHint: string;
  scrollTitle: string; paragraphs: string[]; closing: string; signature: string;
  treasuresTitle: string; treasures: string[];
}

export const treasureChestDemo: TreasureChestContent = {
  recipient: 'Kamau',
  sender: 'Captain Njeri',
  title: 'A treasure for Kamau',
  sealHint: 'tap to follow the map',
  scrollTitle: 'Dear Kamau,',
  paragraphs: [
    'Many sailors search the seven seas for gold. I found mine the day I met you, and no map was needed.',
    'Happy birthday to the bravest, funniest captain I know. May this year bring you fair winds and full sails.',
  ],
  closing: 'Yours across every sea,',
  signature: 'Captain Njeri',
  treasuresTitle: 'Your treasures',
  treasures: ['A friend who always has your back', 'A laugh that fills the whole ship', 'A heart bigger than the ocean', 'Courage on the roughest days'],
};
