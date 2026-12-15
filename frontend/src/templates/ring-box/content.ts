import { weddingDemo, type WeddingContent } from '../shared/WeddingDetails';
export interface RingBoxContent extends WeddingContent { sealHint: string; velvet: string }
export const ringBoxDemo: RingBoxContent = { ...weddingDemo, partner1: 'Amina', partner2: 'Daniel', intro: 'Two hearts, one yes', venue: 'Lake Naivasha Sopa Lodge', address: 'South Lake Road, Naivasha', sealHint: 'tap the box, see the ring', velvet: 'navy' };
