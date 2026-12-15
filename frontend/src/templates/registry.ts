import { lazy, type ComponentType, type LazyExoticComponent } from 'react';
import { goldenHourDemo } from './golden-hour/content';
import { velvetRoseDemo } from './velvet-rose/content';
import { secretGardenDemo } from './secret-garden/content';
import { wildflowerNotesDemo } from './wildflower-notes/content';
import { scratchKeepDemo } from './scratch-keep/content';
import { frontDoorDemo } from './front-door/content';
import { treasureChestDemo } from './treasure-chest/content';
import { giftBoxDemo } from './gift-box/content';
import { musicBoxDemo } from './music-box/content';
import { weddingFields } from './shared/WeddingDetails';
import { weddingArchDemo } from './wedding-arch/content';
import { ringBoxDemo } from './ring-box/content';
import { snowGlobeDemo } from './snow-globe/content';
import { shakeGlobeDemo, SHAKE_SCENES } from './shake-globe/content';
import { christmasCrackerDemo } from './christmas-cracker/content';
import { christmasFilmDemo } from './christmas-film/content';
import { surprisePartyDemo } from './surprise-party/content';
import { treeLightsDemo } from './tree-lights/content';
import { birthdayBouquetDemo } from './birthday-bouquet/content';
import { BOUQUETS } from './birthday-bouquet/bouquets';
import { santaDeliveryDemo } from './santa-delivery/content';
import { christmasTreeDemo } from './christmas-tree/content';
import { birthdayCakeDemo } from './birthday-cake/content';
import { balloonBunchDemo } from './balloon-bunch/content';
import { PALETTE_OPTIONS, FLOWER_OPTIONS } from './shared/flowers';
import { PACKS } from './packs';

/* ---------------------------------------------------------------- schema */

export interface SubField {
  key: string;
  label: string;
  kind: 'text' | 'textarea' | 'select';
  options?: { value: string; label: string }[];
  placeholder?: string;
}

export type Field =
  | { kind: 'text'; key: string; label: string; help?: string; max?: number; renames?: boolean }
  | { kind: 'textarea'; key: string; label: string; help?: string; rows?: number }
  | { kind: 'toggle'; key: string; label: string; help?: string }
  | { kind: 'seal'; key: 'seal'; label: string }
  | { kind: 'select'; key: string; label: string; options: { value: string; label: string }[]; help?: string }
  | { kind: 'textList'; key: string; label: string; itemLabel: string; max: number; rows?: number; help?: string }
  | { kind: 'objectList'; key: string; label: string; itemLabel: string; max: number; fields: SubField[]; help?: string }
  | { kind: 'photos'; key: string; label: string; max: number; help?: string }
  | { kind: 'choice'; key: string; label: string; options: { value: string; label: string; image: string }[]; help?: string };

export interface FieldSection {
  title: string;
  fields: Field[];
}

export interface TemplateDefinition {
  key: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  component: LazyExoticComponent<ComponentType<{ content: any }>>;
  demo: Record<string, unknown>;
  sections: FieldSection[];
  /** Shown in the editor so people know which tap starts the music */
  opensWith: string;
  /** Played when the card has no music of its own */
  defaultMusic?: string;
}

const MARKUP_HELP = 'Wrap words in *stars* for italics or **double stars** for bold.';

const SEAL_FIELD: Field = { kind: 'seal', key: 'seal', label: 'Choose your seal' };
const DOOR_OPTIONS = [
  { value: 'sage', label: 'Sage green' }, { value: 'navy', label: 'Navy' }, { value: 'rose', label: 'Rose' },
  { value: 'mustard', label: 'Mustard' }, { value: 'red', label: 'Cherry red' }, { value: 'teal', label: 'Teal' },
];

const POSES = ['idle', 'waving', 'tilting', 'jumping', 'dancing', 'celebrating', 'shocked'].map((p) => ({
  value: p, label: p[0].toUpperCase() + p.slice(1),
}));

