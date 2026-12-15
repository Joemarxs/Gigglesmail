export interface GoldenHourContent {
  recipient: string;
  envelopeLabel: string;
  sealHint: string;
  headline: string;
  tagline: string;
  paragraphs: string[];
  closing: string;
  signature: string;
}

export const goldenHourDemo: GoldenHourContent = {
  recipient: 'Wanjiru',
  envelopeLabel: 'To: Wanjiru',
  sealHint: 'tap the seal ✨',
  headline: 'Happy Birthday, Wanjiru! 🎂✨',
  tagline: "Stop everything — it's YOUR day, Queen. 👑",
  paragraphs: [
    "Listen, not everyone gets a big sister who's basically a whole blueprint. But I did. Lucky me, right? You didn't just raise the bar — you ***built*** it, painted it and branded it.",
    "Designer. Scholar. The one who walks into a room and the room just *knows*. You've got that energy — straightforward, no-nonsense, all heart. You don't just dream big, you execute bigger.",
    'So today, forget the deadlines. Forget the to-do list. Today is about *you* — the woman who makes everything she touches a little more beautiful, a little more bold, a little more ***Wanjiru***.',
    "Here's to another year of you being absolutely, unapologetically, ridiculously brilliant. 🥂",
  ],
  closing: 'With all my love & admiration,',
  signature: 'Your proudest little sibling ❤️‍🔥',
};
