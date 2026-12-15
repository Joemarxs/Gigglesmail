export interface VintageRadioContent {
  recipient: string; sender: string; title: string; sealHint: string;
  musicLabel: string; voiceLabel: string;
  messagesTitle: string; messages: string[]; closing: string; signature: string;
}

export const vintageRadioDemo: VintageRadioContent = {
  recipient: 'Amani',
  sender: 'Wanjiru',
  title: 'Tune in, Amani',
  sealHint: 'tap the radio to switch it on',
  musicLabel: 'Our song',
  voiceLabel: 'A message for you',
  messagesTitle: 'Notes left by the radio',
  messages: [
    'I heard this song and thought of you before I thought of anything else.',
    'Turn the dial slowly. Somewhere between the static there is a message just for you.',
    'No matter how far the signal travels, it always finds its way back home.',
    'Keep the volume up. Some things are worth hearing twice.',
  ],
  closing: 'Always on your frequency,',
  signature: 'Wanjiru',
};
