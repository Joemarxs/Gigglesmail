export interface ShakeGlobeContent {
  recipient: string; sender: string; title: string; scene: string; hint: string
  greeting: string; paragraphs: string[]; closing: string; signature: string;
}
export const SHAKE_SCENES = [
  { value: 'cabin', label: 'Cosy cabin' }, { value: 'tree', label: 'Christmas tree' }, { value: 'snowman', label: 'Snowman' },
];
export const shakeGlobeDemo: ShakeGlobeContent = {
  recipient: 'Mama', sender: 'Wambui', title: 'Merry Christmas, Mama', scene: 'cabin', hint: 'Shake it, or your phone',
  greeting: 'Dear Mama,',
  paragraphs: ['This year has been a long one, and you carried more than anyone saw.', 'I hope today is quiet, warm and full of the food you always make for everyone else.', 'Whatever the weather outside, home is wherever you are.'],
  closing: 'With all my love,', signature: 'Wambui',
};
