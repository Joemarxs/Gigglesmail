import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { Ctx, Rig } from '../stage';
import { M, anchor, ease, mesh, pickable, shadowAll, woodCanvas } from '../kit';

export const WOODS3: Record<string, string> = { walnut: '#6e4426', cherry: '#8f3a22', ebony: '#2f2a2c', white: '#e8e0d2' };
export interface MusicBoxRig extends Rig { open(): Promise<void> }
export function makeMusicBox(o: { wood?: string; open?: boolean } = {}) {
  return (ctx: Ctx): MusicBoxRig => {
    const root = new THREE.Group(); const base = WOODS3[o.wood || 'walnut'] || WOODS3.walnut;
    const wood = M.wood(woodCanvas({ base, planks: 3, grain: 1.5, vary: 0.1, seed: 41 }), [1, 1], 0.38, 0.6); (wood as THREE.MeshStandardMaterial).roughness = 0.36;
    const brass = M.brass(); const W = 2, D = 1.3, BH = 0.8, LH = 0.34;
    root.add(mesh(new RoundedBoxGeometry(W, BH, D, 4, 0.05), wood, [0, BH / 2, 0]));
    const inlay = mesh(new THREE.BoxGeometry(W - 0.28, 0.012, 0.03), brass, [0, BH * 0.55, D / 2 + 0.002]); root.add(inlay);
    root.add(mesh(new THREE.BoxGeometry(W - 0.28, 0.012, 0.03), brass, [0, BH * 0.18, D / 2 + 0.002]));
    for (const x of [-0.8, 0.8]) root.add(mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.07, 16), brass, [x, 0.03, D / 2 - 0.08]), mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.07, 16), brass, [x, 0.03, -D / 2 + 0.08]));
    // interior of the body
    const vel = M.velvet('#5e1f46'); const inside = new THREE.Mesh(new THREE.BoxGeometry(W - 0.14, 0.02, D - 0.14), vel); inside.position.set(0, BH - 0.01, 0); root.add(inside);
    const cyl = mesh(new THREE.CylinderGeometry(0.1, 0.1, 1.1, 24), brass, [0.35, BH + 0.04, 0.32]); cyl.rotation.z = Math.PI / 2; root.add(cyl);
    for (let i = 0; i < 12; i++) root.add(mesh(new THREE.BoxGeometry(0.06, 0.012, 0.18), M.iron('#aab'), [-0.2 + i * 0.075, BH + 0.06, 0.55]));
    // ballerina on a brass pole, turning
    const dancer = new THREE.Group(); dancer.position.set(-0.5, BH, -0.1); root.add(dancer);
    dancer.add(mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.2, 12), brass, [0, 0.1, 0]));
    const tutu = mesh(new THREE.LatheGeometry([new THREE.Vector2(0.01, 0), new THREE.Vector2(0.26, 0.05), new THREE.Vector2(0.3, 0.08), new THREE.Vector2(0.14, 0.12), new THREE.Vector2(0.03, 0.14)], 40), new THREE.MeshPhysicalMaterial({ color: '#fbe4ec', roughness: 0.7, sheen: 1, sheenColor: new THREE.Color('#fff'), side: THREE.DoubleSide })); tutu.position.y = 0.2; dancer.add(tutu);
    dancer.add(mesh(new THREE.CylinderGeometry(0.05, 0.075, 0.26, 16), new THREE.MeshStandardMaterial({ color: '#f4a8bf', roughness: 0.5 }), [0, 0.45, 0]));
    dancer.add(mesh(new THREE.SphereGeometry(0.06, 20, 16), new THREE.MeshStandardMaterial({ color: '#f1cdb4', roughness: 0.6 }), [0, 0.63, 0]), mesh(new THREE.SphereGeometry(0.052, 16, 12), new THREE.MeshStandardMaterial({ color: '#3a2418', roughness: 0.8 }), [0, 0.655, -0.015]));
    for (const s of [-1, 1]) { const a = mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.26, 8), new THREE.MeshStandardMaterial({ color: '#f1cdb4' }), [s * 0.1, 0.62, 0]); a.rotation.z = s * -0.5; dancer.add(a); }
    // lid on the back hinge
    const lid = new THREE.Group(); lid.position.set(0, BH, -D / 2); root.add(lid);
    lid.add(mesh(new RoundedBoxGeometry(W, LH, D, 4, 0.05), wood, [0, LH / 2, D / 2]));
    const mirror = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.22, D - 0.22), new THREE.MeshStandardMaterial({ color: '#e8eef8', metalness: 1, roughness: 0.04 })); mirror.rotation.x = Math.PI / 2; mirror.position.set(0, -0.001, D / 2); lid.add(mirror);
    lid.add(mesh(new THREE.BoxGeometry(W - 0.5, 0.012, 0.03), brass, [0, LH * 0.5, D + 0.002]));
    // clasp
    const clasp = new THREE.Group(); clasp.position.set(0, BH + 0.02, D / 2 + 0.02); root.add(clasp);
    clasp.add(mesh(new THREE.BoxGeometry(0.2, 0.17, 0.04), brass), mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.05, 14), M.iron('#222'), [0, 0, 0.02]));
    (clasp.children[1] as THREE.Mesh).rotation.x = Math.PI / 2; anchor(clasp, 'box'); pickable(root, 'box');
    for (const x of [-0.7, 0.7]) lid.add(mesh(new THREE.BoxGeometry(0.22, 0.05, 0.03), brass, [x, 0.02, -0.01]));
    shadowAll(root);
    const OPEN = -1.85; let spinning = false;
    if (o.open) { lid.rotation.x = OPEN; spinning = true; }
    return {
      root, camera: { fov: 28, pos: [0, 3.4, 6.2], target: [0, 0.8, 0] }, shadow: 3,
      update(dt) { if (spinning) dancer.rotation.y += dt * 2.4; },
      async open() { await ctx.tween(1.6, (k) => { lid.rotation.x = OPEN * k; }, ease.inOut); spinning = true; },
    };
  };
}
