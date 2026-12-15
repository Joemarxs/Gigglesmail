/** Artwork the QR code sits inside. `qr` is where the square code goes, as fractions of the frame's width and height. */
export interface QrFrame {
  key: string;
  label: string;
  src: string | null;
  aspect: number; // width / height
  qr: { x: number; y: number; w: number };
}

export const QR_FRAMES: QrFrame[] = [
  { key: 'none', label: 'Plain', src: null, aspect: 1, qr: { x: 0, y: 0, w: 1 } },
  { key: 'hands', label: 'Hands', src: '/qr-frames/hands.webp', aspect: 1.6313, qr: { x: 0.395, y: 0.3487, w: 0.2105 } },
  { key: 'held', label: 'Held', src: '/qr-frames/wood.webp', aspect: 1, qr: { x: 0.3628, y: 0.3135, w: 0.2734 } },
  { key: 'beach', label: 'Beach', src: '/qr-frames/beach.webp', aspect: 1, qr: { x: 0.353, y: 0.3545, w: 0.293 } },
];

export const frameFor = (key?: string) => QR_FRAMES.find((f) => f.key === key) || QR_FRAMES[0];
