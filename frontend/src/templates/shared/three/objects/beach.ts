import * as THREE from 'three';
import type { Ctx, Rig } from '../stage';
import { M, anchor, canvasTex, ease, glowSprite, mesh, pickable, rng, shadowAll } from '../kit';
import { makeChest, type ChestRig } from './chest';

const std = (c: string, r = 0.8, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
function sandTex(base = '#d9c08a') { const k = document.createElement('canvas'); k.width = k.height = 512; const g = k.getContext('2d')!; const r = rng(7); g.fillStyle = base; g.fillRect(0, 0, 512, 512); for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '120,90,50' : '255,245,210'},${0.05 + r() * 0.12})`; g.fillRect(r() * 512, r() * 512, 1 + r() * 2, 1 + r() * 2); } return canvasTex(k, [3, 3]); }
export interface BottleRig extends Rig { uncork(): Promise<void> }
export interface MapRig extends Rig { mark(): Promise<void> }
export interface DigRig extends Rig { dig(): Promise<void>; open(): Promise<void> }

/** A shoreline at night with a message in a bottle washed up in the sand. */
export function makeBottle() {
  return (ctx: Ctx): BottleRig => {
    const root = new THREE.Group();
    const sand = mesh(new THREE.CircleGeometry(5, 64), new THREE.MeshStandardMaterial({ map: sandTex(), roughness: 1 }), [0, 0, 1]); sand.rotation.x = -Math.PI / 2; sand.castShadow = false; root.add(sand);
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(16, 7, 64, 20), new THREE.MeshPhysicalMaterial({ color: '#1d6a8c', roughness: 0.12, metalness: 0.1, clearcoat: 1, transparent: true, opacity: 0.92 })); sea.rotation.x = -Math.PI / 2; sea.position.set(0, 0.02, -5); sea.receiveShadow = true; root.add(sea);
    const foam = new THREE.Mesh(new THREE.PlaneGeometry(14, 0.5, 40, 1), new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: 0.5, depthWrite: false })); foam.rotation.x = -Math.PI / 2; foam.position.set(0, 0.03, -1.4); root.add(foam);
    // shells and stones
    const r = rng(4); for (let i = 0; i < 18; i++) { const s = mesh(new THREE.SphereGeometry(0.04 + r() * 0.05, 8, 6), std(i % 3 ? '#e9d6c0' : '#8a8478', 0.8), [-3 + r() * 6, 0.02, -0.8 + r() * 3.4]); s.scale.y = 0.5; root.add(s); }
    // bottle: glass body + neck + cork, scroll inside
    const bot = new THREE.Group(); bot.position.set(0.2, 0.32, 1.3); bot.rotation.set(0, -0.4, 1.28); root.add(bot);
    const glass = new THREE.MeshPhysicalMaterial({ color: '#9fd8c4', roughness: 0.04, transmission: 0.0, transparent: true, opacity: 0.38, clearcoat: 1, envMapIntensity: 2, depthWrite: false, side: THREE.DoubleSide });
    bot.add(mesh(new THREE.LatheGeometry([new THREE.Vector2(0.001, 0), new THREE.Vector2(0.24, 0), new THREE.Vector2(0.27, 0.1), new THREE.Vector2(0.27, 0.75), new THREE.Vector2(0.2, 0.95), new THREE.Vector2(0.09, 1.1), new THREE.Vector2(0.085, 1.5), new THREE.Vector2(0.1, 1.55)], 36), glass));
    const cork = mesh(new THREE.CylinderGeometry(0.095, 0.075, 0.2, 18), std('#b78a55', 0.95), [0, 1.55, 0]); bot.add(cork);
    const scroll = mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.7, 16), new THREE.MeshStandardMaterial({ color: '#f1e1b8', roughness: 0.9 }), [0, 0.5, 0]); scroll.rotation.z = 0.0; bot.add(scroll);
    const ribbon = mesh(new THREE.TorusGeometry(0.082, 0.012, 8, 18), std('#b22a3a', 0.5), [0, 0.5, 0]); ribbon.rotation.x = Math.PI / 2; bot.add(ribbon);
    anchor(bot, 'bottle'); pickable(bot, 'bottle');
    const glow = glowSprite('#ffe9a8', 1.0, 0.12); glow.position.set(0.2, 0.5, 1.3); root.add(glow);
    shadowAll(root); sea.castShadow = false; glass.depthWrite = false;
    const p = sea.geometry.attributes.position as THREE.BufferAttribute; const base = Float32Array.from(p.array);
    return {
      root, camera: { fov: 30, pos: [0, 3.6, 7.2], target: [0, 0.5, 0.4] }, shadow: 5,
      update(_d, t) { for (let i = 0; i < p.count; i++) { const x = base[i * 3], y = base[i * 3 + 1]; p.setZ(i, Math.sin(x * 0.9 + t * 1.1) * 0.05 + Math.cos(y * 1.3 + t * 0.8) * 0.04); } p.needsUpdate = true; sea.geometry.computeVertexNormals(); foam.position.z = -1.4 + Math.sin(t * 0.8) * 0.25; (foam.material as THREE.MeshBasicMaterial).opacity = 0.35 + Math.sin(t * 0.8) * 0.2; glow.scale.setScalar(1.2 + Math.sin(t * 2) * 0.1); },
      async uncork() {
        const y0 = cork.position.y; await ctx.tween(0.5, (k) => { cork.position.y = y0 + k * 0.9; cork.rotation.z = k * 2; }, ease.out); cork.visible = false;
        await ctx.tween(1.0, (k) => { scroll.position.y = 0.5 + k * 1.1; scroll.rotation.y = k * 3; }, ease.out);
      },
    };
  };
}

/** A big parchment treasure map. Tap the X. */
export function makeMap(o: { text?: string } = {}) {
  return (ctx: Ctx): MapRig => {
    const root = new THREE.Group(); const k = document.createElement('canvas'); k.width = 1024; k.height = 768; const g = k.getContext('2d')!; const r = rng(11);
    const pg = g.createRadialGradient(512, 384, 120, 512, 384, 620); pg.addColorStop(0, '#f3e2b6'); pg.addColorStop(1, '#cfa96a'); g.fillStyle = pg; g.fillRect(0, 0, 1024, 768);
    for (let i = 0; i < 3500; i++) { g.fillStyle = `rgba(110,70,20,${r() * 0.06})`; g.fillRect(r() * 1024, r() * 768, 2 + r() * 8, 2 + r() * 8); }
    g.fillStyle = 'rgba(80,140,170,0.35)'; g.fillRect(0, 0, 1024, 768);
    g.fillStyle = '#e7d29b'; g.strokeStyle = '#6b4a1c'; g.lineWidth = 5; g.beginPath(); g.moveTo(150, 430); g.bezierCurveTo(180, 220, 420, 120, 620, 190); g.bezierCurveTo(800, 240, 900, 330, 840, 520); g.bezierCurveTo(780, 660, 450, 700, 290, 640); g.bezierCurveTo(190, 600, 130, 520, 150, 430); g.fill(); g.stroke();
    g.fillStyle = '#6f9a58'; for (let i = 0; i < 6; i++) { const x = 300 + r() * 380, y = 280 + r() * 260; g.beginPath(); g.arc(x, y, 18 + r() * 14, 0, 6.28); g.fill(); }
    g.fillStyle = '#8a8478'; g.beginPath(); g.moveTo(560, 330); g.lineTo(620, 230); g.lineTo(680, 330); g.fill();
    g.setLineDash([16, 14]); g.strokeStyle = '#8c2a2a'; g.lineWidth = 6; g.beginPath(); g.moveTo(240, 610); g.bezierCurveTo(330, 520, 420, 600, 520, 520); g.bezierCurveTo(600, 460, 700, 520, 735, 470); g.stroke(); g.setLineDash([]);
    g.strokeStyle = '#7a4a1c'; g.lineWidth = 3; g.beginPath(); g.arc(880, 120, 52, 0, 6.28); g.stroke(); g.fillStyle = '#7a4a1c'; g.font = "bold 30px 'Great Vibes', serif"; g.textAlign = 'center'; g.fillText('N', 880, 70);
    g.beginPath(); g.moveTo(880, 130); g.lineTo(870, 90); g.lineTo(890, 90); g.fill();
    g.fillStyle = '#6b3a14'; g.font = "58px 'Great Vibes', cursive"; g.fillText(o.text || 'Follow the dotted path', 512, 90);
    const tex = canvasTex(k); const map = mesh(new THREE.PlaneGeometry(3.4, 2.55), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9, bumpMap: canvasTex(k, [1, 1], false), bumpScale: 0.6 }), [0, 1.5, 0]); map.rotation.x = -0.28; root.add(map);
    for (const s of [-1, 1]) { const rod = mesh(new THREE.CylinderGeometry(0.07, 0.07, 2.75, 14), std('#6a4120', 0.6), [s * 1.72, 1.5, 0.0]); rod.rotation.x = -0.28; root.add(rod); }
    const x = new THREE.Group(); x.position.set(0.77 + 0.0, 1.5 - 0.46 * 0.96, 0.6 * 0.0 + 0.13);
    const xm = std('#c4262e', 0.4); const a = mesh(new THREE.BoxGeometry(0.46, 0.09, 0.02), xm); a.rotation.z = 0.78; const b = mesh(new THREE.BoxGeometry(0.46, 0.09, 0.02), xm); b.rotation.z = -0.78; x.add(a, b); x.rotation.x = -0.28; x.position.set(0.77, 1.5 - 0.42, 0.14);
    anchor(x, 'x'); pickable(x, 'x'); root.add(x);
    const ring = glowSprite('#ff6a6a', 0.9, 0.7); ring.position.copy(x.position); ring.position.z += 0.05; root.add(ring);
    shadowAll(root); ring.castShadow = false;
    return {
      root, camera: { fov: 32, pos: [0, 2.2, 7.4], target: [0, 1.45, 0] }, shadow: 5,
      update(_d, t) { ring.scale.setScalar(0.8 + Math.sin(t * 3) * 0.15); },
      async mark() { await ctx.tween(0.5, (q) => { x.scale.setScalar(1 + Math.sin(q * 3.14) * 0.5); }, ease.out); },
    };
  };
}

/** The X on the sand. Tap to dig, a chest rises, tap its lock. */
export function makeDigSite() {
  return (ctx: Ctx): DigRig => {
    const root = new THREE.Group();
    const sand = mesh(new THREE.CircleGeometry(4.2, 64), new THREE.MeshStandardMaterial({ map: sandTex('#d6bb82'), roughness: 1 }), [0, 0, 0]); sand.rotation.x = -Math.PI / 2; sand.castShadow = false; root.add(sand);
    const chest: ChestRig = makeChest()(ctx); const holder = new THREE.Group(); holder.add(chest.root); holder.position.y = -1.9; holder.scale.setScalar(1.15); root.add(holder);
    const hole = mesh(new THREE.CircleGeometry(1.15, 40), std('#8f7243', 1), [0, 0.004, 0]); hole.rotation.x = -Math.PI / 2; hole.visible = false; hole.castShadow = false; root.add(hole);
    const xg = new THREE.Group(); const xm = std('#c4262e', 0.5); for (const s of [1, -1]) { const b = mesh(new THREE.BoxGeometry(1.5, 0.06, 0.22), xm, [0, 0.03, 0]); b.rotation.y = s * 0.78; xg.add(b); } anchor(xg, 'x'); pickable(xg, 'x'); root.add(xg);
    const mound = mesh(new THREE.SphereGeometry(0.9, 24, 12, 0, 6.28, 0, 1.57), new THREE.MeshStandardMaterial({ map: sandTex('#cdb178'), roughness: 1 }), [1.6, 0, 0.5]); mound.scale.set(1.3, 0.4, 1); mound.visible = false; root.add(mound);
    const shovel = new THREE.Group(); shovel.position.set(-1.6, 0, 0.9);
    shovel.add(mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.5, 10), std('#7a4a24', 0.7), [0, 0.85, 0]), mesh(new THREE.BoxGeometry(0.34, 0.42, 0.04), M.iron('#8a9099'), [0, 0.12, 0]), mesh(new THREE.TorusGeometry(0.07, 0.02, 8, 12), std('#7a4a24', 0.7), [0, 1.6, 0]));
    shovel.rotation.set(0.25, 0.4, -0.15); root.add(shovel);
    const bits = Array.from({ length: 36 }, (_, i) => { const m = mesh(new THREE.SphereGeometry(0.05 + (i % 3) * 0.02, 6, 5), std('#c9ad72', 1), [0, 0, 0]); m.visible = false; m.castShadow = false; root.add(m); return m; });
    const palm = (x: number, z: number) => { const g = new THREE.Group(); g.position.set(x, 0, z); const t = mesh(new THREE.CylinderGeometry(0.1, 0.16, 2.6, 10), std('#7a5a34', 0.9), [0, 1.3, 0]); t.rotation.z = x > 0 ? -0.12 : 0.12; g.add(t); for (let i = 0; i < 7; i++) { const l = mesh(new THREE.ConeGeometry(0.16, 1.5, 6), std('#3f8a4f', 0.7), [Math.cos(i) * 0.5, 2.6, Math.sin(i) * 0.5]); l.rotation.set(Math.sin(i) * 1.1, 0, -Math.cos(i) * 1.1); g.add(l); } return g; };
    root.add(palm(-3, -1.8), palm(3.1, -1.5));
    shadowAll(root); const lamp = new THREE.PointLight('#ffcf5a', 0, 4, 1.6); lamp.position.set(0, 1.2, 0.4); root.add(lamp);
    return {
      root, camera: { fov: 30, pos: [0, 3.9, 7.4], target: [0, 0.6, 0] }, shadow: 5,
      async dig() {
        xg.visible = true; hole.visible = true; mound.visible = true;
        await ctx.tween(0.35, (k) => { shovel.position.set(-1.6 + k * 1.1, 0 - k * 0.05, 0.9 - k * 0.3); shovel.rotation.set(0.25 + k * 0.9, 0.4, -0.15); }, ease.out);
        for (let n = 0; n < 3; n++) {
          await ctx.tween(0.45, (k) => { shovel.rotation.x = 1.15 - Math.sin(k * 3.14) * 0.5; bits.forEach((b, i) => { b.visible = true; const a = (i / bits.length) * 6.28 + n; const q = k; b.position.set(Math.cos(a) * (0.5 + q * 1.2), Math.sin(q * 3.14) * (0.5 + (i % 4) * 0.2), Math.sin(a) * (0.5 + q * 0.9)); }); }, ease.linear);
          holder.position.y = -1.9 + (n + 1) * 0.4;
        }
        bits.forEach((b) => (b.visible = false)); xg.visible = false;
        await ctx.tween(1.0, (k) => { holder.position.y = -0.7 + k * 0.7; holder.position.x = Math.sin(k * 40) * 0.02 * (1 - k); }, ease.out);
        lamp.intensity = 2; hole.scale.setScalar(1.25);
      },
      async open() { await chest.open(); lamp.intensity = 5; },
    };
  };
}
void M;
