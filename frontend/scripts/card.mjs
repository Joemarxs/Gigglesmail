#!/usr/bin/env node
/**
 *   pnpm card:new my-card-name     create src/cards/my-card-name/ ready to edit
 *   pnpm card:check                check every card pack (details, form fields, sample words, pictures, thumbnail)
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { root } from './env.mjs';

const cardsDir = join(root, 'src', 'cards');
const publicDir = join(root, 'public');
const KINDS = ['text', 'textarea', 'toggle', 'seal', 'select', 'textList', 'objectList', 'photos', 'choice'];
const titleCase = (k) => k.split('-').map((w) => w[0].toUpperCase() + w.slice(1)).join(' ');
const componentName = (k) => k.split('-').map((w) => w[0].toUpperCase() + w.slice(1)).join('');

function newCard(key) {
  if (!key || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(key)) { console.error('Give the card a name in lowercase words joined by dashes, for example: pnpm card:new paper-lantern'); process.exit(1); }
  const dir = join(cardsDir, key);
  if (existsSync(dir)) { console.error(`src/cards/${key} already exists.`); process.exit(1); }
  mkdirSync(dir, { recursive: true });
  mkdirSync(join(publicDir, 'pack', key), { recursive: true });
  const manifest = {
    name: titleCase(key), category: 'surprise', price: 150, accent: '#C9A96E', paper: '#FFF8F0', sortOrder: 50, isNew: true, supportsPhotos: false,
    tagline: 'One line that sells the card.',
    description: 'Two sentences about what the person sees and taps.',
    objectInk: '#5A3320',
    opensWith: 'the first tap',
    sections: [
      { title: 'The card', fields: [
        { kind: 'text', key: 'recipient', label: 'Who is it for?', max: 40, renames: true, help: 'When you finish typing, the name is updated everywhere in the card.' },
        { kind: 'text', key: 'sender', label: 'From', max: 40 },
        { kind: 'text', key: 'sealHint', label: 'Hint before opening', max: 50 },
      ] },
      { title: 'Message', fields: [
        { kind: 'textList', key: 'paragraphs', label: 'Paragraphs', itemLabel: 'Paragraph', max: 6, rows: 4, help: '$markup' },
        { kind: 'text', key: 'closing', label: 'Closing', max: 60 },
        { kind: 'text', key: 'signature', label: 'Signed', max: 40 },
      ] },
    ],
    demo: { recipient: 'Amani', sender: 'Wanjiru', sealHint: 'tap to open', paragraphs: ['A first paragraph of sample words.', 'A second one.'], closing: 'With love,', signature: 'Wanjiru' },
  };
  writeFileSync(join(dir, 'card.json'), JSON.stringify(manifest, null, 2) + '\n');
  writeFileSync(join(dir, 'Card.tsx'), `import { useState } from 'react';
import { motion } from 'framer-motion';
import { AudioDock, useCardAudio } from '@/templates/shared/audio';
import { RichText } from '@/templates/shared/RichText';

/** Same names as the "key" of every field in card.json. */
interface Content {
  recipient: string; sender: string; sealHint: string;
  paragraphs: string[]; closing: string; signature: string;
}

