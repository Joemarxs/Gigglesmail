export interface SantaDeliveryContent {
  recipient: string; sender: string; kicker: string; startLabel: string;
  storyLines: string[]; sealHint: string;
  greeting: string; paragraphs: string[]; closing: string; signature: string;
}
export const santaDeliveryDemo: SantaDeliveryContent = {
  recipient: 'Wanjiru', sender: 'Kamau', kicker: 'Something is on its way to', startLabel: 'Watch it arrive',
  storyLines: ['Far above the sleeping village…', 'he found the one door he was looking for.', 'And left something just for you.'],
  sealHint: 'Tap the seal',
  greeting: 'Merry Christmas, Wanjiru',
  paragraphs: [
    'I asked a certain someone to make one very special stop this year.',
    'I hope you hear the bells tonight, and I hope you know how loved you are.',
    'Open the gift tomorrow. Keep this letter forever.',
  ],
  closing: 'With all my love,', signature: 'Kamau',
};
