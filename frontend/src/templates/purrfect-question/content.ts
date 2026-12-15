import type { Pose } from './CatHost';

export interface PurrfectQuestionContent {
  recipient: string;
  hostName: string;
  welcomeBadge: string;
  title: string;
  subtitle: string;
  introLine: string;
  startYes: string;
  startNo: string;
  quizIntro: string;
  questions: { text: string; reaction: string; icon: string; pose: Pose }[];
  yesLabel: string;
  noLabel: string;
  backLabel: string;
  thinkingLine: string;
  loadingMessages: string[];
  revealHeadline: string;
  revealLead: string;
  revealQuestion: string;
  finePrint: string;
  acceptLabel: string;
  rejectLabel: string;
  nagMessages: string[];
  successTitle: string;
  successLine: string;
}

export const purrfectQuestionDemo: PurrfectQuestionContent = {
  recipient: 'Baraka',
  hostName: 'Mochi',
  welcomeBadge: 'Welcome to the magic! ✨',
  title: 'A Totally Useless Website...',
  subtitle: 'But Fun!',
  introLine: "Hi there! I'm Mochi 🐱, and I need your help with something super serious...",
  startYes: 'Sure!',
  startNo: 'Why not?',
  quizIntro: "Let's see how cool you are! Answer honestly NO LYING!",
  questions: [
    { text: 'Do you like kittens?', reaction: 'Aww, yay! 💕', icon: '🐱', pose: 'tilting' },
    { text: 'Are you awesome?', reaction: 'I knew it! ✨', icon: '✨', pose: 'jumping' },
    { text: 'Are you cute?', reaction: 'Hehe, so cute! 🌸', icon: '🌸', pose: 'dancing' },
    { text: 'Do you have a cute smile?', reaction: 'The cutest! 😻', icon: '💕', pose: 'celebrating' },
    { text: 'Do you trust Mochi?', reaction: 'Purrfect... 😼', icon: '😺', pose: 'tilting' },
  ],
  yesLabel: 'YES',
  noLabel: 'NO',
  backLabel: 'Wait, go back! 🐾',
  thinkingLine: 'Hmm... calculating... your fate... meow 😼',
  loadingMessages: ['Analyzing cuteness levels...', 'Consulting the kitten council...', 'Reading your aura... ✨', 'Almost there, meow~'],
  revealHeadline: 'CONGRATULATIONS!',
  revealLead: 'You have officially qualified...',
  revealQuestion: '...to be my Valentine!',
  finePrint: "No take-backs. No refunds. You agreed when you clicked 'Sure!' 😏",
  acceptLabel: 'Accept Fate',
  rejectLabel: 'Reject Fate',
  nagMessages: ['Um... what are you waiting for? 😼', 'Hello?? The button is RIGHT THERE 👆', "You can't escape this... 😏", "I'm not going anywhere, meow~ 🐱"],
  successTitle: 'YAY! Best Valentine ever!',
  successLine: 'I knew I could count on you ❤️! Let the chaos begin! ✨',
};
