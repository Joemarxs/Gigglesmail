export type Block =
  | { type: 'h1'; text: string }
  | { type: 'h2'; text: string }
  | { type: 'h3'; text: string }
  | { type: 'p'; text: string }
  | { type: 'ul'; items: string[] }
  | { type: 'ol'; items: string[] };
export type Inline = { t: 'text' | 'b' | 'i' | 'a'; v: string; href?: string };
export function parseBlocks(source: string): Block[];
export function parseInline(text: string): Inline[];
export function toHtml(source: string): string;
export function plainText(source: string): string;
