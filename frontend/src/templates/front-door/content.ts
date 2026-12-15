export interface FrontDoorContent {
  recipient: string;
  sender: string;
  signLine: string;
  doorColor: string;
  sealHint: string;
  welcomeTitle: string;
  paragraphs: string[];
  closing: string;
  signature: string;
  photosTitle: string;
  photos: { url: string; caption: string }[];
  wishesTitle: string;
  wishes: string[];
}

export const frontDoorDemo: FrontDoorContent = {
  recipient: 'Wambui',
  sender: 'Your neighbours',
  signLine: 'Wambui’s new home',
  doorColor: 'sage',
  sealHint: 'tap the door to knock',
  welcomeTitle: 'Welcome home, Wambui',
  paragraphs: [
    'A house becomes a home the day someone knocks and the door opens to laughter. We cannot wait to be that knock.',
    'May the kettle always be on, the neighbours always kind, and the walls hold every happy memory you are about to make.',
  ],
  closing: 'With love and a casserole,',
  signature: 'Your neighbours',
  photosTitle: 'Hang these on your first wall',
  photos: [],
  wishesTitle: 'Housewarming wishes',
  wishes: ['Warm mornings and slow Sundays', 'A garden that grows with you', 'Doors that are always open to friends', 'Peace in every corner'],
};
