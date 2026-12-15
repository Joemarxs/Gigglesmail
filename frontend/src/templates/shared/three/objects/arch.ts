import * as THREE from 'three';
import type { Ctx, Rig } from '../stage';
import { M, anchor, canvasTex, ease, glowSprite, mesh, pickable, rng, shadowAll, woodCanvas } from '../kit';

export const BLOOM3: Record<string, string[]> = { blush: ['#f4a9bd', '#fbd3dd', '#e57b99', '#ffffff'], ivory: ['#fff4de', '#f1deb2', '#e0bb6a', '#ffffff'], lilac: ['#c7b4ee', '#e6dcfa', '#9d83d9', '#ffffff'], sunset: ['#f6a97c', '#ffd2ae', '#e47a52', '#fff1e0'] };
export interface ArchRig extends Rig { open(): Promise<void> }

function vista() { const c = document.createElement('canvas'); c.width = 512; c.height = 768; const g = c.getContext('2d')!; const sk = g.createLinearGradient(0, 0, 0, 768); sk.addColorStop(0, '#ffe9b8'); sk.addColorStop(0.5, '#ffd8c0'); sk.addColorStop(1, '#bfe0a0'); g.fillStyle = sk; g.fillRect(0, 0, 512, 768);
  const r = rng(6); for (let i = 0; i < 14; i++) { g.fillStyle = `rgba(${60 + r() * 30},${120 + r() * 40},${70 + r() * 30},${0.35 + r() * 0.3})`; g.beginPath(); g.ellipse(r() * 512, 470 + r() * 80, 50 + r() * 70, 90 + r() * 90, 0, 0, 6.28); g.fill(); }
  g.fillStyle = '#9fcf84'; g.fillRect(0, 560, 512, 208); g.fillStyle = '#efe3c8'; g.beginPath(); g.moveTo(210, 768); g.lineTo(300, 768); g.lineTo(272, 560); g.lineTo(238, 560); g.fill();
  const sun = g.createRadialGradient(256, 380, 0, 256, 380, 300); sun.addColorStop(0, 'rgba(255,245,200,.9)'); sun.addColorStop(1, 'rgba(255,245,200,0)'); g.fillStyle = sun; g.fillRect(0, 0, 512, 768); g.globalCompositeOperation = 'destination-in'; const m = g.createRadialGradient(256, 400, 60, 256, 400, 330); m.addColorStop(0, '#000'); m.addColorStop(0.55, '#000'); m.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = m; g.fillRect(0, 0, 512, 768); return canvasTex(c); }
