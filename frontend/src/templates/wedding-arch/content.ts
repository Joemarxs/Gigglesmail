import { weddingDemo, type WeddingContent } from '../shared/WeddingDetails';
export interface WeddingArchContent extends WeddingContent { sealHint: string; bloom: string }
export const weddingArchDemo: WeddingArchContent = { ...weddingDemo, sealHint: 'tap the gate to open it', bloom: 'blush' };
