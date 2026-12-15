import * as THREE from 'three';
import type { Ctx, Rig } from '../stage';
import { M, anchor, canvasTex, ease, glowSprite, mesh, pickable, rng, shadowAll } from '../kit';

export const CAKE3: Record<string, { frost: string; sponge: string }> = { pink: { frost: '#f7b6ca', sponge: '#f2d4a4' }, choc: { frost: '#5a3322', sponge: '#7a4a2c' }, vanilla: { frost: '#fff1d2', sponge: '#f1d6a2' }, berry: { frost: '#b790d8', sponge: '#f2d4a4' } };
export interface CakeRig extends Rig { liftDome(): Promise<void>; light(): Promise<void>; blow(i: number): Promise<void> }

function stripes(c1: string, c2: string) { const c = document.createElement('canvas'); c.width = 64; c.height = 128; const g = c.getContext('2d')!; g.fillStyle = c1; g.fillRect(0, 0, 64, 128); g.fillStyle = c2; for (let y = -20; y < 150; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(64, y + 22); g.lineTo(64, y + 42); g.lineTo(0, y + 20); g.fill(); } return canvasTex(c); }

export function makeCake(o: { cake?: string; candles?: number; lit?: boolean; dome?: boolean } = {}) {
  return (ctx: Ctx): CakeRig => {
    const root = new THREE.Group(); const k = CAKE3[o.cake || 'pink'] || CAKE3.pink; const n = Math.min(7, Math.max(1, o.candles ?? 5));
    const frost = new THREE.MeshPhysicalMaterial({ color: k.frost, roughness: 0.5, clearcoat: 0.3, clearcoatRoughness: 0.6, sheen: 0.3 });
    const sponge = new THREE.MeshStandardMaterial({ color: k.sponge, roughness: 0.85 });
    const plate = mesh(new THREE.CylinderGeometry(1.5, 1.4, 0.07, 64), new THREE.MeshPhysicalMaterial({ color: '#fbf8f2', roughness: 0.15, clearcoat: 1 }), [0, 0.035, 0]); root.add(plate);
    const tiers: [number, number, number][] = [[1.0, 0.62, 0.07], [0.66, 0.5, 0.69]];
    for (const [r, h, y] of tiers) {
      root.add(mesh(new THREE.CylinderGeometry(r, r, h, 64), frost, [0, y + h / 2, 0]));
      const top = mesh(new THREE.TorusGeometry(r - 0.02, 0.06, 16, 64), frost, [0, y + h, 0]); top.rotation.x = Math.PI / 2; root.add(top);
      const base = mesh(new THREE.TorusGeometry(r, 0.05, 12, 64), frost, [0, y + 0.03, 0]); base.rotation.x = Math.PI / 2; root.add(base);
      const topDisc = mesh(new THREE.CircleGeometry(r - 0.02, 64), frost, [0, y + h + 0.02, 0]); topDisc.rotation.x = -Math.PI / 2; root.add(topDisc);
      const rr = rng(Math.round(r * 100));
      for (let i = 0; i < 18; i++) { const a = (i / 18) * 6.28 + rr() * 0.1; const L = 0.1 + rr() * 0.22; const d = mesh(new THREE.CapsuleGeometry(0.05, L, 6, 12), new THREE.MeshPhysicalMaterial({ color: new THREE.Color(k.frost).offsetHSL(0, 0, -0.04), roughness: 0.4, clearcoat: 0.5 }), [Math.cos(a) * (r + 0.005), y + h - L / 2 - 0.03, Math.sin(a) * (r + 0.005)]); root.add(d); }
    }
    // sponge peeks between tiers as a ring of piped pearls
    for (let i = 0; i < 28; i++) { const a = (i / 28) * 6.28; const p = mesh(new THREE.SphereGeometry(0.045, 12, 10), new THREE.MeshPhysicalMaterial({ color: '#fffdf6', roughness: 0.25, clearcoat: 1 }), [Math.cos(a) * 1.0, 0.1, Math.sin(a) * 1.0]); root.add(p); }
    void sponge;
    const sprinkle = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.012, 0.05, 3, 6), new THREE.MeshStandardMaterial({ color: '#fff', roughness: 0.5 }), 80); const d = new THREE.Object3D(); const r2 = rng(5);
    const cols = ['#ff6b6b', '#ffd93d', '#6bcb77', '#4d96ff', '#c77dff']; for (let i = 0; i < 80; i++) { const a = r2() * 6.28, rr = 0.15 + Math.sqrt(r2()) * 0.5; d.position.set(Math.cos(a) * rr, 1.215, Math.sin(a) * rr); d.rotation.set(1.57, 0, r2() * 6); d.updateMatrix(); sprinkle.setMatrixAt(i, d.matrix); sprinkle.setColorAt(i, new THREE.Color(cols[i % 5])); } root.add(sprinkle);
    // candles with flames
    const flames: { s: THREE.Sprite; core: THREE.Mesh; on: boolean; smoke: THREE.Sprite }[] = [];
    const lightG = new THREE.PointLight('#ffb040', 0, 3, 2); lightG.position.set(0, 1.9, 0); root.add(lightG);
    const cm = [stripes('#ffd93d', '#ffffff'), stripes('#ff6b6b', '#ffffff'), stripes('#4d96ff', '#ffffff')];
    for (let i = 0; i < n; i++) {
      const a = n === 1 ? 0 : (i / n) * 6.28 - 1.57; const rad = n === 1 ? 0 : 0.34; const x = Math.cos(a) * rad, z = Math.sin(a) * rad;
      const cg = new THREE.Group(); cg.position.set(x, 1.2, z);
      cg.add(mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.42, 16), new THREE.MeshStandardMaterial({ map: cm[i % 3], roughness: 0.5 }), [0, 0.21, 0]), mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.05, 6), new THREE.MeshStandardMaterial({ color: '#222' }), [0, 0.445, 0]));
      const core = mesh(new THREE.SphereGeometry(0.026, 16, 12), new THREE.MeshBasicMaterial({ color: '#ffe9a6' }), [0, 0.5, 0]); core.scale.set(0.8, 1.7, 0.8); core.castShadow = false;
      const s = glowSprite('#ff9a2e', 0.28, 0.85); s.position.set(0, 0.5, 0);
      const smoke = glowSprite('#bbbbbb', 0.2, 0); smoke.position.set(0, 0.55, 0); smoke.material.blending = THREE.NormalBlending; cg.add(core, s, smoke); pickable(cg, `candle:${i}`); cg.userData.hintAnchor = i === 0 ? 'candle' : '';
      core.visible = !!o.lit; s.visible = !!o.lit; flames.push({ s, core, on: !!o.lit, smoke }); root.add(cg);
    }
    // glass dome
    const dome = new THREE.Group(); root.add(dome);
    const gl = new THREE.Mesh(new THREE.SphereGeometry(1.6, 64, 32, 0, 6.28, 0, Math.PI / 2), M.glass(0.16)); gl.scale.y = 1.15; gl.position.y = 0.07; dome.add(gl);
    dome.add(mesh(new THREE.TorusGeometry(1.6, 0.04, 12, 64), M.brass(), [0, 0.07, 0])); (dome.children[1] as THREE.Mesh).rotation.x = Math.PI / 2;
    const knob = mesh(new THREE.SphereGeometry(0.1, 24, 16), M.brass(), [0, 1.98, 0]); dome.add(knob); anchor(knob, 'dome'); pickable(dome, 'dome');
    dome.visible = o.dome !== false; if (!dome.visible) knob.userData.hintAnchor = '';
    shadowAll(root, true, true); gl.castShadow = false;
    const tmp = { t: 0 };
    return {
      root, camera: { fov: 28, pos: [0, 3.2, 6.8], target: [0, 1.0, 0] }, shadow: 3.5,
      update(dt, t) { tmp.t = t; let any = false; flames.forEach((f, i) => { if (f.on) { any = true; const q = 1 + Math.sin(t * 14 + i * 2) * 0.1; f.core.scale.set(0.8 * q, 1.7 * (1 + Math.sin(t * 11 + i) * 0.12), 0.8 * q); f.s.scale.setScalar(0.26 + Math.sin(t * 12 + i) * 0.03); } const m = f.smoke.material as THREE.SpriteMaterial; if (m.opacity > 0) { m.opacity = Math.max(0, m.opacity - dt * 0.5); f.smoke.position.y += dt * 0.35; } }); lightG.intensity = any ? 1.6 + Math.sin(t * 9) * 0.2 : lightG.intensity * 0.9; },
      async liftDome() { await ctx.tween(1.4, (k) => { dome.position.y = k * 4; dome.rotation.z = k * 0.5; }, ease.in); dome.visible = false; },
      async light() { flames.forEach((f) => { f.on = true; f.core.visible = true; f.s.visible = true; }); await ctx.wait(0.1); },
      async blow(i) { const f = flames[i]; if (!f || !f.on) return; f.on = false; f.core.visible = false; f.s.visible = false; const m = f.smoke.material as THREE.SpriteMaterial; m.opacity = 0.6; f.smoke.position.y = 0.55; },
    };
  };
}
