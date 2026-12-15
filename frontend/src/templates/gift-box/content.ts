export interface GiftBoxContent {
  recipient: string; sender: string; title: string; sealHint: string; boxColor?: string; ribbonColor?: string;
  tagLine: string;
  letterTitle: string; paragraphs: string[]; closing: string; signature: string;
  couponsTitle: string; coupons: { title: string; detail: string }[];
}

export const giftBoxDemo: GiftBoxContent = {
  recipient: 'Mum',
  sender: 'Your Brian',
  title: 'Something for you, Mum',
  sealHint: 'tap the bow to untie it',
  tagLine: 'To Mum, with love',
  letterTitle: 'Dear Mum,',
  paragraphs: [
    'You have given me a lifetime of gifts that never came in a box. This one is small, but every part of it is meant.',
    'Inside are a few promises I would like to keep. Cash them in whenever you like. No expiry date.',
  ],
  closing: 'Forever your boy,',
  signature: 'Brian',
  couponsTitle: 'Gift coupons for you',
  coupons: [
    { title: 'One Sunday lunch', detail: 'I cook, you rest. Dessert included.' },
    { title: 'A long phone call', detail: 'No rushing. I will put the phone down for nothing.' },
    { title: 'Garden day', detail: 'I do the digging. You supervise with tea.' },
    { title: 'A big hug', detail: 'Redeemable any time, anywhere, no questions.' },
  ],
};
