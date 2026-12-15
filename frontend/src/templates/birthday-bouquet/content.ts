export interface BirthdayBouquetContent {
  recipient: string; sender: string; kicker: string; headline: string; bouquet: string; startLabel: string;
  greeting: string; paragraphs: string[]; closing: string; signature: string;
  photosTitle: string; photos: { url: string; caption: string }[];
  wishLine: string; finalLine: string;
}
export const birthdayBouquetDemo: BirthdayBouquetContent = {
  recipient: 'Amani', sender: 'Zawadi', kicker: 'Flowers are on their way to', headline: 'Happy Birthday', bouquet: 'blush', startLabel: 'Open your flowers',
  greeting: 'Dear Amani,',
  paragraphs: [
    'I could not fit this into a card, so I sent you a whole bouquet instead.',
    'Another year around the sun suits you. May this one be gentle, loud when it needs to be, and full of people who are glad you exist.',
    'Thank you for every ordinary day you made better.',
  ],
  closing: 'Happy birthday, always,', signature: 'Zawadi',
  photosTitle: 'A few of my favourite moments',
  photos: [],
  wishLine: 'Close your eyes and make a wish',
  finalLine: 'May every wish find you.',
};

/** Shown only on the public sample page, so visitors can see the photo step. Real cards use the sender's own uploads. */
export const SAMPLE_PHOTOS = [
  { url: '/bouquets/demo-1.jpg', caption: 'Where it all begins' },
  { url: '/bouquets/demo-2.jpg', caption: 'Slow mornings' },
  { url: '/bouquets/demo-3.jpg', caption: 'Just because' },
];
