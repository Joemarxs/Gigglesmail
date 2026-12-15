import * as THREE from 'three';
import type { Ctx, Rig } from '../stage';
import { M, anchor, canvasTex, ease, mesh, pickable, rng, shadowAll, woodCanvas } from '../kit';

export const DOOR_HEX: Record<string, string> = { sage: '#7da58f', navy: '#27406e', rose: '#d98aa0', mustard: '#d9a62e', red: '#b8272d', teal: '#2c7f84' };
export interface DoorRig extends Rig { knock(): Promise<void>; open(): Promise<void> }

function sidingCanvas() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 1024; const g = c.getContext('2d')!; const r = rng(4);
  g.fillStyle = '#d9c8aa'; g.fillRect(0, 0, 512, 1024);
  for (let y = 0; y < 1024; y += 64) { const gr = g.createLinearGradient(0, y, 0, y + 64); gr.addColorStop(0, 'rgba(255,255,255,.55)'); gr.addColorStop(0.6, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(70,50,30,.45)'); g.fillStyle = gr; g.fillRect(0, y, 512, 64); }
  for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '90,70,50' : '255,255,255'},${0.02 + r() * 0.05})`; g.fillRect(r() * 512, r() * 1024, 1 + r() * 3, 1); }
  return c;
}
function plant(flower: string) {
  const g = new THREE.Group();
  const pot = mesh(new THREE.LatheGeometry([new THREE.Vector2(0.15, 0), new THREE.Vector2(0.21, 0.3), new THREE.Vector2(0.24, 0.32), new THREE.Vector2(0.24, 0.36), new THREE.Vector2(0.2, 0.36)], 32), new THREE.MeshStandardMaterial({ color: '#b5593a', roughness: 0.85 })); g.add(pot);
  const lm = new THREE.MeshStandardMaterial({ color: '#3f8a4f', roughness: 0.7 }); const r = rng(3);
  for (let i = 0; i < 16; i++) { const l = mesh(new THREE.SphereGeometry(0.11, 12, 8), lm); l.scale.set(1, 0.4, 1.8); const a = r() * 6.28; l.position.set(Math.cos(a) * 0.12, 0.45 + r() * 0.25, Math.sin(a) * 0.12); l.rotation.set(r(), a, r()); g.add(l); }
  for (let i = 0; i < 6; i++) { const f = mesh(new THREE.IcosahedronGeometry(0.06, 1), new THREE.MeshStandardMaterial({ color: flower, roughness: 0.6 })); const a = r() * 6.28; f.position.set(Math.cos(a) * 0.15, 0.62 + r() * 0.2, Math.sin(a) * 0.15); g.add(f); }
  return g;
}

export function makeDoor(o: { color?: string; open?: boolean } = {}) {
  return (ctx: Ctx): DoorRig => {
    const root = new THREE.Group(); const col = DOOR_HEX[o.color || 'sage'] || DOOR_HEX.sage;
    const DW = 1.2, DH = 2.3;
    const sid = canvasTex(sidingCanvas(), [1, 1]); const wall = new THREE.MeshStandardMaterial({ map: sid, roughness: 0.8, bumpMap: canvasTex(sidingCanvas(), [1, 1], false), bumpScale: 1.5 });
    const WW = 4.6, WH = 3.5, T = 0.22;
    root.add(mesh(new THREE.BoxGeometry((WW - DW) / 2, WH, T), wall, [-(DW / 2 + (WW - DW) / 4), WH / 2, 0]), mesh(new THREE.BoxGeometry((WW - DW) / 2, WH, T), wall, [DW / 2 + (WW - DW) / 4, WH / 2, 0]), mesh(new THREE.BoxGeometry(DW, WH - DH, T), wall, [0, DH + (WH - DH) / 2, 0]));
    const trim = M.paint('#fbf7ee', 0.5);
    root.add(mesh(new THREE.BoxGeometry(0.12, DH + 0.1, 0.3), trim, [-DW / 2 - 0.06, DH / 2 + 0.05, 0.04]), mesh(new THREE.BoxGeometry(0.12, DH + 0.1, 0.3), trim, [DW / 2 + 0.06, DH / 2 + 0.05, 0.04]), mesh(new THREE.BoxGeometry(DW + 0.36, 0.16, 0.34), trim, [0, DH + 0.1, 0.05]), mesh(new THREE.BoxGeometry(DW + 0.5, 0.06, 0.4), trim, [0, DH + 0.21, 0.06]));
    // room beyond
    const room = new THREE.Group(); root.add(room);
    const rm = new THREE.MeshStandardMaterial({ color: '#c9a37a', roughness: 0.9, side: THREE.BackSide }); const r = mesh(new THREE.BoxGeometry(2.4, 2.8, 2.6), rm, [0, 1.35, -1.4]); r.castShadow = false; room.add(r);
    const fl = mesh(new THREE.PlaneGeometry(2.3, 2.5), M.wood(woodCanvas({ base: '#9b6b3e', planks: 7, seed: 31, vertical: true }), [1, 1], 0.5, 0.5), [0, 0.02, -1.4]); fl.rotation.x = -Math.PI / 2; room.add(fl);
    const warm = new THREE.PointLight('#ffb766', 0, 6, 1.6); warm.position.set(0, 1.9, -0.7); root.add(warm);
    // step, plants, lantern
    root.add(mesh(new THREE.BoxGeometry(1.9, 0.14, 0.7), new THREE.MeshStandardMaterial({ color: '#a8a39a', roughness: 0.95 }), [0, 0.07, 0.5]), mesh(new THREE.BoxGeometry(1.5, 0.14, 0.4), new THREE.MeshStandardMaterial({ color: '#b3aea5', roughness: 0.95 }), [0, 0.0, 0.85]));
    const p1 = plant('#f06f9a'); p1.position.set(-1.25, 0, 0.55); const p2 = plant('#f5c542'); p2.position.set(1.25, 0, 0.55); root.add(p1, p2);
    const lamp = new THREE.Group(); lamp.position.set(1.45, 2.0, 0.2); lamp.add(mesh(new THREE.CylinderGeometry(0.1, 0.14, 0.26, 6), M.iron('#222')), mesh(new THREE.CylinderGeometry(0.085, 0.115, 0.22, 6), new THREE.MeshStandardMaterial({ color: '#ffe3a0', emissive: '#ffcf70', emissiveIntensity: 1.6 }))); root.add(lamp);
    const ll = new THREE.PointLight('#ffcf70', 1.4, 3.5, 2); ll.position.set(1.45, 2.0, 0.5); root.add(ll);
    // the door on its hinge
    const hinge = new THREE.Group(); hinge.position.set(-DW / 2, 0, 0.02); root.add(hinge);
    const doorM = M.paint(col, 0.38); const dm = mesh(new THREE.BoxGeometry(DW, DH, 0.1), doorM, [DW / 2, DH / 2, 0]); hinge.add(dm);
    const raised = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(col).offsetHSL(0, 0, 0.03), roughness: 0.36, clearcoat: 0.55 });
    for (const [x, y, w, h] of [[0.32, 0.62, 0.38, 0.8], [0.88, 0.62, 0.38, 0.8], [0.32, 1.62, 0.38, 0.62], [0.88, 1.62, 0.38, 0.62]] as const) {
      hinge.add(mesh(new THREE.BoxGeometry(w, h, 0.035), raised, [x, y, 0.06]));
      hinge.add(mesh(new THREE.BoxGeometry(w - 0.12, h - 0.12, 0.02), doorM, [x, y, 0.082]));
    }
    const brass = M.brass();
    const knobP = mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.02, 24), brass, [DW - 0.14, 1.08, 0.085]); knobP.rotation.x = Math.PI / 2; hinge.add(knobP);
    hinge.add(mesh(new THREE.SphereGeometry(0.052, 24, 16), brass, [DW - 0.14, 1.08, 0.14]));
    const slot = mesh(new THREE.BoxGeometry(0.36, 0.09, 0.02), brass, [DW / 2, 1.3, 0.085]); hinge.add(slot); hinge.add(mesh(new THREE.BoxGeometry(0.3, 0.02, 0.022), new THREE.MeshStandardMaterial({ color: '#111' }), [DW / 2, 1.3, 0.09]));
    const num = mesh(new THREE.BoxGeometry(0.16, 0.12, 0.012), brass, [DW / 2, 1.82, 0.09]); hinge.add(num);
    // knocker: plate + ring that swings
    const kn = new THREE.Group(); kn.position.set(DW / 2, 1.62, 0.09); hinge.add(kn);
    kn.add(mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.02, 24), brass)); (kn.children[0] as THREE.Mesh).rotation.x = Math.PI / 2;
    const ringP = new THREE.Group(); ringP.position.set(0, 0.08, 0.03); const ring = mesh(new THREE.TorusGeometry(0.09, 0.014, 12, 40), brass); ring.position.y = -0.09; ringP.add(ring); kn.add(ringP);
    const strike = mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.02, 16), brass, [0, -0.1, 0.02]); strike.rotation.x = Math.PI / 2; kn.add(strike);
    anchor(kn, 'door'); pickable(hinge, 'door');
    shadowAll(root);
    const OPEN = 1.7;
    if (o.open) { hinge.rotation.y = OPEN; warm.intensity = 2.2; }
    return {
      root, camera: { fov: 32, pos: [0, 1.9, 8.4], target: [0, 1.7, 0] }, shadow: 4.5,
      async knock() { for (let i = 0; i < 3; i++) { await ctx.tween(0.12, (k) => { ringP.rotation.x = -0.7 * k; }, ease.out); await ctx.tween(0.14, (k) => { ringP.rotation.x = -0.7 * (1 - k); }, ease.in); await ctx.wait(0.16); } },
      async open() { await ctx.tween(1.8, (k) => { hinge.rotation.y = OPEN * k; warm.intensity = 2.4 * k; }, ease.inOut); },
    };
  };
}
