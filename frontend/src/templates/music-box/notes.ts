/** A small music-box synth: bright plucked tines that ring for a second or two. */
let ctx: AudioContext | null = null;
const SCALE = [523.25, 587.33, 659.25, 698.46, 783.99, 880, 987.77, 1046.5, 1174.66, 1318.51, 1396.91, 1567.98]; // C5 up to G6

export function audioContext() {
  if (!ctx) {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

export function playNote(index: number, volume = 0.5) {
  const ac = audioContext(); if (!ac) return;
  const f = SCALE[index % SCALE.length], t = ac.currentTime;
  const out = ac.createGain(); out.gain.value = volume; out.connect(ac.destination);
  // tine: a fundamental, a bright inharmonic partial and a tiny click, each with its own decay
  const partials: [number, number, number][] = [[1, 0.8, 1.9], [2.76, 0.28, 0.7], [5.4, 0.1, 0.25]];
  for (const [mult, amp, decay] of partials) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = 'sine'; o.frequency.value = f * mult;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(amp, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0008, t + decay);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + decay + 0.05);
  }
}

/** Brahms' Lullaby (public domain), mapped onto the twelve keys: [key, beats]. */
export const LULLABY: [number, number][] = [
  [2, 0.75], [2, 0.25], [4, 1.5], [2, 0.75], [2, 0.25], [4, 1.5], [2, 0.5], [4, 0.5], [7, 1], [6, 1], [5, 0.5], [5, 0.5], [4, 2],
  [1, 0.75], [2, 0.25], [3, 1.5], [1, 0.75], [1, 0.25], [2, 0.5], [3, 1], [1, 0.5], [3, 0.5], [6, 1], [5, 1], [4, 1], [6, 0.5], [7, 2.5],
];
