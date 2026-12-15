import * as THREE from 'three';
import type { Ctx, Rig } from '../stage';
import { M, anchor, canvasTex, glowSprite, mesh, pickable, rng, shadowAll } from '../kit';

const std = (c: string, r = 0.8, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
function logTex() { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d')!; const r = rng(4); for (let y = 0; y < 8; y++) { const gr = g.createLinearGradient(0, y * 32, 0, y * 32 + 32); gr.addColorStop(0, '#a8764a'); gr.addColorStop(0.5, '#8d5c33'); gr.addColorStop(1, '#4e2f17'); g.fillStyle = gr; g.fillRect(0, y * 32, 256, 31); for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(40,20,5,${r() * 0.25})`; g.fillRect(r() * 256, y * 32 + r() * 30, 8 + r() * 30, 1); } } return canvasTex(c, [2, 1]); }
function pine(h: number) { const g = new THREE.Group(); const gm = std('#244f3a', 0.9); for (let i = 0; i < 5; i++) { const w = h * (0.36 - i * 0.06); g.add(mesh(new THREE.ConeGeometry(w, h * 0.3, 18), gm, [0, h * (0.25 + i * 0.17), 0]), mesh(new THREE.ConeGeometry(w * 0.85, h * 0.12, 18), std('#f4f7fb', 0.95), [0, h * (0.32 + i * 0.17), 0])); } g.add(mesh(new THREE.CylinderGeometry(0.06, 0.08, h * 0.2, 8), std('#4b2e18'), [0, h * 0.08, 0])); return g; }
export interface CabinRig extends Rig { glowUp(): void }

/** A snowy cabin at night, windows glowing, smoke from the chimney. Tap the door. */
export function makeCabinNight() {
  return (_ctx: Ctx): CabinRig => {
    const root = new THREE.Group();
    const snow = mesh(new THREE.CircleGeometry(6, 64), new THREE.MeshStandardMaterial({ color: '#eef3fb', roughness: 1 }), [0, 0, 0]); snow.rotation.x = -Math.PI / 2; snow.castShadow = false; root.add(snow);
    const drift = mesh(new THREE.SphereGeometry(2.4, 32, 12, 0, 6.28, 0, 1.2), std('#f8fbff', 1), [0, -0.5, 0.2]); drift.scale.set(1.5, 0.35, 1.1); root.add(drift);
    const cab = new THREE.Group(); cab.position.set(0, 0, -0.4);
    const lm = new THREE.MeshStandardMaterial({ map: logTex(), roughness: 0.85 });
    cab.add(mesh(new THREE.BoxGeometry(3.2, 1.7, 2.3), lm, [0, 0.85, 0]));
    const rs = new THREE.Shape(); rs.moveTo(-1.95, 0); rs.lineTo(0, 1.25); rs.lineTo(1.95, 0); rs.closePath();
    cab.add(mesh(new THREE.ExtrudeGeometry(rs, { depth: 2.7, bevelEnabled: false }), std('#6e2b24', 0.8), [0, 1.65, -1.35]));
    const sn = mesh(new THREE.ExtrudeGeometry(rs, { depth: 2.9, bevelEnabled: false }), std('#fafcff', 0.95), [0, 1.76, -1.45]); sn.scale.set(0.97, 0.9, 1); cab.add(sn);
    cab.add(mesh(new THREE.BoxGeometry(0.4, 1.0, 0.4), std('#7a4a3a', 0.9), [1.0, 2.4, -0.2]), mesh(new THREE.BoxGeometry(0.48, 0.1, 0.48), std('#fafcff', 0.95), [1.0, 2.95, -0.2]));
    const doorM = std('#5a2f1a', 0.6); const door = mesh(new THREE.BoxGeometry(0.7, 1.2, 0.08), doorM, [0, 0.6, 1.17]); cab.add(door, mesh(new THREE.SphereGeometry(0.04, 10, 8), M.brass(), [0.2, 0.6, 1.23]));
    cab.add(mesh(new THREE.BoxGeometry(0.95, 0.06, 0.4), std('#6a3f22', 0.7), [0, 0.03, 1.4]));
    const wm = new THREE.MeshStandardMaterial({ color: '#ffd68a', emissive: '#ffa63a', emissiveIntensity: 2, roughness: 0.4 });
    for (const x of [-1.0, 1.0]) { cab.add(mesh(new THREE.BoxGeometry(0.62, 0.62, 0.06), wm, [x, 1.0, 1.17]), mesh(new THREE.BoxGeometry(0.72, 0.07, 0.1), std('#f4ece0', 0.5), [x, 1.36, 1.2]), mesh(new THREE.BoxGeometry(0.72, 0.07, 0.1), std('#f4ece0', 0.5), [x, 0.64, 1.22]), mesh(new THREE.BoxGeometry(0.04, 0.62, 0.08), std('#f4ece0', 0.5), [x, 1.0, 1.21]), mesh(new THREE.BoxGeometry(0.62, 0.04, 0.08), std('#f4ece0', 0.5), [x, 1.0, 1.21])); const g = glowSprite('#ffb24a', 1.8, 0.55); g.position.set(x, 1.0, 1.5); cab.add(g); }
    const wreath = mesh(new THREE.TorusGeometry(0.17, 0.05, 8, 20), std('#2f7d4e', 0.8), [0, 0.8, 1.23]); cab.add(wreath, mesh(new THREE.SphereGeometry(0.04, 8, 8), std('#c8262e', 0.4), [0.12, 0.7, 1.28]));
    anchor(door, 'door'); pickable(cab, 'door'); root.add(cab);
    const lamp = new THREE.PointLight('#ffb15a', 5, 8, 1.4); lamp.position.set(0, 1.2, 1.6); root.add(lamp);
    const t = (x: number, z: number, h: number) => { const p = pine(h); p.position.set(x, 0, z); root.add(p); };
    t(-3, -0.6, 2.6); t(-2.3, -1.9, 3.3); t(3.0, -0.8, 2.9); t(2.4, -2.1, 3.5); t(-3.6, 0.6, 2.0); t(3.7, 0.5, 2.2);
    const smoke = Array.from({ length: 6 }, () => { const s = glowSprite('#cfd6e6', 0.5, 0); s.material.blending = THREE.NormalBlending; root.add(s); return s; });
    const N = 320; const pos = new Float32Array(N * 3); const r = rng(5); for (let i = 0; i < N; i++) pos.set([(r() - 0.5) * 11, r() * 6, (r() - 0.5) * 8], i * 3);
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); const dot = glowSprite('#ffffff', 1, 1).material.map!;
    root.add(new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.075, map: dot, transparent: true, depthWrite: false, sizeAttenuation: true })));
    shadowAll(root); smoke.forEach((s) => (s.castShadow = false)); let boost = 0;
    return {
      root, camera: { fov: 30, pos: [0, 2.6, 9.0], target: [0, 1.4, 0] }, shadow: 6,
      glowUp() { boost = 1; },
      update(dt, t2) { for (let i = 0; i < N; i++) { pos[i * 3 + 1] -= dt * (0.5 + (i % 5) * 0.12); pos[i * 3] += Math.sin(t2 + i) * dt * 0.15; if (pos[i * 3 + 1] < 0) pos[i * 3 + 1] = 6; } geo.attributes.position.needsUpdate = true;
        smoke.forEach((s, i) => { const p = (t2 * 0.25 + i / 6) % 1; s.position.set(1.0 + p * 0.9 + Math.sin(p * 5) * 0.1, 2.95 - 0.4 + p * 1.6, -0.6); s.scale.setScalar(0.4 + p * 0.9); (s.material as THREE.SpriteMaterial).opacity = (1 - p) * 0.35; });
        lamp.intensity = 5 + boost * 3 + Math.sin(t2 * 6) * 0.3; },
    };
  };
}
