import * as THREE from 'three';
import type { Ctx, Rig } from '../stage';
import { M, anchor, canvasTex, checkSprite, ease, glowSprite, mesh, pickable, rng, shadowAll } from '../kit';

export interface TreeRig extends Rig { light(): Promise<void>; markRead(i: number): void }
export const ORN = ['#d9302e', '#ffc93c', '#2f7fd9', '#e9edf2', '#27a36b', '#f28cb1'];
function needles() { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d')!; const r = rng(3); g.fillStyle = '#25613f'; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 2600; i++) { const x = r() * 256, y = r() * 256, a = -0.9 + r() * 0.5; g.strokeStyle = `rgba(${r() < 0.5 ? '14,60,34' : '70,150,90'},${0.25 + r() * 0.5})`; g.lineWidth = 1 + r(); g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 12, y + Math.sin(a) * 12 + 8); g.stroke(); } return canvasTex(c, [3, 2]); }

export function makeTree(o: { count?: number; lit?: boolean } = {}) {
  return (ctx: Ctx): TreeRig => {
    const root = new THREE.Group(); const nm = new THREE.MeshStandardMaterial({ map: needles(), roughness: 0.95 });
    root.add(mesh(new THREE.CylinderGeometry(0.16, 0.22, 0.5, 20), new THREE.MeshStandardMaterial({ color: '#5a3a1c', roughness: 0.9 }), [0, 0.35, 0]));
    const layers: [number, number, number][] = [[1.5, 1.1, 0.7], [1.2, 1.05, 1.35], [0.9, 0.95, 1.95], [0.62, 0.85, 2.5]];
    const lightPts: THREE.Vector3[] = [];
    for (const [rad, h, y] of layers) {
      const geo = new THREE.ConeGeometry(rad, h, 72, 6, true); const p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), yy = p.getY(i); const a = Math.atan2(z, x); const k = (yy + h / 2) / h; const w = 1 + 0.09 * Math.sin(a * 14) * (1 - k) + 0.04 * Math.sin(a * 31 + yy * 6); p.setX(i, x * w); p.setZ(i, z * w); p.setY(i, yy + 0.05 * Math.sin(a * 14) * (1 - k)); }
      geo.computeVertexNormals(); const m = mesh(geo, nm, [0, y, 0]); (m.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide; root.add(m);
      for (let j = 0; j < 7; j++) { const a = j * 0.9 + y * 3; const t = 0.25 + (j % 4) * 0.2; lightPts.push(new THREE.Vector3(Math.cos(a) * rad * (1 - t) * 0.98, y + h / 2 - t * h + 0.05, Math.sin(a) * rad * (1 - t) * 0.98)); }
    }
    const star = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.283 - 1.5708, r = i % 2 ? 0.13 : 0.3; i ? star.lineTo(Math.cos(a) * r, Math.sin(a) * r) : star.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
    const st = mesh(new THREE.ExtrudeGeometry(star, { depth: 0.08, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2 }), M.gold(), [0, 3.05, -0.04]); root.add(st);
    const starGlow = glowSprite('#ffd66b', 1.4, 0); starGlow.position.set(0, 3.05, 0.1); root.add(starGlow);
    // garland
    const gp: THREE.Vector3[] = []; for (let i = 0; i <= 40; i++) { const t = i / 40; const rad = 1.35 * (1 - t) + 0.12; const a = t * 6.28 * 3.2; gp.push(new THREE.Vector3(Math.cos(a) * rad, 0.95 + t * 1.9, Math.sin(a) * rad)); }
    root.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(gp), 200, 0.022, 8), M.gold()));
    // lights
    const bulbs = lightPts.map((p, i) => { const c = ['#ffd54a', '#ff6b6b', '#6bc3ff', '#8be07a'][i % 4]; const b = mesh(new THREE.SphereGeometry(0.04, 12, 10), new THREE.MeshStandardMaterial({ color: '#555', emissive: c, emissiveIntensity: 0, roughness: 0.3 }), [p.x, p.y, p.z]); b.castShadow = false; const gs = glowSprite(c, 0.28, 0); gs.position.copy(p); root.add(b, gs); return { b, gs, c }; });
    // ornaments
    const cnt = Math.min(6, o.count ?? 6); const slots: [number, number, number][] = [[0, 2.3, 0.55], [-0.55, 1.78, 0.78], [0.62, 1.62, 0.8], [-0.95, 1.15, 0.85], [0.1, 1.2, 1.1], [1.1, 1.05, 0.7]];
    const orns = Array.from({ length: cnt }, (_, i) => { const g = new THREE.Group(); g.position.set(...slots[i]); g.add(mesh(new THREE.SphereGeometry(0.17, 32, 24), new THREE.MeshPhysicalMaterial({ color: ORN[i], roughness: 0.12, metalness: 0.5, clearcoat: 1 })), mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.05, 12), M.gold(), [0, 0.18, 0])); const ck = checkSprite(0.26); ck.position.set(0, 0.04, 0.2); ck.visible = false; ck.name = 'check'; g.add(ck); pickable(g, `orn:${i}`); root.add(g); return g; });
    // presents
    const gift = (x: number, z: number, w: number, h: number, c: string, rc: string, ry: number, bow = false) => { const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; g.add(mesh(new THREE.BoxGeometry(w, h, w), M.paint(c, 0.5), [0, h / 2, 0]), mesh(new THREE.BoxGeometry(w * 0.16, h + 0.004, w + 0.004), M.satin(rc), [0, h / 2, 0]), mesh(new THREE.BoxGeometry(w + 0.004, h + 0.004, w * 0.16), M.satin(rc), [0, h / 2, 0])); if (bow) { for (let i = 0; i < 2; i++) { const l = mesh(new THREE.TorusGeometry(0.1, 0.03, 10, 24), M.satin(rc)); l.scale.set(1, 1.4, 0.6); l.position.set((i ? 1 : -1) * 0.1, h + 0.1, 0); l.rotation.z = (i ? -1 : 1) * 0.5; g.add(l); } g.add(mesh(new THREE.SphereGeometry(0.06, 14, 10), M.satin(rc), [0, h + 0.07, 0])); anchor(g, 'present'); pickable(g, 'present'); } return g; };
    root.add(gift(-1.25, 1.0, 0.7, 0.55, '#c8262e', '#f4d27a', 0.3), gift(1.2, 1.1, 0.55, 0.45, '#26407a', '#e8e8f0', -0.4), gift(0.0, 1.75, 0.62, 0.5, '#2f7d4e', '#e2b84a', 0.1, true));
    const snow = mesh(new THREE.CylinderGeometry(2.2, 2.3, 0.06, 48), new THREE.MeshStandardMaterial({ color: '#f5f7fb', roughness: 0.95 }), [0, 0.0, 0.4]); snow.scale.z = 0.9; root.add(snow);
    shadowAll(root); root.traverse((m) => { if (m instanceof THREE.Sprite) m.castShadow = false; });
    let on = !!o.lit; let k = on ? 1 : 0;
    const apply = (t: number) => { bulbs.forEach((b, i) => { (b.b.material as THREE.MeshStandardMaterial).emissiveIntensity = k * (1.5 + Math.sin(t * 3 + i) * 0.5); (b.gs.material as THREE.SpriteMaterial).opacity = k * (0.55 + Math.sin(t * 3 + i) * 0.3); }); (starGlow.material as THREE.SpriteMaterial).opacity = k * 0.8; };
    return {
      root, camera: { fov: 30, pos: [0, 3.0, 8.2], target: [0, 1.6, 0] }, shadow: 4.5,
      update(_dt, t) { apply(t); orns.forEach((g, i) => { g.rotation.z = Math.sin(t * 1.2 + i) * 0.04; }); },
      markRead(i) { const c = orns[i]?.getObjectByName('check'); if (c) c.visible = true; },
      async light() { on = true; await ctx.tween(1.2, (q) => { k = q; }, ease.out); },
    };
  };
}
