export interface PartyBarrelContent {
  recipient: string; sender: string; headline: string; age: string; sealHint: string; palette: string;
  paragraphs: string[]; wishesTitle: string; wishes: string[]; closing: string; signature: string;
}

export const partyBarrelDemo: PartyBarrelContent = {
  recipient: 'Neema',
  sender: 'Your crew',
  headline: 'Happy Birthday, Neema!',
  age: '30',
  sealHint: 'tap the barrel 3 times',
  palette: 'party',
  paragraphs: [
    'We rolled out the barrel, popped the lid and let the party out. Today is yours, and the whole crew is cheering.',
    'Thank you for being the person who makes every room louder, kinder and more fun. Here is to another year of you.',
  ],
  wishesTitle: 'Party wishes',
  wishes: ['More laughter than you can carry', 'Cake for breakfast, at least once', 'Adventures with the people you love', 'Every dream getting closer'],
  closing: 'Cheers from all of us,',
  signature: 'Your crew',
};