export const TEMPLATES: Record<string, TemplateDefinition> = {
  'golden-hour': {
    key: 'golden-hour',
    component: lazy(() => import('./golden-hour/GoldenHour')),
    demo: goldenHourDemo as unknown as Record<string, unknown>,
    opensWith: 'tapping the gold seal',
    sections: [
      { title: 'Envelope', fields: [
        { kind: 'text', key: 'recipient', label: 'Who is it for?', max: 60, renames: true, help: 'When you finish typing, the name is updated everywhere in the card.' },
        { kind: 'text', key: 'envelopeLabel', label: 'Written on the envelope', max: 40 },
        { kind: 'text', key: 'sealHint', label: 'Hint under the envelope', max: 40 },
        SEAL_FIELD,
      ] },
      { title: 'Letter', fields: [
        { kind: 'text', key: 'headline', label: 'Headline', max: 80 },
        { kind: 'text', key: 'tagline', label: 'Opening line', max: 120 },
        { kind: 'textList', key: 'paragraphs', label: 'Paragraphs', itemLabel: 'Paragraph', max: 8, rows: 4, help: MARKUP_HELP },
        { kind: 'text', key: 'closing', label: 'Closing', max: 80 },
        { kind: 'text', key: 'signature', label: 'Signed', max: 80 },
      ] },
    ],
  },
  'velvet-rose': {
    key: 'velvet-rose',
    component: lazy(() => import('./velvet-rose/VelvetRose')),
    demo: velvetRoseDemo as unknown as Record<string, unknown>,
    opensWith: 'tapping the envelope',
    sections: [
      { title: 'Cover', fields: [
        { kind: 'text', key: 'recipient', label: 'Who is it for?', max: 60, renames: true, help: 'When you finish typing, the name is updated everywhere in the card.' },
        { kind: 'text', key: 'coverTitle', label: 'Title above the envelope', max: 50 },
        { kind: 'text', key: 'occasion', label: 'Occasion', max: 40 },
        { kind: 'text', key: 'openHint', label: 'Hint under the envelope', max: 30 },
      ] },
      { title: 'Letter', fields: [
        { kind: 'text', key: 'dateLine', label: 'Date line', max: 40 },
        { kind: 'text', key: 'salutation', label: 'Greeting', max: 60 },
        { kind: 'textList', key: 'paragraphs', label: 'Paragraphs', itemLabel: 'Paragraph', max: 8, rows: 5 },
        { kind: 'text', key: 'sparkleWords', label: 'Words written in red ink', max: 200, help: 'Separate with commas. Their name is always in red ink.' },
        { kind: 'text', key: 'closing', label: 'Closing', max: 60 },
        { kind: 'text', key: 'signature', label: 'Signed', max: 60 },
      ] },
      { title: 'Footer', fields: [
        { kind: 'text', key: 'footer', label: 'Small line at the bottom of the letter', max: 40 },
      ] },
    ],
  },
  'secret-garden': {
    key: 'secret-garden',
    component: lazy(() => import('./secret-garden/SecretGarden')),
    demo: secretGardenDemo as unknown as Record<string, unknown>,
    opensWith: 'their first tap on the keypad',
    sections: [
      { title: 'Lock screen', fields: [
        { kind: 'text', key: 'recipient', label: 'Who is it for?', max: 40, renames: true, help: 'When you finish typing, the name is updated everywhere in the card.' },
        { kind: 'text', key: 'sender', label: 'From', max: 40 },
        { kind: 'text', key: 'lockLine', label: 'Line under the names', max: 50 },
        { kind: 'text', key: 'pin', label: 'Secret code (3 to 6 digits)', max: 6, help: 'A playful lock, not real security: anyone with the link can still find the code. Leave empty to skip the lock.' },
        { kind: 'text', key: 'pinHint', label: 'Hint for the code', max: 60, help: 'Shown after two wrong tries.' },
        { kind: 'text', key: 'envelopeHint', label: 'Hint on the bouquet', max: 30 },
      ] },
      { title: 'Letter', fields: [
        { kind: 'text', key: 'greeting', label: 'Greeting', max: 60 },
        { kind: 'textList', key: 'paragraphs', label: 'Paragraphs', itemLabel: 'Paragraph', max: 8, rows: 4, help: MARKUP_HELP },
        { kind: 'text', key: 'closing', label: 'Closing', max: 60 },
        { kind: 'text', key: 'signature', label: 'Signed', max: 40 },
      ] },
      { title: 'Photos', fields: [
        { kind: 'text', key: 'photosTitle', label: 'Title', max: 50 },
        { kind: 'photos', key: 'photos', label: 'Polaroids', max: 6, help: 'They stack up and flip through one by one. Hidden when empty.' },
      ] },
      { title: 'Reasons and ending', fields: [
        { kind: 'text', key: 'reasonsTitle', label: 'Reasons title', max: 50 },
        { kind: 'textList', key: 'reasons', label: 'Reasons', itemLabel: 'Reason', max: 8, rows: 1 },
        { kind: 'text', key: 'finalTitle', label: 'Final title', max: 50 },
        { kind: 'text', key: 'finalLine', label: 'Final line', max: 100 },
      ] },
    ],
  },
  'wildflower-notes': {
    key: 'wildflower-notes',
    component: lazy(() => import('./wildflower-notes/WildflowerNotes')),
    demo: wildflowerNotesDemo as unknown as Record<string, unknown>,
    opensWith: 'tapping to unwrap the bouquet',
    sections: [
      { title: 'Bouquet', fields: [
        { kind: 'text', key: 'recipient', label: 'Who is it for?', max: 40, renames: true, help: 'When you finish typing, the name is updated everywhere in the card.' },
        { kind: 'text', key: 'sender', label: 'From', max: 40 },
        { kind: 'text', key: 'title', label: 'Title', max: 50 },
        { kind: 'select', key: 'palette', label: 'Flower colours', options: PALETTE_OPTIONS },
        { kind: 'text', key: 'wrapHint', label: 'Hint on the wrapped bouquet', max: 30 },
        { kind: 'text', key: 'tapHint', label: 'Hint after unwrapping', max: 60 },
      ] },
      { title: 'Flowers and notes', fields: [
        { kind: 'objectList', key: 'flowers', label: 'Flowers', itemLabel: 'Flower', max: 7, help: 'Each flower hides one note. Up to 7.', fields: [
          { key: 'flower', label: 'Flower', kind: 'select', options: FLOWER_OPTIONS },
          { key: 'title', label: 'Note title', kind: 'text' },
          { key: 'note', label: 'Note', kind: 'textarea' },
        ] },
      ] },
      { title: 'Final message', fields: [
        { kind: 'text', key: 'finalButton', label: 'Button after all notes are read', max: 30 },
        { kind: 'text', key: 'finalTitle', label: 'Title', max: 50 },
        { kind: 'textarea', key: 'finalMessage', label: 'Message', rows: 3 },
        { kind: 'text', key: 'signature', label: 'Signed', max: 40 },
      ] },
    ],
  },
  'scratch-keep': {
    key: 'scratch-keep',
    component: lazy(() => import('./scratch-keep/ScratchKeep')),
    demo: scratchKeepDemo as unknown as Record<string, unknown>,
    opensWith: 'their first scratch',
    sections: [
      { title: 'Cover', fields: [
        { kind: 'text', key: 'recipient', label: 'Who is it for?', max: 40, renames: true, help: 'When you finish typing, the name is updated everywhere in the card.' },
        { kind: 'text', key: 'sender', label: 'From', max: 40 },
        { kind: 'text', key: 'title', label: 'Title', max: 50 },
        { kind: 'textarea', key: 'subtitle', label: 'Line under the title', rows: 2 },
        { kind: 'select', key: 'palette', label: 'Colours', options: PALETTE_OPTIONS },
      ] },
      { title: 'Scratch cards', fields: [
        { kind: 'objectList', key: 'cards', label: 'Cards', itemLabel: 'Card', max: 8, help: 'Each card is covered in sparkle foil until scratched.', fields: [
          { key: 'label', label: 'Small label', kind: 'text', placeholder: 'e.g. Reason 1' },
          { key: 'message', label: 'Hidden message', kind: 'textarea' },
        ] },
        { kind: 'photos', key: 'photos', label: 'Photos behind the cards', max: 8, help: 'Optional. Photo 1 sits behind card 1, photo 2 behind card 2, and so on.' },
      ] },
      { title: 'When all are found', fields: [
        { kind: 'text', key: 'doneTitle', label: 'Title', max: 50 },
        { kind: 'textarea', key: 'doneMessage', label: 'Message', rows: 3 },
        { kind: 'text', key: 'signature', label: 'Signed', max: 40 },
      ] },
    ],
  },
  'front-door': {
    key: 'front-door',
    component: lazy(() => import('./front-door/FrontDoor')),
    demo: frontDoorDemo as unknown as Record<string, unknown>,
    opensWith: 'tapping the door to knock',
    sections: [
      { title: 'The door', fields: [
        { kind: 'text', key: 'recipient', label: 'Who is it for?', max: 40, renames: true, help: 'When you finish typing, the name is updated everywhere in the card.' },
        { kind: 'text', key: 'sender', label: 'From', max: 40 },
        { kind: 'text', key: 'signLine', label: 'Name plate above the door', max: 26 },
        { kind: 'select', key: 'doorColor', label: 'Door colour', options: DOOR_OPTIONS },
        { kind: 'text', key: 'sealHint', label: 'Hint at the bottom', max: 40 },
      ] },
      { title: 'Welcome letter', fields: [
        { kind: 'text', key: 'welcomeTitle', label: 'Title', max: 60 },
        { kind: 'textList', key: 'paragraphs', label: 'Paragraphs', itemLabel: 'Paragraph', max: 6, rows: 4, help: MARKUP_HELP },
        { kind: 'text', key: 'closing', label: 'Closing', max: 60 },
        { kind: 'text', key: 'signature', label: 'Signed', max: 40 },
      ] },
      { title: 'Photos and wishes', fields: [
        { kind: 'text', key: 'photosTitle', label: 'Photos title', max: 50 },
        { kind: 'photos', key: 'photos', label: 'Photos', max: 6, help: 'Hung on a string with pegs. Hidden when empty.' },
        { kind: 'text', key: 'wishesTitle', label: 'Wishes title', max: 50 },
        { kind: 'textList', key: 'wishes', label: 'Wishes', itemLabel: 'Wish', max: 8, rows: 1 },
      ] },
    ],
  },
  'treasure-chest': {
    key: 'treasure-chest',
    component: lazy(() => import('./treasure-chest/TreasureChest')),
    demo: treasureChestDemo as unknown as Record<string, unknown>,
    opensWith: 'following the map, digging and unlocking the chest',
    sections: [
      { title: 'The chest', fields: [
        { kind: 'text', key: 'recipient', label: 'Who is it for?', max: 40, renames: true, help: 'When you finish typing, the name is updated everywhere in the card.' },
        { kind: 'text', key: 'sender', label: 'From', max: 40 },
        { kind: 'text', key: 'title', label: 'Title', max: 50 },
        { kind: 'text', key: 'sealHint', label: 'Hint at the bottom', max: 50 },
      ] },
      { title: 'The scroll', fields: [
        { kind: 'text', key: 'scrollTitle', label: 'Greeting', max: 60 },
        { kind: 'textList', key: 'paragraphs', label: 'Paragraphs', itemLabel: 'Paragraph', max: 6, rows: 4, help: MARKUP_HELP },
        { kind: 'text', key: 'closing', label: 'Closing', max: 60 },
        { kind: 'text', key: 'signature', label: 'Signed', max: 40 },
      ] },
      { title: 'Treasures', fields: [
        { kind: 'text', key: 'treasuresTitle', label: 'Title', max: 50 },
        { kind: 'textList', key: 'treasures', label: 'Treasures', itemLabel: 'Treasure', max: 8, rows: 1 },
      ] },
    ],
  },
  'gift-box': {
    key: 'gift-box',
    component: lazy(() => import('./gift-box/GiftBox')),
    demo: giftBoxDemo as unknown as Record<string, unknown>,
    opensWith: 'tapping the bow to untie it',
    sections: [
      { title: 'The gift', fields: [
        { kind: 'text', key: 'recipient', label: 'Who is it for?', max: 40, renames: true, help: 'When you finish typing, the name is updated everywhere in the card.' },
        { kind: 'text', key: 'sender', label: 'From', max: 40 },
        { kind: 'text', key: 'title', label: 'Title', max: 50 },
        { kind: 'text', key: 'tagLine', label: 'Words on the tag', max: 30 },
        { kind: 'text', key: 'sealHint', label: 'Hint at the bottom', max: 50 },
      ] },
      { title: 'Letter', fields: [
        { kind: 'text', key: 'letterTitle', label: 'Greeting', max: 60 },
        { kind: 'textList', key: 'paragraphs', label: 'Paragraphs', itemLabel: 'Paragraph', max: 6, rows: 4, help: MARKUP_HELP },
        { kind: 'text', key: 'closing', label: 'Closing', max: 60 },
        { kind: 'text', key: 'signature', label: 'Signed', max: 40 },
      ] },
      { title: 'Gift coupons', fields: [
        { kind: 'text', key: 'couponsTitle', label: 'Title', max: 50 },
        { kind: 'objectList', key: 'coupons', label: 'Coupons', itemLabel: 'Coupon', max: 6, help: 'Promises they can cash in. Up to 6.', fields: [
          { key: 'title', label: 'Coupon', kind: 'text' },
          { key: 'detail', label: 'Details', kind: 'textarea' },
        ] },
      ] },
    ],
  },
  'music-box': {
    key: 'music-box',
    component: lazy(() => import('./music-box/MusicBox')),
    demo: musicBoxDemo as unknown as Record<string, unknown>,
    opensWith: 'tapping the lid, then pressing the keys',
    sections: [
      { title: 'The music box', fields: [
        { kind: 'text', key: 'recipient', label: 'Who is it for?', max: 40, renames: true, help: 'When you finish typing, the name is updated everywhere in the card.' },
        { kind: 'text', key: 'sender', label: 'From', max: 40 },
        { kind: 'text', key: 'title', label: 'Title', max: 50 },
        { kind: 'text', key: 'sealHint', label: 'Hint under the box', max: 40 },
      ] },
      { title: 'Words on the lid', fields: [
        { kind: 'textList', key: 'lines', label: 'Lines', itemLabel: 'Line', max: 12, rows: 2, help: 'Pressing a key on the box brings up the next line. Keep them short.' },
        { kind: 'text', key: 'finalTitle', label: 'Final title', max: 60 },
        { kind: 'text', key: 'closing', label: 'Closing', max: 60 },
        { kind: 'text', key: 'signature', label: 'Signed', max: 40 },
      ] },
    ],
  },
  'wedding-arch': {
    key: 'wedding-arch', component: lazy(() => import('./wedding-arch/WeddingArch')), demo: weddingArchDemo as unknown as Record<string, unknown>, opensWith: 'tapping the garden gate',
    sections: [
      { title: 'The arch', fields: [
        { kind: 'select', key: 'bloom', label: 'Flower colours', options: [{ value: 'blush', label: 'Blush pink' }, { value: 'ivory', label: 'Ivory and gold' }, { value: 'lilac', label: 'Lilac' }, { value: 'sunset', label: 'Peach sunset' }] },
        { kind: 'text', key: 'sealHint', label: 'Hint under the arch', max: 50 },
      ] },
      { title: 'The invitation', fields: weddingFields as unknown as Field[] },
    ],
  },
  'ring-box': {
    key: 'ring-box', component: lazy(() => import('./ring-box/RingBox')), demo: ringBoxDemo as unknown as Record<string, unknown>, opensWith: 'tapping the ring box',
    sections: [
      { title: 'The ring box', fields: [
        { kind: 'select', key: 'velvet', label: 'Velvet colour', options: [{ value: 'navy', label: 'Midnight blue' }, { value: 'burgundy', label: 'Burgundy' }, { value: 'emerald', label: 'Emerald' }, { value: 'blush', label: 'Blush' }] },
        { kind: 'text', key: 'sealHint', label: 'Hint under the box', max: 50 },
      ] },
      { title: 'The invitation', fields: weddingFields as unknown as Field[] },
    ],
  },
  'snow-globe': {
    key: 'snow-globe', defaultMusic: '/audio/christmas-default.mp3', component: lazy(() => import('./snow-globe/SnowGlobe')), demo: snowGlobeDemo as unknown as Record<string, unknown>, opensWith: 'tapping the globe',
    sections: [
      { title: 'The globe', fields: [
        { kind: 'text', key: 'recipient', label: 'Who is it for?', max: 40, renames: true, help: 'When you finish typing, the name is updated everywhere in the card.' },
        { kind: 'text', key: 'sender', label: 'From', max: 40 },
        { kind: 'text', key: 'title', label: 'Title', max: 50 },
        { kind: 'select', key: 'scene', label: 'Inside the globe', options: [{ value: 'cabin', label: 'Cosy cabin' }, { value: 'tree', label: 'Christmas tree' }, { value: 'snowman', label: 'Snowman' }] },
        { kind: 'text', key: 'sealHint', label: 'Hint under the globe', max: 50 },
      ] },
      { title: 'Your card', fields: [
        { kind: 'text', key: 'greeting', label: 'Greeting', max: 60 },
        { kind: 'textList', key: 'paragraphs', label: 'Paragraphs', itemLabel: 'Paragraph', max: 6, rows: 4, help: MARKUP_HELP },
        { kind: 'text', key: 'closing', label: 'Closing', max: 60 },
        { kind: 'text', key: 'signature', label: 'Signed', max: 40 },
      ] },
    ],
  },
  'shake-globe': {
    key: 'shake-globe', defaultMusic: '/audio/christmas-default.mp3', component: lazy(() => import('./shake-globe/ShakeGlobe')), demo: shakeGlobeDemo as unknown as Record<string, unknown>, opensWith: 'shaking the globe',
    sections: [
      { title: 'The globe', fields: [
        { kind: 'text', key: 'recipient', label: 'Who is it for?', max: 40, renames: true, help: 'When you finish typing, the name is updated everywhere in the card.' },
        { kind: 'text', key: 'sender', label: 'From', max: 40 },
        { kind: 'select', key: 'scene', label: 'Inside the globe', options: SHAKE_SCENES },
        { kind: 'text', key: 'title', label: 'Words in the snow', max: 40, help: 'Appears inside the globe when the snow settles.' },
        { kind: 'text', key: 'hint', label: 'Hint under the globe', max: 50 },
      ] },
      { title: 'Your letter', fields: [
        { kind: 'text', key: 'greeting', label: 'Greeting', max: 60 },
        { kind: 'textList', key: 'paragraphs', label: 'Paragraphs', itemLabel: 'Paragraph', max: 6, rows: 4, help: MARKUP_HELP },
        { kind: 'text', key: 'closing', label: 'Closing', max: 60 },
        { kind: 'text', key: 'signature', label: 'Signed', max: 40 },
      ] },
    ],
  },
  'christmas-cracker': {
    key: 'christmas-cracker', defaultMusic: '/audio/christmas-default.mp3', component: lazy(() => import('./christmas-cracker/ChristmasCracker')), demo: christmasCrackerDemo as unknown as Record<string, unknown>, opensWith: 'pulling the cracker',
    sections: [
      { title: 'The opening', fields: [
        { kind: 'text', key: 'recipient', label: 'Who is it for?', max: 40, renames: true, help: 'When you finish typing, the name is updated everywhere in the card.' },
        { kind: 'text', key: 'sender', label: 'From', max: 40 },
        { kind: 'text', key: 'kicker', label: 'Line above their name', max: 40 },
        { kind: 'text', key: 'hint', label: 'Hint under the cracker', max: 50 },
      ] },
      { title: 'The joke inside', fields: [
        { kind: 'text', key: 'jokeSetup', label: 'The question', max: 120 },
        { kind: 'text', key: 'jokePunch', label: 'The answer', max: 80 },
      ] },
      { title: 'Your message', fields: [
        { kind: 'text', key: 'greeting', label: 'Greeting', max: 60 },
        { kind: 'textList', key: 'paragraphs', label: 'Paragraphs', itemLabel: 'Paragraph', max: 6, rows: 4, help: MARKUP_HELP },
        { kind: 'text', key: 'closing', label: 'Closing', max: 60 },
        { kind: 'text', key: 'signature', label: 'Signed', max: 40 },
      ] },
    ],
  },
  'surprise-party': {
    key: 'surprise-party', component: lazy(() => import('./surprise-party/SurpriseParty')), demo: surprisePartyDemo as unknown as Record<string, unknown>, opensWith: 'flipping the light switch',
    sections: [
      { title: 'The opening', fields: [
        { kind: 'text', key: 'recipient', label: 'Who is it for?', max: 40, renames: true, help: 'When you finish typing, the name is updated everywhere in the card.' },
        { kind: 'text', key: 'sender', label: 'From', max: 40 },
        { kind: 'text', key: 'kicker', label: 'Line above their name', max: 60 },
        { kind: 'text', key: 'switchLabel', label: 'Button that turns the lights on', max: 30 },
        { kind: 'text', key: 'bannerText', label: 'Words on the banner', max: 16, help: 'Short works best. They are written along the flags.' },
      ] },
      { title: 'The wish', fields: [
        { kind: 'text', key: 'wishLine', label: 'Wish line', max: 30 },
        { kind: 'text', key: 'blowHint', label: 'Instruction under it', max: 60 },
        { kind: 'text', key: 'giftsHint', label: 'Line once the candles are out', max: 60 },
      ] },
      { title: 'The gifts', fields: [
        { kind: 'text', key: 'letterLabel', label: 'Gift 1 name (the letter)', max: 24 },
        { kind: 'text', key: 'photosLabel', label: 'Gift 2 name (the photos)', max: 24 },
        { kind: 'text', key: 'surpriseLabel', label: 'Gift 3 name (the surprise)', max: 24 },
      ] },
      { title: 'Your letter', fields: [
        { kind: 'text', key: 'greeting', label: 'Greeting', max: 60 },
        { kind: 'textList', key: 'paragraphs', label: 'Paragraphs', itemLabel: 'Paragraph', max: 6, rows: 4, help: MARKUP_HELP },
        { kind: 'text', key: 'closing', label: 'Closing', max: 60 },
        { kind: 'text', key: 'signature', label: 'Signed', max: 40 },
      ] },
      { title: 'Photos', fields: [
        { kind: 'text', key: 'photosTitle', label: 'Title', max: 50 },
        { kind: 'photos', key: 'photos', label: 'Your photos', max: 8, help: 'They drop onto the screen one by one. Without photos the second gift is hidden.' },
      ] },
      { title: 'The surprise', fields: [
        { kind: 'text', key: 'surpriseTitle', label: 'Big word', max: 24 },
        { kind: 'text', key: 'surpriseLine', label: 'Message under it', max: 140 },
      ] },
    ],
  },
  'tree-lights': {
    key: 'tree-lights', defaultMusic: '/audio/christmas-default.mp3', component: lazy(() => import('./tree-lights/TreeLights')), demo: treeLightsDemo as unknown as Record<string, unknown>, opensWith: 'tapping the Light the tree button',
    sections: [
      { title: 'The opening', fields: [
        { kind: 'text', key: 'recipient', label: 'Who is it for?', max: 40, renames: true, help: 'When you finish typing, the name is updated everywhere in the card.' },
        { kind: 'text', key: 'sender', label: 'From', max: 40 },
        { kind: 'text', key: 'kicker', label: 'Line above their name', max: 50 },
        { kind: 'text', key: 'startLabel', label: 'Button that lights the tree', max: 24 },
        { kind: 'text', key: 'giftsHint', label: 'Line shown once the tree is lit', max: 60 },
      ] },
      { title: 'The gifts', fields: [
        { kind: 'text', key: 'letterLabel', label: 'Gift 1 name (the letter)', max: 24 },
        { kind: 'text', key: 'photosLabel', label: 'Gift 2 name (the photos)', max: 24 },
        { kind: 'text', key: 'wishLabel', label: 'Gift 3 name (the wish)', max: 24 },
      ] },
      { title: 'Your letter', fields: [
        { kind: 'text', key: 'greeting', label: 'Greeting', max: 60 },
        { kind: 'textList', key: 'paragraphs', label: 'Paragraphs', itemLabel: 'Paragraph', max: 6, rows: 4, help: MARKUP_HELP },
        { kind: 'text', key: 'closing', label: 'Closing', max: 60 },
        { kind: 'text', key: 'signature', label: 'Signed', max: 40 },
      ] },
      { title: 'Photos', fields: [
        { kind: 'text', key: 'photosTitle', label: 'Title', max: 50 },
        { kind: 'photos', key: 'photos', label: 'Your photos', max: 8, help: 'They drop onto the screen one by one. Without photos the second gift is hidden.' },
      ] },
      { title: 'The wish', fields: [
        { kind: 'text', key: 'wishLine', label: 'Line before the wish', max: 60 },
        { kind: 'text', key: 'finalLine', label: 'Last line', max: 80 },
      ] },
    ],
  },
  'birthday-bouquet': {
    key: 'birthday-bouquet', component: lazy(() => import('./birthday-bouquet/BirthdayBouquet')), demo: birthdayBouquetDemo as unknown as Record<string, unknown>, opensWith: 'tapping the open button',
    sections: [
      { title: 'The bouquet', fields: [
        { kind: 'choice', key: 'bouquet', label: 'Pick the bouquet to send', options: BOUQUETS.map((b) => ({ value: b.id, label: b.label, image: b.image })) },
        { kind: 'text', key: 'recipient', label: 'Who is it for?', max: 40, renames: true, help: 'When you finish typing, the name is updated everywhere in the card.' },
        { kind: 'text', key: 'sender', label: 'From', max: 40 },
        { kind: 'text', key: 'kicker', label: 'Line above their name', max: 50 },
        { kind: 'text', key: 'headline', label: 'Headline', max: 30 },
        { kind: 'text', key: 'startLabel', label: 'Open button', max: 28 },
      ] },
      { title: 'Your letter', fields: [
        { kind: 'text', key: 'greeting', label: 'Greeting', max: 60 },
        { kind: 'textList', key: 'paragraphs', label: 'Paragraphs', itemLabel: 'Paragraph', max: 6, rows: 4, help: MARKUP_HELP },
        { kind: 'text', key: 'closing', label: 'Closing', max: 60 },
        { kind: 'text', key: 'signature', label: 'Signed', max: 40 },
      ] },
      { title: 'Photos', fields: [
        { kind: 'text', key: 'photosTitle', label: 'Title', max: 50 },
        { kind: 'photos', key: 'photos', label: 'Your photos', max: 8, help: 'They drop onto the screen one by one and they can flip through them. Hidden when empty.' },
      ] },
      { title: 'The wish', fields: [
        { kind: 'text', key: 'wishLine', label: 'Line before the wish', max: 60 },
        { kind: 'text', key: 'finalLine', label: 'Last line', max: 80 },
      ] },
    ],
  },
  'santa-delivery': {
    key: 'santa-delivery', defaultMusic: '/audio/christmas-default.mp3', component: lazy(() => import('./santa-delivery/SantaDelivery')), demo: santaDeliveryDemo as unknown as Record<string, unknown>, opensWith: 'tapping the wax seal',
    sections: [
      { title: 'The opening', fields: [
        { kind: 'text', key: 'recipient', label: 'Who is it for?', max: 40, renames: true, help: 'When you finish typing, the name is updated everywhere in the card.' },
        { kind: 'text', key: 'sender', label: 'From', max: 40 },
        { kind: 'text', key: 'kicker', label: 'Line above their name', max: 50 },
        { kind: 'text', key: 'startLabel', label: 'Play button', max: 24 },
      ] },
      { title: 'The delivery', fields: [
        { kind: 'textList', key: 'storyLines', label: 'Three short lines that appear while Santa arrives', itemLabel: 'Line', max: 3, rows: 1, help: 'Keep each one under about 45 characters.' },
        { kind: 'text', key: 'sealHint', label: 'Hint at the wax seal', max: 30 },
      ] },
      { title: 'Your letter', fields: [
        { kind: 'text', key: 'greeting', label: 'Greeting', max: 60 },
        { kind: 'textList', key: 'paragraphs', label: 'Paragraphs', itemLabel: 'Paragraph', max: 6, rows: 4, help: MARKUP_HELP },
        { kind: 'text', key: 'closing', label: 'Closing', max: 60 },
        { kind: 'text', key: 'signature', label: 'Signed', max: 40 },
      ] },
    ],
  },
  'christmas-film': {
    key: 'christmas-film', defaultMusic: '/audio/christmas-default.mp3', component: lazy(() => import('./christmas-film/ChristmasFilm')), demo: christmasFilmDemo as unknown as Record<string, unknown>, opensWith: 'tapping Play, then the gift at the end',
    sections: [
      { title: 'The opening', fields: [
        { kind: 'text', key: 'recipient', label: 'Who is it for?', max: 40, renames: true, help: 'When you finish typing, the name is updated everywhere in the card.' },
        { kind: 'text', key: 'sender', label: 'From', max: 40 },
        { kind: 'text', key: 'kicker', label: 'Line above their name', max: 40 },
        { kind: 'text', key: 'startLabel', label: 'Play button', max: 20 },
      ] },
      { title: 'The film', fields: [
        { kind: 'textList', key: 'storyLines', label: 'Three short lines that appear during the film', itemLabel: 'Line', max: 3, rows: 1, help: 'Keep each one under about 30 characters.' },
        { kind: 'text', key: 'openHint', label: 'Hint at the end', max: 40 },
      ] },
      { title: 'Your message', fields: [
        { kind: 'text', key: 'greeting', label: 'Greeting', max: 60 },
        { kind: 'textList', key: 'paragraphs', label: 'Paragraphs', itemLabel: 'Paragraph', max: 6, rows: 4, help: MARKUP_HELP },
        { kind: 'text', key: 'closing', label: 'Closing', max: 60 },
        { kind: 'text', key: 'signature', label: 'Signed', max: 40 },
      ] },
    ],
  },
  'christmas-tree': {
    key: 'christmas-tree', defaultMusic: '/audio/christmas-default.mp3', component: lazy(() => import('./christmas-tree/ChristmasTree')), demo: christmasTreeDemo as unknown as Record<string, unknown>, opensWith: 'tapping the present under the tree',
    sections: [
      { title: 'The tree', fields: [
        { kind: 'text', key: 'recipient', label: 'Who is it for?', max: 40, renames: true, help: 'When you finish typing, the name is updated everywhere in the card.' },
        { kind: 'text', key: 'sender', label: 'From', max: 40 },
        { kind: 'text', key: 'title', label: 'Title', max: 50 },
        { kind: 'text', key: 'sealHint', label: 'Hint before opening', max: 50 },
        { kind: 'text', key: 'tapHint', label: 'Hint after opening', max: 50 },
      ] },
      { title: 'Ornament notes', fields: [
        { kind: 'objectList', key: 'ornaments', label: 'Ornaments', itemLabel: 'Ornament', max: 6, help: 'Each ornament on the tree opens one note. Up to 6.', fields: [
          { key: 'title', label: 'Title', kind: 'text' }, { key: 'note', label: 'Note', kind: 'textarea' },
        ] },
      ] },
      { title: 'The last present', fields: [
        { kind: 'text', key: 'finalButton', label: 'Button text', max: 40 },
        { kind: 'text', key: 'finalTitle', label: 'Title', max: 60 },
        { kind: 'textarea', key: 'finalMessage', label: 'Message', rows: 3 },
        { kind: 'text', key: 'signature', label: 'Signed', max: 40 },
      ] },
    ],
  },
  'birthday-cake': {
    key: 'birthday-cake', component: lazy(() => import('./birthday-cake/BirthdayCake')), demo: birthdayCakeDemo as unknown as Record<string, unknown>, opensWith: 'tapping the glass dome',
    sections: [
      { title: 'The cake', fields: [
        { kind: 'text', key: 'recipient', label: 'Who is it for?', max: 40, renames: true, help: 'When you finish typing, the name is updated everywhere in the card.' },
        { kind: 'text', key: 'sender', label: 'From', max: 40 },
        { kind: 'text', key: 'headline', label: 'Headline after the candles', max: 60 },
        { kind: 'text', key: 'sealHint', label: 'Hint before opening', max: 50 },
        { kind: 'text', key: 'blowHint', label: 'Hint for the candles', max: 50 },
      ] },
      { title: 'Message', fields: [
        { kind: 'textList', key: 'paragraphs', label: 'Paragraphs', itemLabel: 'Paragraph', max: 6, rows: 4, help: MARKUP_HELP },
        { kind: 'text', key: 'closing', label: 'Closing', max: 60 },
        { kind: 'text', key: 'signature', label: 'Signed', max: 40 },
        { kind: 'text', key: 'wishTitle', label: 'Wishes title', max: 50 },
        { kind: 'textList', key: 'wishes', label: 'Wishes', itemLabel: 'Wish', max: 8, rows: 1 },
      ] },
    ],
  },
  'balloon-bunch': {
    key: 'balloon-bunch', component: lazy(() => import('./balloon-bunch/BalloonBunch')), demo: balloonBunchDemo as unknown as Record<string, unknown>, opensWith: 'tapping the gift to let the balloons go',
    sections: [
      { title: 'The balloons', fields: [
        { kind: 'text', key: 'recipient', label: 'Who is it for?', max: 40, renames: true, help: 'When you finish typing, the name is updated everywhere in the card.' },
        { kind: 'text', key: 'sender', label: 'From', max: 40 },
        { kind: 'text', key: 'title', label: 'Title', max: 50 },
        { kind: 'select', key: 'colours', label: 'Balloon colours', options: [{ value: 'rainbow', label: 'Rainbow' }, { value: 'pastel', label: 'Pastel' }, { value: 'pinkgold', label: 'Pink and gold' }, { value: 'bluesilver', label: 'Blue and silver' }] },
        { kind: 'text', key: 'sealHint', label: 'Hint before opening', max: 50 },
        { kind: 'text', key: 'popHint', label: 'Hint for popping', max: 50 },
      ] },
      { title: 'Balloon notes', fields: [
        { kind: 'objectList', key: 'balloons', label: 'Balloons', itemLabel: 'Balloon', max: 6, help: 'Each balloon hides one note. Up to 6.', fields: [
          { key: 'title', label: 'Title', kind: 'text' }, { key: 'note', label: 'Note', kind: 'textarea' },
        ] },
      ] },
      { title: 'The last surprise', fields: [
        { kind: 'text', key: 'finalTitle', label: 'Title', max: 60 },
        { kind: 'textarea', key: 'finalMessage', label: 'Message', rows: 3 },
        { kind: 'text', key: 'signature', label: 'Signed', max: 40 },
      ] },
    ],
  },
};

/* Card packs (src/cards/<key>/) are added automatically. */
for (const [key, def] of Object.entries(PACKS)) if (!TEMPLATES[key]) TEMPLATES[key] = def;

export function getTemplate(key: string) {
  return TEMPLATES[key];
}

/** Fill any missing keys from the demo so older cards keep working when templates gain fields. */
export function withDefaults(key: string, content: Record<string, unknown> | undefined) {
  const def = TEMPLATES[key];
  if (!def) return content || {};
  return { ...def.demo, ...(content || {}) };
}

/** Name changes: swap the old name for the new one in every text field (whole words only). */
export function renameEverywhere<T>(value: T, from: string, to: string): T {
  if (!from || from.length < 2 || from === to) return value;
  const pattern = new RegExp(`\\b${from.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'g');
  const walk = (v: unknown): unknown => {
    if (typeof v === 'string') return v.replace(pattern, to);
    if (Array.isArray(v)) return v.map(walk);
    if (v && typeof v === 'object') {
      return Object.fromEntries(Object.entries(v as Record<string, unknown>).map(([k, val]) => [k, k === 'url' ? val : walk(val)]));
    }
    return v;
  };
  return walk(value) as T;
}
