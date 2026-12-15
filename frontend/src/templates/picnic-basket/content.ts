export interface PicnicBasketContent {
  recipient: string; sender: string; title: string; sealHint: string; tapHint: string; blanket: string;
  items: { item: string; title: string; note: string }[];
  finalButton: string; finalTitle: string; finalMessage: string; signature: string;
}

export const picnicBasketDemo: PicnicBasketContent = {
  recipient: 'Achieng',
  sender: 'Otieno',
  title: 'A picnic, just for you',
  sealHint: 'tap the strap to open the basket',
  tapHint: 'tap each treat to read its note',
  blanket: 'red',
  items: [
    { item: 'bread', title: 'Fresh from the oven', note: 'You are the warm part of every ordinary day.' },
    { item: 'apple', title: 'The apple of my eye', note: 'Cliché? Yes. True? Also yes.' },
    { item: 'jam', title: 'Sweet spot', note: 'You stick with me through everything, like jam on the good toast.' },
    { item: 'flowers', title: 'Picked this morning', note: 'I wanted you to know I think of you before I think of coffee.' },
    { item: 'cake', title: 'Save room', note: 'There is cake at the end, and a question. Say yes to both.' },
  ],
  finalButton: 'The last treat',
  finalTitle: 'Be my picnic partner for life?',
  finalMessage: 'Same blanket, same hill, every Sunday. Forever starts with a basket.',
  signature: 'Otieno',
};
