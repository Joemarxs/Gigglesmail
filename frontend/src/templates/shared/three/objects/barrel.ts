import * as THREE from 'three';
import type { Ctx, Rig } from '../stage';
import { M, canvasTex, ease, mesh, pickable, shadowAll, woodCanvas } from '../kit';

export interface BarrelRig extends Rig { shake(n: number): Promise<void>; pop(): Promise<void> }
const H = 1.7, rAt = (y: number) => 0.64 + 0.17 * (1 - Math.pow(y / (H / 2), 2));

export function makeBarrel(o: { lidOn?: boolean; wood?: string } = {}) {
  return (ctx: Ctx): BarrelRig => {
    const root = new THREE.Group(); const body = new THREE.Group(); root.add(body);
    // outer staves: lathe + a 22-stave wood texture
    const pts: THREE.Vector2[] = []; for (let i = 0; i <= 28; i++) { const y = -H / 2 + (H * i) / 28; pts.push(new THREE.Vector2(rAt(y), y)); }
    const stave = woodCanvas({ base: o.wood ?? '#9a6234', planks: 22, vertical: true, grain: 1.3, vary: 0.2, knots: 0.35, seed: 11 });
    const outer = mesh(new THREE.LatheGeometry(pts, 96), M.wood(stave, [1, 1], 0.58, 1.1));
    (outer.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide; body.add(outer);
    // inside wall + floor
    const inner = new THREE.Mesh(new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(p.x - 0.045, p.y)), 64), new THREE.MeshStandardMaterial({ color: '#2a1608', roughness: 0.9, side: THREE.BackSide }));
    body.add(inner);
    const floor = new THREE.Mesh(new THREE.CircleGeometry(0.6, 48), new THREE.MeshStandardMaterial({ color: '#1c0e05', roughness: 1 })); floor.rotation.x = -Math.PI / 2; floor.position.y = -H / 2 + 0.2; body.add(floor);
    // chime (the thick rim at both ends)
    for (const s of [1, -1]) { const t = mesh(new THREE.TorusGeometry(rAt(s * H / 2) - 0.02, 0.035, 12, 96), M.wood(stave, [1, 0.2], 0.55)); t.rotation.x = Math.PI / 2; t.position.y = s * (H / 2 - 0.005); body.add(t); }
    // iron hoops
    const iron = M.iron();
    for (const [y, th] of [[-0.66, 0.036], [-0.4, 0.03], [0.4, 0.03], [0.66, 0.036]] as const) {
      const hp = mesh(new THREE.TorusGeometry(rAt(y * H / 1) * 0 + rAt(y) + 0.012, th, 14, 128), iron); hp.rotation.x = Math.PI / 2; hp.position.y = y; body.add(hp);
      const flat = mesh(new THREE.CylinderGeometry(rAt(y) + 0.02, rAt(y) + 0.02, 0.09, 96, 1, true), new THREE.MeshStandardMaterial({ color: '#4a4f57', metalness: 0.85, roughness: 0.5, side: THREE.DoubleSide })); flat.position.y = y; body.add(flat);
      for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2; const rv = mesh(new THREE.SphereGeometry(0.018, 8, 8), M.brass('#9aa0a6')); rv.position.set(Math.cos(a) * (rAt(y) + 0.028), y + 0.02, Math.sin(a) * (rAt(y) + 0.028)); body.add(rv); }
    }
    // head (lid): planked disc seated just inside the top chime
    const head = new THREE.Group(); head.position.y = H / 2 - 0.1; body.add(head);
    const hw = woodCanvas({ base: '#b07a45', planks: 5, grain: 1.2, seed: 5 });
    const disc = mesh(new THREE.CylinderGeometry(rAt(H / 2) - 0.05, rAt(H / 2) - 0.05, 0.07, 72), [M.wood(hw, [1, 0.3], 0.6), M.wood(hw, [1, 1], 0.6), M.wood(hw, [1, 1], 0.7)]);
    head.add(disc);
    const bung = mesh(new THREE.CylinderGeometry(0.075, 0.062, 0.05, 24), M.wood(woodCanvas({ base: '#5a3418', planks: 1, seed: 2 }), [1, 1], 0.5)); bung.position.set(0.28, 0.05, 0.12); head.add(bung);
    head.visible = o.lidOn !== false;
    shadowAll(body); pickable(body, 'barrel'); body.userData.hintAnchor = 'barrel';
    body.position.y = H / 2; // sit on the floor
    let shaking = 0;
    return {
      root, floorY: 0, camera: { fov: 28, pos: [0, 3.3, 5.6], target: [0, 1.0, 0] }, shadow: 3,
      update(_dt, t) { if (shaking > 0) { shaking -= _dt; const k = Math.max(shaking, 0) / 0.5; body.rotation.z = Math.sin(t * 40) * 0.05 * k; body.position.x = Math.sin(t * 52) * 0.03 * k; } else { body.rotation.z = 0; body.position.x = 0; } },
      async shake(n) { shaking = 0.5 + n * 0.1; await ctx.wait(0.5); },
      async pop() {
        const y0 = head.position.y; const v = 4.5; let t = 0;
        await ctx.tween(1.3, (k) => { t = k; head.position.y = y0 + (v * k - 3.2 * k * k) * 1.3; head.position.x = k * 0.9; head.rotation.z = k * 9; head.rotation.x = k * 3; }, ease.linear);
        head.visible = false; void t;
      },
    };
  };
}
void canvasTex;
