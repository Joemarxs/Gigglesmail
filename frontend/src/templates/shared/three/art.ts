import type { RigFactory } from './stage';
import { makeBarrel } from './objects/barrel';
import { makeChest } from './objects/chest';
import { makeGift } from './objects/gift';
import { makeDoor } from './objects/door';
import { makeMusicBox } from './objects/musicbox';
import { makeRingBox } from './objects/ringbox';
import { makeGlobe } from './objects/globe';
import { makeCake } from './objects/cake';
import { makeTree } from './objects/tree';
import { makeBalloons } from './objects/balloons';
import { makeArch } from './objects/arch';
import { makeBottle, makeMap, makeDigSite } from './objects/beach';
import { makeCabinNight } from './objects/cabin';
import { makeHall, makeLiving, makeKitchen, makeCozy, makeParty } from './objects/rooms';

/** Closed-state artwork per design, used for thumbnails and previews. */
export const ART: Record<string, RigFactory> = {
  'party-barrel': makeBarrel(),
  'treasure-chest': makeChest(),
  'gift-box': makeGift({ tag: 'To Mum, with love' }),
  'front-door': makeDoor(),
  'music-box': makeMusicBox(),
  'ring-box': makeRingBox(),
  'snow-globe': makeGlobe(),
  'birthday-cake': makeCake({ lit: false, dome: true }),
  'christmas-tree': makeTree({ lit: true }),
  'balloon-bunch': makeBalloons({ free: true }),
  'wedding-arch': makeArch(),
  // story scenes (not designs; used for previews while building)
  'scene-hall': makeHall(), 'scene-living': makeLiving(), 'scene-kitchen': makeKitchen(), 'scene-cozy': makeCozy(), 'scene-party': makeParty(),
  'scene-bottle': makeBottle(), 'scene-map': makeMap(), 'scene-dig': makeDigSite(), 'scene-cabin': makeCabinNight(),
};
