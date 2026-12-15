import * as THREE from 'three';
import type { Ctx, Rig } from '../stage';
import { M, anchor, canvasTex, ease, glowSprite, mesh, pickable, rng, shadowAll, woodCanvas } from '../kit';
import { makeTree } from './tree';

export interface RoomRig extends Rig { light(): Promise<void> }
type V3 = [number, number, number];
const std = (c: string, r = 0.8, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
const box = (w: number, h: number, d: number, m: THREE.Material, p: V3) => mesh(new THREE.BoxGeometry(w, h, d), m, p);
const cyl = (r: number, h: number, m: THREE.Material, p: V3, s = 28) => mesh(new THREE.CylinderGeometry(r, r, h, s), m, p);

function plaster(c: string) { const k = document.createElement('canvas'); k.width = k.height = 256; const g = k.getContext('2d')!; const r = rng(9); g.fillStyle = c; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 2500; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '0,0,0' : '255,255,255'},${0.015 + r() * 0.03})`; g.fillRect(r() * 256, r() * 256, 2 + r() * 4, 2 + r() * 4); } return canvasTex(k, [3, 2]); }

/** A cut-away room: floor, three walls, a window, a warm bulb and a shade that lifts when the light comes on. */
function shell(ctx: Ctx, o: { wall: string; floor: string; dim?: number; window?: boolean; trim?: string }) {
  const root = new THREE.Group(); const W = 6.4, H = 3.3, D = 5.4;
  const wallM = new THREE.MeshStandardMaterial({ map: plaster(o.wall), roughness: 0.9 });
  const floorM = M.wood(woodCanvas({ base: o.floor, planks: 9, grain: 1, seed: 17, vertical: false }), [2, 2], 0.5, 0.5);
  const fl = mesh(new THREE.PlaneGeometry(W, D), floorM, [0, 0, D / 2 - 2.4]); fl.rotation.x = -Math.PI / 2; root.add(fl);
  root.add(box(W, H, 0.16, wallM, [0, H / 2, -2.4]), box(0.16, H, D, wallM, [-W / 2, H / 2, D / 2 - 2.4]), box(0.16, H, D, wallM, [W / 2, H / 2, D / 2 - 2.4]));
  const trim = std(o.trim || '#f6f0e4', 0.5);
  root.add(box(W, 0.18, 0.2, trim, [0, 0.09, -2.3]), box(0.2, 0.18, D, trim, [-W / 2 + 0.08, 0.09, D / 2 - 2.4]), box(0.2, 0.18, D, trim, [W / 2 - 0.08, 0.09, D / 2 - 2.4]));
  root.add(box(W, 0.1, 0.2, trim, [0, H - 0.05, -2.3]));
  if (o.window !== false) {
    const wx = -1.9, wy = 1.9; const night = new THREE.MeshStandardMaterial({ color: '#1b2a55', emissive: '#27418a', emissiveIntensity: 0.9, roughness: 0.3 });
    root.add(box(1.5, 1.4, 0.1, night, [wx, wy, -2.3]));
    root.add(box(1.7, 0.1, 0.2, trim, [wx, wy + 0.75, -2.25]), box(1.7, 0.1, 0.2, trim, [wx, wy - 0.75, -2.25]), box(0.1, 1.5, 0.2, trim, [wx - 0.8, wy, -2.25]), box(0.1, 1.5, 0.2, trim, [wx + 0.8, wy, -2.25]), box(0.06, 1.4, 0.2, trim, [wx, wy, -2.25]), box(1.5, 0.06, 0.2, trim, [wx, wy, -2.25]));
    const r = rng(5); for (let i = 0; i < 14; i++) { const s = mesh(new THREE.SphereGeometry(0.014, 6, 6), new THREE.MeshBasicMaterial({ color: '#fff' }), [wx - 0.65 + r() * 1.3, wy - 0.6 + r() * 1.2, -2.24]); s.castShadow = false; root.add(s); }
  }
  const bulb = new THREE.PointLight('#ffc98a', 0, 9, 1.4); bulb.position.set(0, 2.9, 0.6); root.add(bulb);
  const shade = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshBasicMaterial({ color: '#06060f', transparent: true, opacity: o.dim ?? 0.62, depthTest: false, depthWrite: false }));
  shade.position.set(0, 1.5, 6.2); shade.renderOrder = 999; shade.castShadow = false; root.add(shade);
  const set = (k: number) => { (shade.material as THREE.MeshBasicMaterial).opacity = (o.dim ?? 0.62) * (1 - k); bulb.intensity = 8 * k; };
  const fade = (to = 1, dur = 1.1) => { const from = (1 - (shade.material as THREE.MeshBasicMaterial).opacity / (o.dim ?? 0.62)); return ctx.tween(dur, (k) => set(from + (to - from) * k), ease.out); };
  return { root, set, fade, W, H, D, trim };
}
const cam = (): Rig['camera'] => ({ fov: 34, pos: [0, 2.5, 8.3], target: [0, 1.5, 0] });
const frame = (c: string, w: number, h: number, p: V3) => { const g = new THREE.Group(); g.add(box(w + 0.1, h + 0.1, 0.05, std('#7a5230', 0.6), [0, 0, 0]), box(w, h, 0.06, std(c, 0.9), [0, 0, 0.01])); g.position.set(...p); return g; };

/** Entrance hall: a dark hallway with a lamp to switch on. */
export function makeHall() {
  return (ctx: Ctx): RoomRig => {
    const { root, set, fade } = shell(ctx, { wall: '#8aa89a', floor: '#8a5a34' });
    const wood = M.wood(woodCanvas({ base: '#5a3519', planks: 1, seed: 8 }), [1, 1], 0.5, 0.4);
    // runner rug
    const rug = mesh(new THREE.PlaneGeometry(1.7, 4.6), std('#a3412f', 1), [0.5, 0.01, 0.6]); rug.rotation.x = -Math.PI / 2; root.add(rug);
    const rug2 = mesh(new THREE.PlaneGeometry(1.4, 4.3), std('#e8d6b0', 1), [0.5, 0.012, 0.6]); rug2.rotation.x = -Math.PI / 2; root.add(rug2);
    // console table + lamp
    root.add(box(2.0, 0.1, 0.62, wood, [-1.6, 1.05, -2.0]));
    for (const x of [-2.5, -0.7]) for (const z of [-2.25, -1.75]) root.add(box(0.08, 1.0, 0.08, wood, [x, 0.5, z]));
    root.add(box(1.9, 0.06, 0.55, wood, [-1.6, 0.35, -2.0]));
    const lamp = new THREE.Group(); lamp.position.set(-2.1, 1.1, -2.0);
    lamp.add(mesh(new THREE.LatheGeometry([new THREE.Vector2(0.001, 0), new THREE.Vector2(0.17, 0), new THREE.Vector2(0.2, 0.15), new THREE.Vector2(0.1, 0.45), new THREE.Vector2(0.04, 0.6)], 24), M.brass('#c79a46')));
    const sh = mesh(new THREE.CylinderGeometry(0.24, 0.36, 0.42, 28, 1, true), new THREE.MeshStandardMaterial({ color: '#f4e2bf', emissive: '#ffb45a', emissiveIntensity: 0, side: THREE.DoubleSide, roughness: 0.8 }), [0, 0.8, 0]); lamp.add(sh);
    const lg = glowSprite('#ffc27a', 1.7, 0); lg.position.set(0, 0.8, 0.1); lamp.add(lg); const lp = new THREE.PointLight('#ffb762', 0, 5, 1.5); lp.position.set(0, 0.8, 0.3); lamp.add(lp);
    anchor(lamp, 'lamp'); pickable(lamp, 'lamp'); root.add(lamp);
    root.add(frame('#e9b8a2', 0.7, 0.5, [-1.9, 2.0, -2.3]), frame('#a9c6df', 0.5, 0.7, [-1.1, 2.1, -2.3]));
    root.add(mesh(new THREE.SphereGeometry(0.17, 20, 16), std('#d9534f', 0.5), [-1.0, 1.28, -1.95]));
    // coat rail with coats
    root.add(box(1.8, 0.08, 0.1, wood, [1.9, 2.3, -2.28]));
    [['#c0452f', -0.6], ['#2f5f8a', 0], ['#e4b94e', 0.6]].forEach(([c, dx]) => { const co = mesh(new THREE.CapsuleGeometry(0.2, 0.75, 8, 16), std(c as string, 0.85), [1.9 + (dx as number), 1.7, -2.15]); co.scale.set(1, 1, 0.5); root.add(co); root.add(mesh(new THREE.SphereGeometry(0.03, 8, 8), M.brass(), [1.9 + (dx as number), 2.34, -2.2])); });
    // shoes
    for (const [x, z, a] of [[1.1, -1.7, 0.3], [1.35, -1.55, 0.1]] as [number, number, number][]) { const s = mesh(new THREE.CapsuleGeometry(0.09, 0.28, 6, 12), std('#2d2420', 0.5), [x, 0.1, z]); s.rotation.set(0, a, Math.PI / 2); root.add(s); }
    // umbrella stand
    root.add(mesh(new THREE.CylinderGeometry(0.22, 0.18, 0.55, 20), std('#496d8c', 0.4), [2.7, 0.28, -1.9]), mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.9, 8), std('#222'), [2.7, 0.85, -1.9]));
    shadowAll(root); lg.castShadow = false; set(0);
    let k = 0;
    return {
      root, camera: cam(), shadow: 5.5, floorY: 0,
      update(_d, t) { (sh.material as THREE.MeshStandardMaterial).emissiveIntensity = k * (2.2 + Math.sin(t * 7) * 0.05); (lg.material as THREE.SpriteMaterial).opacity = k * 0.8; lp.intensity = k * 5; },
      async light() { await Promise.all([ctx.tween(1.1, (q) => { k = q; }, ease.out), fade(1, 1.4)]); },
    };
  };
}

function fireplace(root: THREE.Group, x: number) {
  const brick = (() => { const k = document.createElement('canvas'); k.width = k.height = 256; const g = k.getContext('2d')!; g.fillStyle = '#6d2f22'; g.fillRect(0, 0, 256, 256); const r = rng(2); for (let y = 0; y < 8; y++) for (let b = 0; b < 4; b++) { g.fillStyle = `hsl(${8 + r() * 10},${45 + r() * 15}%,${28 + r() * 12}%)`; g.fillRect(b * 64 + (y % 2) * 32 + 2, y * 32 + 2, 60, 28); } return canvasTex(k, [1, 1]); })();
  const bm = new THREE.MeshStandardMaterial({ map: brick, roughness: 0.9 });
  const g = new THREE.Group(); g.position.set(x, 0, -2.1);
  g.add(box(2.2, 2.2, 0.5, bm, [0, 1.1, 0]), box(2.6, 0.14, 0.7, M.wood(woodCanvas({ base: '#4e2c14', planks: 1, seed: 3 }), [1, 1], 0.5, 0.4), [0, 2.25, 0.05]));
  g.add(box(1.2, 1.0, 0.1, std('#0d0a09', 1), [0, 0.65, 0.27]));
  for (const a of [-0.2, 0.15]) { const l = mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.8, 12), std('#4b2a14', 0.9), [0, 0.2, 0.34]); l.rotation.z = Math.PI / 2; l.position.x = a * 0.4; l.position.y = 0.16 + (a > 0 ? 0.13 : 0); g.add(l); }
  const flames = [0, 1, 2].map((i) => { const f = glowSprite(['#ff7a1a', '#ffb23a', '#ffd86a'][i], 0.7 - i * 0.18, 0); f.position.set((i - 1) * 0.18, 0.5 + i * 0.08, 0.34); g.add(f); return f; });
  const fl = new THREE.PointLight('#ff8a2a', 0, 6, 1.6); fl.position.set(0, 0.8, 0.9); g.add(fl);
  anchor(g, 'fire'); pickable(g, 'fire'); root.add(g); return { g, flames, fl };
}

/** Living room: a cold room with a fireplace to light. */
export function makeLiving() {
  return (ctx: Ctx): RoomRig => {
    const { root, set, fade } = shell(ctx, { wall: '#d9b88f', floor: '#8c5c34', dim: 0.66 });
    const fab = M.velvet('#8f4a58');
    const rug = mesh(new THREE.CircleGeometry(1.9, 48), std('#3f5f7a', 1), [-0.9, 0.012, 0.5]); rug.rotation.x = -Math.PI / 2; rug.scale.y = 0.7; root.add(rug);
    const ring = mesh(new THREE.RingGeometry(1.45, 1.6, 48), std('#e6d2a6', 1), [-0.9, 0.014, 0.5]); ring.rotation.x = -Math.PI / 2; ring.scale.y = 0.7; root.add(ring);
    const sofa = new THREE.Group(); sofa.position.set(-1.1, 0, -1.55);
    sofa.add(mesh(new THREE.BoxGeometry(2.5, 0.4, 0.95), fab, [0, 0.3, 0]), mesh(new THREE.BoxGeometry(2.5, 0.8, 0.28), fab, [0, 0.72, -0.34]), mesh(new THREE.BoxGeometry(0.3, 0.65, 0.95), fab, [-1.2, 0.5, 0]), mesh(new THREE.BoxGeometry(0.3, 0.65, 0.95), fab, [1.2, 0.5, 0]));
    for (const x of [-0.6, 0.6]) sofa.add(mesh(new THREE.BoxGeometry(0.95, 0.18, 0.85), M.velvet('#a35a68'), [x, 0.58, 0.02]));
    for (const [x, c] of [[-0.85, '#e9c46a'], [0.85, '#5b8fb0']] as [number, string][]) { const p = mesh(new THREE.BoxGeometry(0.4, 0.4, 0.14), M.velvet(c), [x, 0.82, 0.05]); p.rotation.set(-0.2, 0, x * 0.2); sofa.add(p); }
    root.add(sofa);
    const wood = M.wood(woodCanvas({ base: '#6a3e1c', planks: 1, seed: 4 }), [1, 1], 0.5, 0.4);
    root.add(cyl(0.65, 0.07, wood, [-0.9, 0.5, 0.45], 36), cyl(0.07, 0.5, wood, [-0.9, 0.25, 0.45], 12));
    root.add(mesh(new THREE.CylinderGeometry(0.14, 0.1, 0.17, 20), std('#f4eee2', 0.3), [-1.1, 0.6, 0.4]), mesh(new THREE.CylinderGeometry(0.14, 0.1, 0.17, 20), std('#f4eee2', 0.3), [-0.7, 0.6, 0.55]));
    // bookshelf
    const bs = new THREE.Group(); bs.position.set(2.9, 0, -0.4); bs.rotation.y = -Math.PI / 2; bs.add(box(1.8, 2.3, 0.4, wood, [0, 1.15, 0]));
    const r = rng(21); for (let s = 0; s < 4; s++) { let x = -0.8; while (x < 0.8) { const w = 0.07 + r() * 0.08; bs.add(box(w, 0.3 + r() * 0.12, 0.28, std(`hsl(${r() * 360},45%,${35 + r() * 20}%)`, 0.8), [x + w / 2, 0.3 + s * 0.52 + 0.17, 0.08])); x += w + 0.01; } if (s < 3) bs.add(box(1.7, 0.04, 0.36, wood, [0, 0.58 + s * 0.52, 0.02])); }
    root.add(bs);
    // plant
    root.add(mesh(new THREE.CylinderGeometry(0.2, 0.15, 0.35, 18), std('#b9714b', 0.8), [-2.8, 0.18, -1.7]));
    for (let i = 0; i < 9; i++) { const l = mesh(new THREE.SphereGeometry(0.16, 10, 8), std('#3f8a4f', 0.7), [-2.8 + Math.cos(i * 2) * 0.16, 0.6 + (i % 4) * 0.2, -1.7 + Math.sin(i * 2) * 0.16]); l.scale.set(0.5, 1.6, 0.5); root.add(l); }
    const { flames, fl } = fireplace(root, 1.75);
    const gar = new THREE.Group(); for (let i = 0; i < 12; i++) gar.add(mesh(new THREE.SphereGeometry(0.1, 10, 8), std(i % 3 === 0 ? '#c8262e' : '#2f7d4e', 0.6), [1.75 - 1.1 + i * 0.2, 2.4 + Math.sin(i / 11 * 3.14) * -0.07, -1.8])); root.add(gar);
    shadowAll(root); flames.forEach((f) => (f.castShadow = false)); set(0);
    let k = 0;
    return {
      root, camera: cam(), shadow: 5.5,
      update(_d, t) { flames.forEach((f, i) => { (f.material as THREE.SpriteMaterial).opacity = k * (0.85 + Math.sin(t * (11 + i * 3) + i) * 0.15); f.scale.setScalar((0.7 - i * 0.18) * (0.9 + Math.sin(t * 9 + i) * 0.1)); }); fl.intensity = k * (7 + Math.sin(t * 13) * 0.6); },
      async light() { await Promise.all([ctx.tween(1.2, (q) => { k = q; }, ease.out), fade(0.85, 1.6)]); },
    };
  };
}

/** Kitchen: tap the kettle for tea. */
export function makeKitchen() {
  return (ctx: Ctx): RoomRig => {
    const { root, set, fade } = shell(ctx, { wall: '#f1e3c4', floor: '#b9906a', dim: 0.5 });
    const cab = std('#5f8f80', 0.5); const top = std('#e9e3d6', 0.35);
    root.add(box(3.4, 0.95, 0.7, cab, [1.4, 0.48, -2.0]), box(3.5, 0.08, 0.76, top, [1.4, 0.99, -2.0]));
    for (let i = 0; i < 4; i++) root.add(box(0.02, 0.5, 0.02, M.brass(), [0.2 + i * 0.85, 0.7, -1.64]));
    root.add(box(3.0, 0.8, 0.4, cab, [1.4, 2.5, -2.15]));
    // table and chairs
    const wood = M.wood(woodCanvas({ base: '#a9743d', planks: 4, seed: 12 }), [1, 1], 0.5, 0.5);
    root.add(cyl(1.0, 0.09, wood, [-0.9, 0.82, 0.4], 48)); root.add(cyl(0.12, 0.8, wood, [-0.9, 0.4, 0.4], 12));
    for (const [x, z] of [[-2.2, 0.4], [0.4, 0.4], [-0.9, 1.7]] as [number, number][]) { root.add(box(0.5, 0.06, 0.5, wood, [x, 0.5, z]), box(0.5, 0.55, 0.05, wood, [x, 0.8, z + (z > 1 ? 0.22 : 0)])); for (const dx of [-0.2, 0.2]) for (const dz of [-0.2, 0.2]) root.add(box(0.05, 0.5, 0.05, wood, [x + dx, 0.25, z + dz])); }
    root.add(mesh(new THREE.CircleGeometry(0.55, 40), std('#f5efe6', 0.9), [-0.9, 0.875, 0.4]).rotateX(-Math.PI / 2));
    for (const [x, z, c] of [[-1.5, 0.2, '#e8b84e'], [-0.3, 0.7, '#d9718c']] as [number, number, string][]) { root.add(mesh(new THREE.CylinderGeometry(0.12, 0.09, 0.14, 20), std(c, 0.3), [x, 0.95, z])); }
    // kettle
    const ket = new THREE.Group(); ket.position.set(-0.9, 0.87, 0.35);
    ket.add(mesh(new THREE.LatheGeometry([new THREE.Vector2(0.001, 0), new THREE.Vector2(0.24, 0), new THREE.Vector2(0.28, 0.12), new THREE.Vector2(0.22, 0.34), new THREE.Vector2(0.1, 0.42), new THREE.Vector2(0.001, 0.44)], 28), std('#c0392b', 0.25, 0.3)), mesh(new THREE.SphereGeometry(0.05, 10, 8), std('#222'), [0, 0.47, 0]));
    const spout = mesh(new THREE.CylinderGeometry(0.03, 0.06, 0.28, 12), std('#c0392b', 0.25, 0.3), [0.3, 0.25, 0]); spout.rotation.z = -0.9; ket.add(spout);
    const hd = mesh(new THREE.TorusGeometry(0.2, 0.025, 8, 24, Math.PI), std('#222', 0.6), [0, 0.3, 0]); ket.add(hd);
    anchor(ket, 'kettle'); pickable(ket, 'kettle'); root.add(ket);
    const steam = Array.from({ length: 7 }, () => { const s = glowSprite('#ffffff', 0.4, 0); s.material.blending = THREE.NormalBlending; s.position.set(0.45, 0.45, 0); ket.add(s); return s; });
    root.add(frame('#f0b45a', 0.8, 0.55, [-1.9, 2.0, -2.3]));
    shadowAll(root); steam.forEach((s) => (s.castShadow = false)); set(0);
    let k = 0;
    return {
      root, camera: cam(), shadow: 5.5,
      update(_d, t) { steam.forEach((s, i) => { const p = ((t * 0.45 + i / steam.length) % 1); s.position.set(0.45 + Math.sin(p * 6 + i) * 0.08, 0.45 + p * 1.1, 0); s.scale.setScalar(0.25 + p * 0.5); (s.material as THREE.SpriteMaterial).opacity = k * (1 - p) * 0.45; }); },
      async light() { await Promise.all([ctx.tween(1.2, (q) => { k = q; }, ease.out), fade(1, 1.4)]); },
    };
  };
}

/** Cosy cabin interior for the snow globe story: a tree and a present beside a roaring fire. */
export function makeCozy() {
  return (ctx: Ctx): RoomRig => {
    const { root, set, fade } = shell(ctx, { wall: '#9a6a43', floor: '#6a3f22', dim: 0.5 });
    const { flames, fl } = fireplace(root, 0.4);
    const tree = makeTree({ count: 0, lit: true })(ctx); tree.root.scale.setScalar(0.5); tree.root.position.set(-2.0, 0, -0.9); root.add(tree.root);
    const rug = mesh(new THREE.CircleGeometry(1.8, 48), std('#7c1f2a', 1), [0.4, 0.012, 0.7]); rug.rotation.x = -Math.PI / 2; rug.scale.y = 0.65; root.add(rug);
    shadowAll(root); set(0); let k = 0;
    return {
      root, camera: cam(), shadow: 5.5,
      update(d, t) { tree.update?.(d, t); flames.forEach((f, i) => { (f.material as THREE.SpriteMaterial).opacity = k * (0.85 + Math.sin(t * (11 + i * 3) + i) * 0.15); f.scale.setScalar((0.7 - i * 0.18) * (0.9 + Math.sin(t * 9 + i) * 0.1)); }); fl.intensity = k * (7 + Math.sin(t * 13) * 0.6); },
      async light() { await Promise.all([ctx.tween(1.2, (q) => { k = q; }, ease.out), fade(1, 1.6)]); },
    };
  };
}

/** Party room: balloons, a banner, a table and a light switch. */
export function makeParty(o: { colours?: string[] } = {}) {
  return (ctx: Ctx): RoomRig => {
    const cols = o.colours || ['#ff5a7a', '#ffc93c', '#3db8f5', '#6bd66b', '#b070f0'];
    const { root, set, fade } = shell(ctx, { wall: '#f2d3df', floor: '#c49a6c', dim: 0.72, window: false });
    // banner
    const pts: THREE.Vector3[] = []; for (let i = 0; i <= 20; i++) pts.push(new THREE.Vector3(-2.8 + i * 0.28, 2.75 - Math.sin((i / 20) * Math.PI) * 0.45, -2.2));
    root.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, 0.01, 6), std('#6b5a4a')));
    for (let i = 0; i < 17; i++) { const p = pts[i + 2]; const tr = new THREE.Shape(); tr.moveTo(-0.15, 0); tr.lineTo(0.15, 0); tr.lineTo(0, -0.32); tr.closePath(); const m = mesh(new THREE.ShapeGeometry(tr), new THREE.MeshStandardMaterial({ color: cols[i % cols.length], roughness: 0.7, side: THREE.DoubleSide }), [p.x, p.y, -2.18]); m.castShadow = false; root.add(m); }
    // table
    const cloth = std('#fff7ea', 0.9); root.add(box(3.0, 0.1, 1.2, cloth, [0, 0.95, -1.2]), box(3.0, 0.9, 0.04, cloth, [0, 0.48, -0.6]), box(0.04, 0.9, 1.2, cloth, [-1.5, 0.48, -1.2]), box(0.04, 0.9, 1.2, cloth, [1.5, 0.48, -1.2]));
    for (let i = 0; i < 6; i++) root.add(mesh(new THREE.CylinderGeometry(0.1, 0.07, 0.12, 20), std(cols[i % cols.length], 0.3), [-1.1 + i * 0.44, 1.06, -1.2 + (i % 2) * 0.2]));
    // balloon clusters
    const egg = new THREE.LatheGeometry(Array.from({ length: 17 }, (_, i) => { const a = (i / 16) * Math.PI; return new THREE.Vector2(Math.sin(a) * 0.3, -Math.cos(a) * 0.38 + 0.38); }), 28);
    const bal: THREE.Group[] = []; const spots: [number, number, number, number][] = [[-2.5, 1.9, -0.2, 0], [-2.2, 2.35, 0.1, 1], [-2.75, 2.3, 0.3, 2], [2.5, 1.9, -0.2, 3], [2.2, 2.4, 0.1, 4], [2.75, 2.25, 0.3, 0]];
    spots.forEach(([x, y, z, c], i) => { const g = new THREE.Group(); g.add(mesh(egg, M.latex(cols[c % cols.length]), [0, -0.38, 0])); g.position.set(x, y, z); const str = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, -0.38, 0), new THREE.Vector3(x > 0 ? -0.2 : 0.2, -y + 0.4, 0)]), new THREE.LineBasicMaterial({ color: '#8a7a9a' })); g.add(str); root.add(g); bal.push(g); void i; });
    // switch plate
    const plate = new THREE.Group(); plate.position.set(2.99, 1.4, 0.4); plate.rotation.y = -Math.PI / 2; plate.add(box(0.3, 0.46, 0.04, std('#f4f0e8', 0.4), [0, 0, 0]), box(0.08, 0.2, 0.06, std('#d9d2c4', 0.4), [0, 0, 0.03]));
    anchor(plate, 'switch'); pickable(plate, 'switch'); root.add(plate);
    // string lights
    const bulbs = Array.from({ length: 12 }, (_, i) => { const b = mesh(new THREE.SphereGeometry(0.05, 10, 8), new THREE.MeshStandardMaterial({ color: '#555', emissive: cols[i % cols.length], emissiveIntensity: 0 }), [-2.9 + i * 0.5, 2.95 - Math.abs(Math.sin(i * 0.9)) * 0.12, -2.2]); b.castShadow = false; root.add(b); return b; });
    shadowAll(root); set(0); let k = 0;
    return {
      root, camera: cam(), shadow: 5.5,
      update(_d, t) { bal.forEach((b, i) => { b.rotation.z = Math.sin(t * 0.9 + i) * 0.05; b.position.y = spots[i][1] + Math.sin(t * 1.1 + i) * 0.03; }); bulbs.forEach((b, i) => { (b.material as THREE.MeshStandardMaterial).emissiveIntensity = k * (1.6 + Math.sin(t * 4 + i) * 0.5); }); },
      async light() { await Promise.all([ctx.tween(1.0, (q) => { k = q; }, ease.out), fade(1, 1.0)]); },
    };
  };
}
void std;
