import * as THREE from 'three';
import type { Ctx, Rig } from '../stage';
import { M, ease, mesh, pickable, shadowAll, woodCanvas } from '../kit';

export interface ChestRig extends Rig { open(): Promise<void> }
export function makeChest(o: { open?: boolean } = {}) {
  return (ctx: Ctx): ChestRig => {
    const root = new THREE.Group(); const W = 1.7, D = 1.0, BH = 0.72, R = D / 2;
    const plank = M.wood(woodCanvas({ base: '#7a4a24', planks: 4, grain: 1.4, vary: 0.2, seed: 21 }), [1, 1], 0.7, 1.2);
    const plankV = M.wood(woodCanvas({ base: '#7a4a24', planks: 3, grain: 1.2, vertical: true, seed: 22 }), [1, 1], 0.7, 1.2);
    const iron = M.iron(); const brass = M.brass();
    // body: four walls + floor so the inside can show
    const t = 0.07; const body = new THREE.Group(); root.add(body);
    body.add(mesh(new THREE.BoxGeometry(W, BH, t), plank, [0, BH / 2, D / 2 - t / 2]), mesh(new THREE.BoxGeometry(W, BH, t), plank, [0, BH / 2, -D / 2 + t / 2]));
    body.add(mesh(new THREE.BoxGeometry(t, BH, D), plankV, [W / 2 - t / 2, BH / 2, 0]), mesh(new THREE.BoxGeometry(t, BH, D), plankV, [-W / 2 + t / 2, BH / 2, 0]));
    body.add(mesh(new THREE.BoxGeometry(W, t, D), plank, [0, t / 2, 0]));
    // lining
    const lining = new THREE.Mesh(new THREE.BoxGeometry(W - 2 * t, 0.02, D - 2 * t), M.velvet('#6e1424')); lining.position.set(0, BH - 0.2, 0); body.add(lining);
    // treasure heap
    const heap = new THREE.Group(); heap.position.y = BH - 0.22; body.add(heap);
    const mound = mesh(new THREE.SphereGeometry(0.62, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2), M.gold()); mound.scale.set(1.2, 0.5, 0.62); heap.add(mound);
    const coinG = new THREE.CylinderGeometry(0.075, 0.075, 0.016, 20); const coins = new THREE.InstancedMesh(coinG, M.gold(), 160); const d = new THREE.Object3D(); let seed = 3;
    const rn = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 160; i++) { const a = rn() * 6.28, rr = Math.sqrt(rn()); const x = Math.cos(a) * rr * 0.7, z = Math.sin(a) * rr * 0.36; const y = 0.3 * (1 - (x / 0.72) ** 2 - (z / 0.38) ** 2) * 0.9 + 0.01; d.position.set(x, Math.max(y, 0.02), z); d.rotation.set(rn() * 1.2, rn() * 6, rn() * 1.2); d.updateMatrix(); coins.setMatrixAt(i, d.matrix); }
    coins.castShadow = true; heap.add(coins);
    for (const [x, z, c] of [[-0.3, 0.1, '#d1264a'], [0.35, -0.05, '#2b7fd6'], [0.05, 0.18, '#27a36b']] as const) { const g = mesh(new THREE.OctahedronGeometry(0.07, 0), new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.05, metalness: 0.1, clearcoat: 1, emissive: c, emissiveIntensity: 0.25 })); g.position.set(x, 0.26 - Math.abs(x) * 0.3, z); g.scale.y = 1.3; heap.add(g); }
    const glow = new THREE.PointLight('#ffcf5a', 0, 3.2, 1.6); glow.position.set(0, BH + 0.1, 0); root.add(glow);
    // straps, rim, corners
    const strap = (x: number) => { const g = new THREE.Group(); g.add(mesh(new THREE.BoxGeometry(0.13, BH + 0.02, D + 0.03), iron, [x, BH / 2, 0])); return g; };
    body.add(strap(-0.56), strap(0.56));
    body.add(mesh(new THREE.BoxGeometry(W + 0.03, 0.09, D + 0.03), iron, [0, 0.045, 0]), mesh(new THREE.BoxGeometry(W + 0.03, 0.08, D + 0.03), iron, [0, BH - 0.04, 0]));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) body.add(mesh(new THREE.BoxGeometry(0.16, 0.2, 0.16), iron, [sx * (W / 2 - 0.02), 0.1, sz * (D / 2 - 0.02)]));
    const rivet = new THREE.SphereGeometry(0.02, 10, 10);
    for (const x of [-0.56, 0.56]) for (let i = 0; i < 4; i++) for (const s of [-0.052, 0.052]) body.add(mesh(rivet, brass, [x + s, 0.12 + i * 0.15, D / 2 + 0.02]));
    // lid on a back hinge
    const lid = new THREE.Group(); lid.position.set(0, BH, -D / 2); root.add(lid);
    const lidWood = M.wood(woodCanvas({ base: '#7a4a24', planks: 5, grain: 1.4, seed: 23 }), [1, 1], 0.7, 1.2);
    const arch = mesh(new THREE.CylinderGeometry(R, R, W, 56, 1, false, 0, Math.PI), lidWood); arch.rotation.z = Math.PI / 2; arch.position.set(0, 0, R); lid.add(arch);
    const lidIn = new THREE.Mesh(new THREE.CylinderGeometry(R - 0.05, R - 0.05, W - 0.1, 40, 1, true, 0, Math.PI), M.velvet('#6e1424')); lidIn.material.side = THREE.BackSide; lidIn.rotation.z = Math.PI / 2; lidIn.position.set(0, 0, R); lid.add(lidIn);
    for (const x of [-0.56, 0.56]) { const b = mesh(new THREE.CylinderGeometry(R + 0.014, R + 0.014, 0.13, 48, 1, true, 0, Math.PI), new THREE.MeshStandardMaterial({ color: '#4a4f57', metalness: 0.85, roughness: 0.5, side: THREE.DoubleSide })); b.rotation.z = Math.PI / 2; b.position.set(x, 0, R); lid.add(b); }
    lid.add(mesh(new THREE.BoxGeometry(W + 0.03, 0.06, 0.07), iron, [0, 0.03, D - 0.02]));
    // lock
    const lock = new THREE.Group(); lock.position.set(0, BH - 0.1, D / 2 + 0.03); body.add(lock);
    lock.add(mesh(new THREE.BoxGeometry(0.3, 0.34, 0.05), brass)); const key = mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.03, 16), new THREE.MeshStandardMaterial({ color: '#150c04', roughness: 0.9 })); key.rotation.x = Math.PI / 2; key.position.set(0, 0.02, 0.03); lock.add(key);
    lock.add(mesh(new THREE.BoxGeometry(0.014, 0.07, 0.03), new THREE.MeshStandardMaterial({ color: '#150c04' }), [0, -0.04, 0.03]));
    const hasp = mesh(new THREE.BoxGeometry(0.2, 0.3, 0.035), brass, [0, BH - 0.01 + 0.02, D / 2 + 0.06]); body.add(hasp);
    shadowAll(root); pickable(root, 'chest'); lock.userData.hintAnchor = 'chest';
    const openAng = -1.95;
    if (o.open) { lid.rotation.x = openAng; glow.intensity = 2.5; }
    return {
      root, camera: { fov: 28, pos: [0.6, 2.9, 5.8], target: [0, 0.5, 0] }, shadow: 3,
      async open() {
        await ctx.tween(1.6, (k) => { lid.rotation.x = openAng * k; glow.intensity = 2.8 * k; }, ease.inOut);
      },
    };
  };
}
