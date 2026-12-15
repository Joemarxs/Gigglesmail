export interface SurprisePartyContent {
  recipient: string; sender: string; kicker: string; switchLabel: string;
  bannerText: string; wishLine: string; blowHint: string; giftsHint: string;
  letterLabel: string; photosLabel: string; surpriseLabel: string;
  greeting: string; paragraphs: string[]; closing: string; signature: string;
  photosTitle: string; photos: { url: string; caption: string }[];
  surpriseTitle: string; surpriseLine: string;
}
export const surprisePartyDemo: SurprisePartyContent = {
  recipient: 'Amina', sender: 'Brian', kicker: 'Someone is waiting in the dark for', switchLabel: 'Flip the light switch',
  bannerText: 'HAPPY BIRTHDAY', wishLine: 'Make a wish', blowHint: 'Blow into your phone, or tap the cake',
  giftsHint: 'Three gifts are waiting. Tap one.',
  letterLabel: 'A letter', photosLabel: 'Our moments', surpriseLabel: 'One more thing',
  greeting: 'Happy birthday, Amina',
  paragraphs: [
    'I wanted you to walk into a quiet room and have the whole thing light up around you.',
    'You make ordinary days feel like they were planned just for us. Thank you for every one of them.',
    'I hope this year gives you everything you just wished for.',
  ],
  closing: 'Always yours,', signature: 'Brian',
  photosTitle: 'Our favourite moments', photos: [],
  surpriseTitle: 'Surprise!', surpriseLine: 'Dinner is on me tonight. Wear something nice.',
};
export const SAMPLE_PHOTOS = [
  { url: '/films/party/lit.jpg', caption: 'The party' },
  { url: '/films/party/dark.jpg', caption: 'Before the lights' },
];