function fade() { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d')!; const r = g.createRadialGradient(64, 64, 20, 64, 64, 64); r.addColorStop(0, '#fff'); r.addColorStop(0.6, '#fff'); r.addColorStop(1, '#000'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); }

export function makeArch(o: { bloom?: string; open?: boolean } = {}) {
  return (ctx: Ctx): ArchRig => {
    const root = new THREE.Group(); const cols = BLOOM3[o.bloom || 'blush'] || BLOOM3.blush;
    const white = M.wood(woodCanvas({ base: '#f4efe6', planks: 2, grain: 0.7, vary: 0.04, seed: 61, seam: 0.2 }), [1, 2], 0.6, 0.6);
    const AW = 1.5, AH = 2.7;
    root.add(mesh(new THREE.BoxGeometry(0.22, AH, 0.22), white, [-AW, AH / 2, 0]), mesh(new THREE.BoxGeometry(0.22, AH, 0.22), white, [AW, AH / 2, 0]));
    const arc = mesh(new THREE.TorusGeometry(AW, 0.12, 16, 64, Math.PI), white, [0, AH, 0]); root.add(arc);
    const vis = mesh(new THREE.PlaneGeometry(AW * 2.2, 4.6), new THREE.MeshBasicMaterial({ map: vista(), transparent: true }), [0, 2.3, -1.6]); vis.castShadow = false; root.add(vis);
    const lawn = mesh(new THREE.CircleGeometry(4.2, 48), new THREE.MeshStandardMaterial({ color: '#7fb36a', roughness: 1, transparent: true, alphaMap: fade() }), [0, 0.001, 0.3]); lawn.rotation.x = -Math.PI / 2; lawn.castShadow = false; root.add(lawn);
    for (let i = 0; i < 5; i++) { const s = mesh(new THREE.CylinderGeometry(0.26, 0.28, 0.04, 20), new THREE.MeshStandardMaterial({ color: '#d9d2c0', roughness: 0.95 }), [Math.sin(i) * 0.1, 0.03, 1.8 - i * 0.55]); root.add(s); }
    const sunGlow = glowSprite('#fff0b0', 4.5, 0.55); sunGlow.position.set(0, 2.0, -1.4); root.add(sunGlow);
    // gates
    const gates: THREE.Group[] = [];
    for (const s of [-1, 1]) {
      const piv = new THREE.Group(); piv.position.set(s * (AW - 0.11), 0, 0.02); root.add(piv); const gw = AW - 0.14;
      const fr = (w: number, h: number, x: number, y: number) => piv.add(mesh(new THREE.BoxGeometry(w, h, 0.07), white, [-s * x, y, 0]));
      fr(0.08, 2.35, 0.04, 1.3); fr(0.08, 2.35, gw, 1.3); fr(gw, 0.08, gw / 2, 0.16); fr(gw, 0.08, gw / 2, 2.4); fr(gw, 0.06, gw / 2, 1.28);
      for (let i = 1; i < 6; i++) fr(0.03, 2.2, (gw / 6) * i, 1.3);
      const arc2 = mesh(new THREE.TorusGeometry(gw / 2 + 0.02, 0.04, 8, 24, Math.PI / 2), white, [-s * (s > 0 ? 0 : 0), 2.4, 0]); arc2.visible = false; piv.add(arc2);
      gates.push(piv);
    }
    const latch = mesh(new THREE.BoxGeometry(0.16, 0.1, 0.06), M.brass(), [0.02, 1.2, 0.07]); gates[0].add(latch); anchor(latch, 'gate'); pickable(gates[0], 'gate'); pickable(gates[1], 'gate');
    gates[0].add(mesh(new THREE.TorusGeometry(0.05, 0.012, 8, 16), M.brass(), [0, 1.14, 0.08]));
    // flowers and leaves along the arch and posts
    const r = rng(12); const leaf = new THREE.MeshStandardMaterial({ color: '#4d8a58', roughness: 0.8 }); const bl = cols.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.55 }));
    const spot = (x: number, y: number, rr: number) => { const g = new THREE.Group(); g.position.set(x, y, 0.05 + r() * 0.1); for (let i = 0; i < 3; i++) { const l = mesh(new THREE.SphereGeometry(0.11, 10, 8), leaf); l.scale.set(1.6, 0.35, 1); l.position.set((r() - 0.5) * 0.3, (r() - 0.5) * 0.2, -0.02); l.rotation.z = r() * 3; g.add(l); } for (let i = 0; i < 4; i++) { const f = mesh(new THREE.IcosahedronGeometry(rr * (0.8 + r() * 0.5), 1), bl[Math.floor(r() * 4)]); f.position.set((r() - 0.5) * 0.28, (r() - 0.5) * 0.24, 0.05 + r() * 0.08); g.add(f); } root.add(g); };
    for (let i = 0; i < 26; i++) { const a = (i / 25) * Math.PI; spot(Math.cos(a) * AW, AH + Math.sin(a) * AW, 0.075); }
    for (const s of [-1, 1]) for (let i = 0; i < 9; i++) spot(s * AW + (r() - 0.5) * 0.1, 0.4 + i * 0.28, 0.065);
    for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const f = mesh(new THREE.IcosahedronGeometry(0.1, 1), bl[i % 4]); f.position.set(s * (AW + 0.3) + (r() - 0.5) * 0.3, 0.14 + (r() * 0.2), 0.2 + r() * 0.3); root.add(f); }
    shadowAll(root); vis.castShadow = false; lawn.castShadow = false;
    const OPEN = 1.75; if (o.open) { gates[0].rotation.y = -OPEN * -1; gates[1].rotation.y = OPEN * -1; }
    return {
      root, camera: { fov: 32, pos: [0, 2.3, 9.8], target: [0, 1.85, 0] }, shadow: 5,
      async open() { await ctx.tween(1.8, (k) => { gates[0].rotation.y = OPEN * k; gates[1].rotation.y = -OPEN * k; }, ease.inOut); },
    };
  };
}
