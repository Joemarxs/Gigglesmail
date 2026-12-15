export interface ChristmasTreeContent {
  recipient: string; sender: string; title: string; sealHint: string; tapHint: string
  ornaments: { title: string; note: string }[];
  finalButton: string; finalTitle: string; finalMessage: string; signature: string;
}
export const christmasTreeDemo: ChristmasTreeContent = {
  recipient: 'Family', sender: 'Njoroge', title: 'Our tree, your notes', sealHint: 'tap the present to light the tree', tapHint: 'tap every ornament to read it',
  ornaments: [
    { title: 'The red one', note: 'For every Christmas we squeezed fourteen people into one living room. Best years.' },
    { title: 'The gold one', note: 'For Dad, who still thinks he is in charge of the grill. He is not. Love you.' },
    { title: 'The blue one', note: 'For the cousins who travel the farthest and still make it home.' },
    { title: 'The silver one', note: 'For everyone we miss at the table this year. We set a place for you.' },
    { title: 'The green one', note: 'For the new year: more laughing, less rushing, everyone present.' },
    { title: 'The pink one', note: 'For you, reading this. You make our family a better one.' },
  ],
  finalButton: 'The last present', finalTitle: 'Merry Christmas, Family',
  finalMessage: 'Eat too much, nap on the couch and keep the tree up until January.', signature: 'Njoroge',
};
