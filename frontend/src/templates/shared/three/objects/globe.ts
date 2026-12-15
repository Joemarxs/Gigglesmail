import * as THREE from 'three';
import type { Ctx, Rig } from '../stage';
import { M, anchor, canvasTex, ease, glowSprite, mesh, pickable, rng, shadowAll, woodCanvas } from '../kit';

export interface GlobeRig extends Rig { shake(): Promise<void> }
function logs() { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d')!; for (let y = 0; y < 8; y++) { const gr = g.createLinearGradient(0, y * 32, 0, y * 32 + 32); gr.addColorStop(0, '#9a6a3a'); gr.addColorStop(0.5, '#b4824c'); gr.addColorStop(1, '#6a4524'); g.fillStyle = gr; g.fillRect(0, y * 32, 256, 31); } return canvasTex(c); }
function pine(h: number, snow = true) {
  const g = new THREE.Group(); const gm = new THREE.MeshStandardMaterial({ color: '#2d6a45', roughness: 0.9 });
  for (let i = 0; i < 4; i++) { const w = h * (0.34 - i * 0.07); const c = mesh(new THREE.ConeGeometry(w, h * 0.34, 20), gm, [0, h * (0.25 + i * 0.2), 0]); g.add(c); if (snow) g.add(mesh(new THREE.ConeGeometry(w * 0.82, h * 0.16, 20), new THREE.MeshStandardMaterial({ color: '#fff', roughness: 0.9 }), [0, h * (0.31 + i * 0.2), 0])); }
  g.add(mesh(new THREE.CylinderGeometry(0.03, 0.04, h * 0.18, 8), new THREE.MeshStandardMaterial({ color: '#5a3a1c' }), [0, h * 0.06, 0])); return g;
}

export function makeGlobe(o: { scene?: string } = {}) {
  return (ctx: Ctx): GlobeRig => {
    const root = new THREE.Group(); const sc = o.scene || 'cabin'; const R = 1.15, cy = 1.75;
    const wood = M.wood(woodCanvas({ base: '#5a331a', planks: 1, grain: 1.2, seed: 51 }), [3, 1], 0.4, 0.6);
    const base = mesh(new THREE.LatheGeometry([new THREE.Vector2(0.001, 0), new THREE.Vector2(1.18, 0), new THREE.Vector2(1.22, 0.06), new THREE.Vector2(1.1, 0.5), new THREE.Vector2(0.95, 0.62), new THREE.Vector2(0.86, 0.62), new THREE.Vector2(0.001, 0.62)], 72), wood); root.add(base);
    const band = mesh(new THREE.TorusGeometry(0.96, 0.05, 12, 72), M.paint('#a01d2e', 0.3), [0, 0.64, 0]); band.rotation.x = Math.PI / 2; root.add(band);
    root.add(mesh(new THREE.TorusGeometry(1.18, 0.035, 12, 72), M.brass(), [0, 0.08, 0])); (root.children[root.children.length - 1] as THREE.Mesh).rotation.x = Math.PI / 2;
    // everything inside the glass shakes together
    const inside = new THREE.Group(); inside.position.y = cy; root.add(inside);
    const snowMound = mesh(new THREE.SphereGeometry(1.0, 48, 24), new THREE.MeshStandardMaterial({ color: '#f4f7fb', roughness: 0.95 }), [0, -1.0 + 0.05 - 0.15, 0]); snowMound.scale.set(1, 0.3, 1); snowMound.position.y = -R + 0.22; inside.add(snowMound);
    const scene = new THREE.Group(); scene.position.y = -R + 0.4; inside.add(scene);
    const warm = new THREE.PointLight('#ffb35c', 0.9, 3, 2); warm.position.set(0, 0.4, 0.5); scene.add(warm);
    if (sc === 'cabin') {
      scene.add(mesh(new THREE.BoxGeometry(0.62, 0.4, 0.46), new THREE.MeshStandardMaterial({ map: logs(), roughness: 0.85 }), [0, 0.2, 0]));
      const roofS = new THREE.Shape(); roofS.moveTo(-0.42, 0); roofS.lineTo(0, 0.34); roofS.lineTo(0.42, 0); roofS.closePath();
      const roof = mesh(new THREE.ExtrudeGeometry(roofS, { depth: 0.56, bevelEnabled: false }), new THREE.MeshStandardMaterial({ color: '#7a2c24', roughness: 0.8 }), [0, 0.4, -0.28]); scene.add(roof);
      const sn = mesh(new THREE.ExtrudeGeometry(roofS, { depth: 0.6, bevelEnabled: false }), new THREE.MeshStandardMaterial({ color: '#fff', roughness: 0.95 }), [0, 0.43, -0.3]); sn.scale.set(0.96, 0.9, 1); scene.add(sn);
      scene.add(mesh(new THREE.BoxGeometry(0.1, 0.22, 0.1), new THREE.MeshStandardMaterial({ color: '#8a5a3a' }), [0.2, 0.62, -0.05]), mesh(new THREE.BoxGeometry(0.12, 0.04, 0.12), new THREE.MeshStandardMaterial({ color: '#fff' }), [0.2, 0.74, -0.05]));
      scene.add(mesh(new THREE.BoxGeometry(0.12, 0.2, 0.02), new THREE.MeshStandardMaterial({ color: '#3b2210' }), [0, 0.1, 0.235]));
      for (const x of [-0.2, 0.2]) scene.add(mesh(new THREE.BoxGeometry(0.1, 0.1, 0.02), new THREE.MeshStandardMaterial({ color: '#ffd26a', emissive: '#ffb23a', emissiveIntensity: 1.3 }), [x, 0.24, 0.235]));
      const t1 = pine(0.8); t1.position.set(-0.55, 0, 0.1); const t2 = pine(0.6); t2.position.set(0.55, 0, 0.15); scene.add(t1, t2);
    } else if (sc === 'tree') {
      const t = pine(1.4); scene.add(t);
      const orn = ['#d9453e', '#ffd23f', '#4f8fd9', '#ffffff']; for (let i = 0; i < 9; i++) { const a = i * 2.4, y = 0.25 + (i / 9) * 0.85, r = 0.34 - (i / 9) * 0.26; scene.add(mesh(new THREE.SphereGeometry(0.038, 14, 12), new THREE.MeshPhysicalMaterial({ color: orn[i % 4], roughness: 0.15, clearcoat: 1, metalness: 0.4 }), [Math.cos(a) * r, y, Math.sin(a) * r])); }
      scene.add(mesh(new THREE.OctahedronGeometry(0.06, 0), M.gold(), [0, 1.42, 0]));
    } else {
      const m = new THREE.MeshStandardMaterial({ color: '#fff', roughness: 0.9 });
      scene.add(mesh(new THREE.SphereGeometry(0.28, 32, 24), m, [0, 0.24, 0]), mesh(new THREE.SphereGeometry(0.21, 32, 24), m, [0, 0.62, 0]), mesh(new THREE.SphereGeometry(0.15, 32, 24), m, [0, 0.93, 0]));
      const carrot = mesh(new THREE.ConeGeometry(0.025, 0.13, 10), new THREE.MeshStandardMaterial({ color: '#ee7b22' }), [0, 0.93, 0.18]); carrot.rotation.x = Math.PI / 2; scene.add(carrot);
      for (const x of [-0.05, 0.05]) scene.add(mesh(new THREE.SphereGeometry(0.014, 8, 8), new THREE.MeshStandardMaterial({ color: '#111' }), [x, 0.97, 0.14]));
      scene.add(mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.02, 24), new THREE.MeshStandardMaterial({ color: '#222' }), [0, 1.04, 0]), mesh(new THREE.CylinderGeometry(0.1, 0.11, 0.17, 24), new THREE.MeshStandardMaterial({ color: '#222' }), [0, 1.13, 0]));
      const sc2 = mesh(new THREE.TorusGeometry(0.15, 0.04, 10, 28), M.satin('#c8262e'), [0, 0.8, 0]); sc2.rotation.x = Math.PI / 2; scene.add(sc2);
    }
    // snowflakes
    const N = 260; const pos = new Float32Array(N * 3); const vel = new Float32Array(N * 3); const r = rng(77);
    const place = (i: number) => { let x, y, z; do { x = (r() * 2 - 1) * R; y = (r() * 2 - 1) * R; z = (r() * 2 - 1) * R; } while (x * x + y * y + z * z > (R - 0.08) ** 2); pos.set([x, y, z], i * 3); };
    for (let i = 0; i < N; i++) { place(i); vel.set([0, 0, 0], i * 3); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const sprite = glowSprite('#ffffff', 1, 1).material.map!;
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.05, map: sprite, transparent: true, depthWrite: false, color: '#fff', sizeAttenuation: true })); pts.visible = false; inside.add(pts);
    // glass
    const glass = new THREE.Mesh(new THREE.SphereGeometry(R, 72, 48), M.glass(0.12)); glass.position.y = cy; root.add(glass);
    const spec = new THREE.Mesh(new THREE.SphereGeometry(R * 1.002, 48, 32), new THREE.MeshPhysicalMaterial({ color: '#cfe4ff', transparent: true, opacity: 0.06, roughness: 0, side: THREE.BackSide, depthWrite: false })); spec.position.y = cy; root.add(spec);
    shadowAll(root); glass.castShadow = false; spec.castShadow = false; pickable(root, 'globe'); base.userData.hintAnchor = 'globe';
    let turb = 0, falling = false; const g = new THREE.Vector3();
    return {
      root, camera: { fov: 28, pos: [0, 2.6, 6.6], target: [0, 1.35, 0] }, shadow: 3,
      update(dt, t) {
        if (!falling && turb <= 0) return;
        turb = Math.max(0, turb - dt);
        for (let i = 0; i < N; i++) {
          const k = i * 3; if (turb > 0) { vel[k] += (Math.sin(t * 3 + i) * 2.2 - vel[k]) * dt * 2; vel[k + 1] += (Math.cos(t * 2.4 + i * 1.7) * 2.4 + 0.5 - vel[k + 1]) * dt * 2; vel[k + 2] += (Math.sin(t * 2.7 + i * 0.7) * 2.2 - vel[k + 2]) * dt * 2; } else { vel[k] += (Math.sin(t * 0.9 + i) * 0.05 - vel[k]) * dt; vel[k + 1] += (-0.18 - vel[k + 1]) * dt * 1.5; vel[k + 2] += (Math.cos(t * 0.8 + i) * 0.05 - vel[k + 2]) * dt; }
          pos[k] += vel[k] * dt; pos[k + 1] += vel[k + 1] * dt; pos[k + 2] += vel[k + 2] * dt; g.set(pos[k], pos[k + 1], pos[k + 2]);
          if (g.length() > R - 0.08) { g.setLength(R - 0.1); pos[k] = g.x; pos[k + 1] = g.y; pos[k + 2] = g.z; }
          if (pos[k + 1] < -R + 0.3 && turb <= 0) { place(i); pos[k + 1] = R * 0.8; }
        }
        geo.attributes.position.needsUpdate = true;
      },
      async shake() {
        pts.visible = true; falling = true; turb = 2.6;
        await ctx.tween(1.5, (k) => { root.rotation.z = Math.sin(k * 26) * 0.12 * (1 - k); root.rotation.x = Math.sin(k * 21) * 0.06 * (1 - k); root.position.y = Math.abs(Math.sin(k * 9)) * 0.14 * (1 - k); }, ease.linear);
        root.rotation.set(0, 0, 0); root.position.y = 0;
      },
    };
  };
}
void anchor;
