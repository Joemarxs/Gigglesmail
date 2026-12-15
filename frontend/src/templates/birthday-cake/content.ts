export interface BirthdayCakeContent {
  recipient: string; sender: string; headline: string; sealHint: string; blowHint: string; cake?: string; candles?: string
  paragraphs: string[]; closing: string; signature: string; wishTitle: string; wishes: string[];
}
export const birthdayCakeDemo: BirthdayCakeContent = {
  recipient: 'Baraka', sender: 'Your people', headline: 'Make a wish, Baraka', sealHint: 'tap the dome to lift it', blowHint: 'tap each flame to blow it out', cake: 'pink', candles: '5',
  paragraphs: ['Another year, and somehow you keep getting better at being you.', 'Thank you for being the friend who shows up, the laugh we wait for and the plan that always works out.', 'Today is yours. Eat the big slice.'],
  closing: 'Love always,', signature: 'Your people', wishTitle: 'What we wish you',
  wishes: ['Cake for breakfast', 'Good news, often', 'Rest without guilt', 'Every dream, one at a time'],
};
