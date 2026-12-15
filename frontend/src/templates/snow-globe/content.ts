export interface SnowGlobeContent {
  recipient: string; sender: string; title: string; sealHint: string; scene: string
  greeting: string; paragraphs: string[]; closing: string; signature: string;
}
export const snowGlobeDemo: SnowGlobeContent = {
  recipient: 'Mama', sender: 'Wambui', title: 'A little snow for you', sealHint: 'tap the globe to shake it', scene: 'cabin',
  greeting: 'Merry Christmas, Mama',
  paragraphs: ['This year has been a long one, and you carried more than anyone saw.', 'I hope today is quiet, warm and full of the food you always make for everyone else.', 'Whatever the weather outside, home is wherever you are.'],
  closing: 'With all my love,', signature: 'Wambui',
};
