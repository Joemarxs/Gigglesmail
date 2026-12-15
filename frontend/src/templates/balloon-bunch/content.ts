export interface BalloonBunchContent {
  recipient: string; sender: string; title: string; sealHint: string; popHint: string; colours: string
  balloons: { title: string; note: string }[];
  finalTitle: string; finalMessage: string; signature: string;
}
export const balloonBunchDemo: BalloonBunchContent = {
  recipient: 'Amani', sender: 'The whole team', title: 'Pop one, read one', sealHint: 'tap the gift to let them go', popHint: 'tap a balloon to pop it', colours: 'rainbow',
  balloons: [
    { title: 'Because you listen', note: 'You hear the thing we did not say, and you answer that one too.' },
    { title: 'Because you try', note: 'Nobody works harder at being kind. We notice, even when you think we do not.' },
    { title: 'Because you laugh', note: 'Our office is quieter without you for exactly one reason: your laugh.' },
    { title: 'Because you stayed', note: 'Through the tough quarters and the long Fridays. Thank you.' },
    { title: 'Because it is your day', note: 'No meetings. No emails. Just cake and people who like you.' },
  ],
  finalTitle: 'Happy birthday, Amani', finalMessage: 'Every balloon was true. Now go and get your cake.', signature: 'The whole team',
};
