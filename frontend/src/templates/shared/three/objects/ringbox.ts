import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { Ctx, Rig } from '../stage';
import { M, anchor, ease, glowSprite, mesh, pickable, shadowAll } from '../kit';

export const VELVET3: Record<string, string> = { navy: '#233a6e', burgundy: '#7e1f36', emerald: '#1f5e49', blush: '#e39aae' };
export interface RingRig extends Rig { open(): Promise<void> }
export function makeRingBox(o: { velvet?: string; open?: boolean } = {}) {
  return (ctx: Ctx): RingRig => {
    const root = new THREE.Group(); const c = VELVET3[o.velvet || 'navy'] || VELVET3.navy; const vel = M.velvet(c); const brass = M.brass(); const W = 1.3, D = 1.3, BH = 0.6, LH = 0.4;
    root.add(mesh(new RoundedBoxGeometry(W, BH, D, 5, 0.09), vel, [0, BH / 2, 0]));
    root.add(mesh(new THREE.BoxGeometry(W + 0.01, 0.03, D + 0.01), brass, [0, BH - 0.01, 0]));
    const cushion = mesh(new RoundedBoxGeometry(W - 0.22, 0.14, D - 0.22, 3, 0.05), M.velvet(new THREE.Color(c).offsetHSL(0, 0, 0.08).getStyle()), [0, BH + 0.02, 0]); root.add(cushion);
    const slit = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.02, 0.04), new THREE.MeshStandardMaterial({ color: '#000' })); slit.position.set(0, BH + 0.095, 0); root.add(slit);
    // the ring stands in the slit
    const ring = new THREE.Group(); ring.position.set(0, BH + 0.3, 0); root.add(ring);
    const band = mesh(new THREE.TorusGeometry(0.2, 0.034, 20, 64), M.gold()); ring.add(band);
    const gem = mesh(new THREE.OctahedronGeometry(0.085, 2), new THREE.MeshPhysicalMaterial({ color: '#eaf6ff', roughness: 0, metalness: 0.1, envMapIntensity: 4, clearcoat: 1, emissive: '#b7dcff', emissiveIntensity: 0.35 })); gem.scale.set(1, 1.25, 1); gem.position.y = 0.26; ring.add(gem);
    for (const [a, b] of [[0.13, 0.24], [-0.13, 0.24]] as const) { const p = mesh(new THREE.SphereGeometry(0.012, 8, 8), M.gold(), [a * 0.4, b, 0.05]); ring.add(p); }
    const sparks = [0, 1, 2].map((i) => { const s = glowSprite('#cfe8ff', 0.3, 0); s.position.set((i - 1) * 0.12, 0.3 + (i % 2) * 0.08, 0.08); ring.add(s); return s; });
    // lid
    const lid = new THREE.Group(); lid.position.set(0, BH, -D / 2); root.add(lid);
    lid.add(mesh(new RoundedBoxGeometry(W, LH, D, 5, 0.09), vel, [0, LH / 2, D / 2]));
    lid.add(mesh(new THREE.BoxGeometry(W + 0.01, 0.03, D + 0.01), brass, [0, 0.015, D / 2]));
    const lin = mesh(new THREE.BoxGeometry(W - 0.12, 0.02, D - 0.12), new THREE.MeshPhysicalMaterial({ color: '#f6efe2', roughness: 0.5, sheen: 1 }), [0, 0.0, D / 2]); lid.add(lin);
    const clasp = new THREE.Group(); clasp.position.set(0, BH + 0.02, D / 2 + 0.01); root.add(clasp);
    clasp.add(mesh(new THREE.BoxGeometry(0.14, 0.14, 0.04), brass)); anchor(clasp, 'box'); pickable(root, 'box');
    shadowAll(root);
    const OPEN = -1.95; if (o.open) lid.rotation.x = OPEN;
    return {
      root, camera: { fov: 28, pos: [0, 3, 5.4], target: [0, 0.75, 0] }, shadow: 3,
      update(_dt, t) { ring.rotation.y = t * 0.6; if (lid.rotation.x < -1) sparks.forEach((s, i) => { (s.material as THREE.SpriteMaterial).opacity = Math.max(0, Math.sin(t * 3 + i * 2)) * 0.9; }); },
      async open() { await ctx.tween(1.5, (k) => { lid.rotation.x = OPEN * k; }, ease.inOut); },
    };
  };
}
