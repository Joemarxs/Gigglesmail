export interface WildflowerNotesContent {
  recipient: string;
  sender: string;
  title: string;
  wrapHint: string;
  palette: string;
  tapHint: string;
  flowers: { flower: string; title: string; note: string }[];
  finalButton: string;
  finalTitle: string;
  finalMessage: string;
  signature: string;
}

export const wildflowerNotesDemo: WildflowerNotesContent = {
  recipient: 'Mama Joyce',
  sender: 'Your Wanjiku',
  title: 'Picked just for you',
  wrapHint: 'tap to unwrap',
  palette: 'sunset',
  tapHint: 'tap each flower to read what it says',
  flowers: [
    { flower: 'peony', title: 'Thank you', note: 'For every early morning you got up so that I could sleep a little longer.' },
    { flower: 'rose', title: 'I see you', note: 'The sacrifices nobody clapped for. I noticed all of them.' },
    { flower: 'daisy', title: 'You taught me', note: 'That kindness is a muscle, and that you were the strongest person in every room.' },
    { flower: 'tulip', title: 'Laugh lines', note: 'I hope I get your laugh, and your patience, and your terrible singing.' },
    { flower: 'lily', title: 'Rest', note: 'This week, someone else is making the tea. That someone is me.' },
  ],
  finalButton: 'One more thing',
  finalTitle: 'Happy Mother’s Day',
  finalMessage: 'You are my favourite place to come home to. I love you more than these flowers can say.',
  signature: 'Your Wanjiku',
};
