import { lazy } from 'react';
import type { FieldSection, TemplateDefinition } from './registry';

/**
 * Card packs: every folder in src/cards/<key>/ with a card.json and a Card.tsx is a card.
 * Nothing else needs editing. See docs/ADDING_A_CARD.md.
 */
export interface CardManifest {
  name: string;
  category: string;
  /** Starting price in KES. Optional: you can set the real price in Admin → Cards after syncing. */
  price?: number;
  /** Old packs only; used to pick a starting price (tokenCost × 50) when no price is given. */
  tokenCost?: number;
  accent: string;
  paper: string;
  tagline: string;
  description?: string;
  sortOrder?: number;
  isNew?: boolean;
  supportsPhotos?: boolean;
  /** Ink colour for the name on the catalogue tile (the tile shows public/thumbs/<key>.png) */
  objectInk?: string;
  /** Shown in the editor so people know which tap starts the music */
  opensWith: string;
  /** Played when the card has no music of its own */
  defaultMusic?: string;
  sections: FieldSection[];
  demo: Record<string, unknown>;
}

const MARKUP_HELP = 'Wrap words in *stars* for italics or **double stars** for bold.';
const FIELD_KINDS = ['text', 'textarea', 'toggle', 'seal', 'select', 'textList', 'objectList', 'photos', 'choice'];

const manifests = import.meta.glob('../cards/*/card.json', { eager: true, import: 'default' }) as Record<string, CardManifest>;
const components = import.meta.glob('../cards/*/Card.tsx') as Record<string, () => Promise<{ default: never }>>;

const keyOf = (path: string) => path.split('/')[2];

/** Plain-English problems with a manifest, so a typo gives a clear message instead of a blank card. */
export function checkManifest(key: string, m: CardManifest): string[] {
  const bad: string[] = [];
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(key)) bad.push('the folder name must be lowercase words joined by dashes');
  for (const f of ['name', 'tagline', 'opensWith'] as const) if (!m[f] || typeof m[f] !== 'string') bad.push(`"${f}" is missing`);
  if (m.category && !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(m.category)) bad.push('"category" must be the lowercase slug of a category from Admin → Categories, like "birthday" or "baby-shower"');
  if (m.price !== undefined && (!Number.isInteger(m.price) || m.price < 0)) bad.push('"price" must be a whole number of shillings, 0 or more');
  for (const c of ['accent', 'paper'] as const) if (!/^#[0-9a-fA-F]{6}$/.test(m[c] || '')) bad.push(`"${c}" must be a hex colour like #C9A96E`);
  if (!m.demo || typeof m.demo !== 'object') bad.push('"demo" (sample words) is missing');
  if (!Array.isArray(m.sections) || !m.sections.length) bad.push('"sections" (the editor form) is missing');
  else for (const s of m.sections) for (const f of s.fields || []) {
    if (!FIELD_KINDS.includes(f.kind)) bad.push(`field "${f.key}" has an unknown kind "${f.kind}"`);
    else if (f.kind !== 'seal' && !(f.key in (m.demo || {}))) bad.push(`field "${f.key}" has no sample value in "demo"`);
  }
  if (!components[`../cards/${key}/Card.tsx`]) bad.push('Card.tsx is missing');
  return bad;
}

const expandHelp = (sections: FieldSection[]): FieldSection[] => sections.map((s) => ({
  ...s, fields: s.fields.map((f) => ('help' in f && f.help === '$markup' ? { ...f, help: MARKUP_HELP } : f)),
}));

export const PACKS: Record<string, TemplateDefinition> = {};
export const PACK_INK: Record<string, string> = {};
/** Catalogue details for every pack, used by the admin "sync new cards" button. */
export const PACK_CATALOGUE: Array<{ key: string; name: string; category: string; price: number; accent: string; paper: string; tagline: string; description: string; sort_order: number; is_new: boolean; supports_photos: boolean }> = [];

for (const [path, m] of Object.entries(manifests)) {
  const key = keyOf(path);
  const problems = checkManifest(key, m);
  if (problems.length) { console.error(`[cards] "${key}" was skipped: ${problems.join('; ')}.`); continue; }
  PACKS[key] = {
    key, demo: m.demo, sections: expandHelp(m.sections), opensWith: m.opensWith, defaultMusic: m.defaultMusic,
    component: lazy(components[`../cards/${key}/Card.tsx`]) as TemplateDefinition['component'],
  };
  PACK_INK[key] = m.objectInk || m.accent;   // every pack has a thumbnail picture, so it always fills its tile on the designs page
  PACK_CATALOGUE.push({ key, name: m.name, category: m.category, price: m.price ?? (m.tokenCost ? m.tokenCost * 50 : 150), accent: m.accent, paper: m.paper, tagline: m.tagline,
    description: m.description || '', sort_order: m.sortOrder ?? 50, is_new: !!m.isNew, supports_photos: !!m.supportsPhotos });
}