// Pictures for this card live in public/pack/${key}/. Write them as plain paths: '/pack/${key}/art.webp'.
export default function ${componentName(key)}({ content }: { content: Content }) {
  const audio = useCardAudio();
  const [open, setOpen] = useState(false);

  return (
    <div className="relative w-full h-screen h-[100dvh] overflow-y-auto overflow-x-hidden grid place-items-center px-6" style={{ background: '#FFF8F0' }}>
      {!open ? (
        <button type="button" onClick={() => { audio.start(); setOpen(true); }} className="text-center">
          <p className="font-['Great_Vibes'] text-5xl text-[#5A3320]">For {content.recipient}</p>
          <p className="font-hand text-2xl mt-3 text-[#5A3320]">{content.sealHint}</p>
        </button>
      ) : (
        <motion.div className="max-w-md py-14 space-y-4" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
          {content.paragraphs.filter(Boolean).map((p, i) => <p key={i} className="font-['Cormorant_Garamond'] text-[21px] leading-[1.5] text-[#3C2E22]"><RichText text={p} strongClassName="font-bold" /></p>)}
          <p className="font-['Cormorant_Garamond'] italic text-xl text-[#7a5a3a]">{content.closing}</p>
          <p className="font-['Great_Vibes'] text-4xl text-[#5A3320]">{content.signature}</p>
        </motion.div>
      )}
      <AudioDock variant="candy" />
    </div>
  );
}
`);
  console.log(`Created src/cards/${key}/ and public/pack/${key}/\n\nNext:\n  1. Edit card.json (name, price, colours, form fields, sample words) and Card.tsx.\n  2. Put a 640x640 thumbnail at public/thumbs/${key}.png. It fills the whole tile on the designs page, so paint the background in and keep the subject away from the bottom third (the name sits there).\n  3. pnpm dev, then open /demo/${key}\n  4. pnpm card:check`);
}

function check() {
  const keys = existsSync(cardsDir) ? readdirSync(cardsDir).filter((n) => statSync(join(cardsDir, n)).isDirectory()) : [];
  let bad = 0;
  for (const key of keys) {
    const problems = [];
    const dir = join(cardsDir, key);
    let m;
    try { m = JSON.parse(readFileSync(join(dir, 'card.json'), 'utf8')); } catch (e) { problems.push(`card.json is missing or is not valid JSON (${e.message})`); }
    if (!existsSync(join(dir, 'Card.tsx'))) problems.push('Card.tsx is missing');
    if (m) {
      if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(key)) problems.push('the folder name must be lowercase words joined by dashes');
      for (const f of ['name', 'tagline', 'opensWith']) if (!m[f]) problems.push(`"${f}" is missing`);
      if (m.category && !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(m.category)) problems.push('"category" must be the lowercase slug of a category from Admin → Categories, like "birthday" or "baby-shower"');
      if (m.price !== undefined && (!Number.isInteger(m.price) || m.price < 0)) problems.push('"price" must be a whole number of shillings, 0 or more');
      for (const c of ['accent', 'paper']) if (!/^#[0-9a-fA-F]{6}$/.test(m[c] || '')) problems.push(`"${c}" must be a hex colour like #C9A96E`);
      if (m.name && m.name.length > 60) problems.push('"name" is longer than 60 letters');
      if (m.tagline && m.tagline.length > 140) problems.push('"tagline" is longer than 140 letters');
      if (!m.demo || typeof m.demo !== 'object') problems.push('"demo" (sample words) is missing');
      const seen = new Set();
      for (const s of m.sections || []) for (const f of s.fields || []) {
        if (!KINDS.includes(f.kind)) problems.push(`field "${f.key}" has an unknown kind "${f.kind}"`);
        if (f.kind !== 'seal' && m.demo && !(f.key in m.demo)) problems.push(`field "${f.key}" has no sample value in "demo"`);
        if (seen.has(f.key)) problems.push(`field "${f.key}" appears twice`);
        seen.add(f.key);
        if ((f.kind === 'select' || f.kind === 'choice') && !(f.options || []).length) problems.push(`field "${f.key}" needs "options"`);
      }
      if (!(m.sections || []).length) problems.push('"sections" (the editor form) is missing');
      if (!SKIP_MEDIA && m.defaultMusic && !existsSync(join(publicDir, m.defaultMusic))) problems.push(`defaultMusic ${m.defaultMusic} is not in public/`);
    }
    if (!SKIP_MEDIA && !existsSync(join(publicDir, 'thumbs', `${key}.png`))) problems.push(`the thumbnail public/thumbs/${key}.png is missing (640x640)`);
    if (!SKIP_MEDIA && existsSync(join(publicDir, 'thumbs', `${key}.png`))) {
      const h = readFileSync(join(publicDir, 'thumbs', `${key}.png`)).subarray(0, 26);
      const w = h.readUInt32BE(16), ht = h.readUInt32BE(20);
      if (w !== ht) console.warn(`  note ${key}: the thumbnail is ${w}x${ht}. Make it square (640x640) and fill the whole picture: it is shown edge to edge on the designs page.`);
    }
    if (problems.length) { bad++; console.error(`\n${key}\n` + problems.map((p) => '  - ' + p).join('\n')); }
    else console.log(`ok  ${key}`);
  }
  if (!keys.length) console.log('No card packs yet.');
  if (bad) process.exit(1);
}

// On Cloudflare Pages (CF_PAGES=1) the pictures, films and sounds are in R2, not in git, so their files cannot be checked there.
var SKIP_MEDIA = process.env.CF_PAGES === '1' || process.env.SKIP_MEDIA_CHECK === '1';
const [cmd, arg] = process.argv.slice(2);
if (cmd === 'new') newCard(arg);
else if (cmd === 'check') check();
else { console.log('Use: card.mjs new <name> | check'); process.exit(1); }
