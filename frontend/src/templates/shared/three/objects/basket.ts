import * as THREE from 'three';
import type { Ctx, Rig } from '../stage';
import { M, anchor, canvasTex, checkSprite, ease, mesh, pickable, rng, shadowAll } from '../kit';

export const CLOTH: Record<string, [string, string]> = { red: ['#d9534f', '#ffffff'], blue: ['#4f7fc4', '#ffffff'], pink: ['#e58ba3', '#ffffff'], green: ['#5e9e6e', '#ffffff'] };
export interface BasketRig extends Rig { open(): Promise<void>; markRead(i: number): void }

function weaveCanvas() {
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d')!; const r = rng(8);
  g.fillStyle = '#6b4520'; g.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const px = x * 32, py = y * 32, hor = (x + y) % 2 === 0; const t = 0.85 + r() * 0.3;
    const gr = hor ? g.createLinearGradient(0, py, 0, py + 32) : g.createLinearGradient(px, 0, px + 32, 0);
    gr.addColorStop(0, `rgb(${196 * t},${148 * t},${84 * t})`); gr.addColorStop(0.5, `rgb(${222 * t},${176 * t},${108 * t})`); gr.addColorStop(1, `rgb(${150 * t},${106 * t},${56 * t})`);
    g.fillStyle = gr; g.fillRect(px + 1, py + 1, 30, 30);
    g.strokeStyle = 'rgba(70,40,12,.25)'; g.lineWidth = 1; for (let k = 0; k < 4; k++) { g.beginPath(); if (hor) { g.moveTo(px + 1, py + 6 + k * 7); g.lineTo(px + 31, py + 6 + k * 7); } else { g.moveTo(px + 6 + k * 7, py + 1); g.lineTo(px + 6 + k * 7, py + 31); } g.stroke(); }
  }
  return c;
}
function ginghamCanvas(a: string, b: string) {
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d')!; g.fillStyle = b; g.fillRect(0, 0, 512, 512);
  g.fillStyle = a + 'bb'; for (let i = 0; i < 8; i++) { g.fillRect(i * 64, 0, 32, 512); g.fillRect(0, i * 64, 512, 32); }
  const r = rng(2); for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(0,0,0,${r() * 0.05})`; g.fillRect(r() * 512, r() * 512, 2, 1); }
  return c;
}

function treat(kind: string) {
  const g = new THREE.Group();
  if (kind === 'bread') { const b = mesh(new THREE.CapsuleGeometry(0.16, 0.5, 12, 24), new THREE.MeshStandardMaterial({ color: '#c88a45', roughness: 0.8 })); b.rotation.z = Math.PI / 2; b.scale.set(1, 1, 0.75); g.add(b); for (let i = 0; i < 4; i++) { const s = mesh(new THREE.BoxGeometry(0.02, 0.13, 0.16), new THREE.MeshStandardMaterial({ color: '#f1d199', roughness: 0.9 }), [-0.18 + i * 0.12, 0.1, 0.07]); s.rotation.z = 0.5; g.add(s); } }
  if (kind === 'apple') { const a = mesh(new THREE.SphereGeometry(0.2, 32, 24), new THREE.MeshPhysicalMaterial({ color: '#c92d2d', roughness: 0.3, clearcoat: 0.8 })); a.scale.set(1.05, 0.93, 1.05); g.add(a); g.add(mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.1, 8), new THREE.MeshStandardMaterial({ color: '#4a2f18' }), [0, 0.2, 0])); const l = mesh(new THREE.SphereGeometry(0.06, 12, 8), new THREE.MeshStandardMaterial({ color: '#3d8a4a' }), [0.07, 0.22, 0]); l.scale.set(1.6, 0.3, 0.9); g.add(l); }
  if (kind === 'jam') { g.add(mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.3, 32), new THREE.MeshPhysicalMaterial({ color: '#9b1d3a', roughness: 0.15, clearcoat: 1, transparent: true, opacity: 0.92 }), [0, 0.15, 0])); g.add(mesh(new THREE.CylinderGeometry(0.155, 0.155, 0.06, 32), new THREE.MeshStandardMaterial({ color: '#f2eadb', roughness: 0.6 }), [0, 0.33, 0])); g.add(mesh(new THREE.CylinderGeometry(0.152, 0.152, 0.045, 32), new THREE.MeshStandardMaterial({ color: '#d8503f', roughness: 0.5 }), [0, 0.38, 0])); g.add(mesh(new THREE.CylinderGeometry(0.152, 0.152, 0.12, 32), new THREE.MeshStandardMaterial({ color: '#f3ead0', roughness: 0.8 }), [0, 0.16, 0.0])); g.children[g.children.length - 1].scale.set(1.01, 1, 1.01); }
  if (kind === 'flowers') { const lm = new THREE.MeshStandardMaterial({ color: '#4f8f4f', roughness: 0.7 }); for (let i = 0; i < 7; i++) { const a = (i / 7) * 6.28; const st = mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.4, 6), lm, [Math.cos(a) * 0.04, 0.2, Math.sin(a) * 0.04]); st.rotation.set(Math.sin(a) * 0.25, 0, -Math.cos(a) * 0.25); g.add(st); const f = mesh(new THREE.IcosahedronGeometry(0.06, 1), new THREE.MeshStandardMaterial({ color: ['#f06f9a', '#ffd34d', '#ffffff', '#c58cf0'][i % 4], roughness: 0.6 }), [Math.cos(a) * 0.1, 0.4 + (i % 2) * 0.03, Math.sin(a) * 0.1]); g.add(f); } }
  if (kind === 'cake') { const cup = mesh(new THREE.CylinderGeometry(0.17, 0.12, 0.17, 24, 1, true), new THREE.MeshStandardMaterial({ color: '#f3a6bd', roughness: 0.7, side: THREE.DoubleSide }), [0, 0.085, 0]); g.add(cup); g.add(mesh(new THREE.SphereGeometry(0.17, 24, 16, 0, 6.28, 0, 1.4), new THREE.MeshStandardMaterial({ color: '#f7d7e3', roughness: 0.45 }), [0, 0.15, 0])); g.add(mesh(new THREE.SphereGeometry(0.04, 16, 12), new THREE.MeshPhysicalMaterial({ color: '#c8102e', roughness: 0.2, clearcoat: 1 }), [0, 0.35, 0])); }
  if (kind === 'tea') { const cup = mesh(new THREE.LatheGeometry([new THREE.Vector2(0.001, 0), new THREE.Vector2(0.09, 0.01), new THREE.Vector2(0.15, 0.1), new THREE.Vector2(0.17, 0.2), new THREE.Vector2(0.165, 0.2), new THREE.Vector2(0.14, 0.1), new THREE.Vector2(0.001, 0.03)], 40), new THREE.MeshPhysicalMaterial({ color: '#fffdf8', roughness: 0.15, clearcoat: 1, side: THREE.DoubleSide })); g.add(cup); g.add(mesh(new THREE.TorusGeometry(0.06, 0.012, 10, 20, Math.PI * 1.4), new THREE.MeshPhysicalMaterial({ color: '#fffdf8', roughness: 0.15, clearcoat: 1 }), [0.17, 0.12, 0])); g.add(mesh(new THREE.CircleGeometry(0.155, 32), new THREE.MeshStandardMaterial({ color: '#8a4b1e', roughness: 0.2 }), [0, 0.185, 0])); (g.children[g.children.length - 1] as THREE.Mesh).rotation.x = -Math.PI / 2; g.add(mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.012, 32), new THREE.MeshPhysicalMaterial({ color: '#fffdf8', roughness: 0.15, clearcoat: 1 }), [0, 0.0, 0])); }
  return g;
}

export function makeBasket(o: { cloth?: string; items?: string[]; open?: boolean } = {}) {
  return (ctx: Ctx): BasketRig => {
    const root = new THREE.Group(); const [ca, cb] = CLOTH[o.cloth || 'red'] || CLOTH.red;
    const cloth = mesh(new THREE.PlaneGeometry(5, 4), new THREE.MeshStandardMaterial({ map: canvasTex(ginghamCanvas(ca, cb), [2.4, 2]), roughness: 0.95 })); cloth.rotation.x = -Math.PI / 2; cloth.position.y = 0.005; cloth.castShadow = false; root.add(cloth);
    const weave = canvasTex(weaveCanvas(), [4, 1]); const wm = new THREE.MeshStandardMaterial({ map: weave, bumpMap: canvasTex(weaveCanvas(), [4, 1], false), bumpScale: 2.2, roughness: 0.85, side: THREE.DoubleSide });
    const B = new THREE.Group(); B.scale.x = 1.4; root.add(B);
    B.add(mesh(new THREE.LatheGeometry([new THREE.Vector2(0.62, 0), new THREE.Vector2(0.8, 0.3), new THREE.Vector2(0.9, 0.62), new THREE.Vector2(0.92, 0.7)], 64), wm));
    const bottom = mesh(new THREE.CircleGeometry(0.64, 48), wm); bottom.rotation.x = -Math.PI / 2; bottom.position.y = 0.02; B.add(bottom);
    const rimM = new THREE.MeshStandardMaterial({ color: '#b9803f', roughness: 0.7 }); const rim = mesh(new THREE.TorusGeometry(0.92, 0.05, 12, 64), rimM); rim.rotation.x = Math.PI / 2; rim.position.y = 0.7; B.add(rim);
    const inner = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.62, 0.66, 48, 1, true), new THREE.MeshStandardMaterial({ color: '#4a2d12', roughness: 1, side: THREE.BackSide })); inner.position.y = 0.36; B.add(inner);
    const liner = new THREE.Mesh(new THREE.CircleGeometry(0.88, 48), new THREE.MeshStandardMaterial({ map: canvasTex(ginghamCanvas(ca, cb), [1.5, 1.5]), roughness: 0.95 })); liner.rotation.x = -Math.PI / 2; liner.position.y = 0.66; B.add(liner);
    // two lids hinged at the front and back rim
    const lids: THREE.Group[] = [];
    for (const s of [1, -1]) {
      const piv = new THREE.Group(); piv.position.set(s * 0.9, 0.74, 0); B.add(piv);
      const half = mesh(new THREE.CylinderGeometry(0.93, 0.93, 0.05, 48, 1, false, s > 0 ? 0 : Math.PI, Math.PI), wm); half.position.set(-s * 0.9, 0.025, 0); piv.add(half); lids.push(piv);
    }
    // handle
    const handle = mesh(new THREE.TorusGeometry(0.88, 0.038, 12, 64, Math.PI), new THREE.MeshStandardMaterial({ color: '#8a5a2a', roughness: 0.7 })); handle.rotation.y = Math.PI / 2; handle.position.y = 0.72; B.add(handle);
    // leather strap + buckle
    const strap = new THREE.Group(); strap.position.set(0, 0.8, 0.0); root.add(strap); strap.scale.x = 1;
    strap.add(mesh(new THREE.BoxGeometry(0.11, 0.015, 1.95), new THREE.MeshStandardMaterial({ color: '#4a2a14', roughness: 0.55 }), [0, 0.01, 0]));
    const buckle = mesh(new THREE.TorusGeometry(0.075, 0.012, 8, 4), M.brass(), [0, 0.03, 0.2]); buckle.rotation.x = Math.PI / 2; buckle.rotation.z = Math.PI / 4; strap.add(buckle);
    anchor(strap, 'basket'); pickable(strap, 'basket'); pickable(B, 'basket');
    // treats rise from the basket when it opens
    const kinds = (o.items || ['bread', 'apple', 'jam', 'flowers', 'cake']).slice(0, 6);
    const slots: [number, number, number][] = [[-0.85, 1.25, 0.2], [-0.2, 1.5, 0.4], [0.45, 1.3, 0.35], [1.0, 1.45, 0.1], [0.1, 1.2, -0.3], [-0.6, 1.1, -0.2]];
    const treats = kinds.map((k, i) => { const t = treat(k); t.position.set(slots[i][0], 0.7, slots[i][2]); t.scale.setScalar(0.01); t.visible = false; t.userData.slot = slots[i]; pickable(t, `treat:${i}`); shadowAll(t); const ck = checkSprite(); ck.position.set(0, 0.55, 0); ck.visible = false; ck.name = 'check'; t.add(ck); root.add(t); return t; });
    shadowAll(root); root.rotation.y = -0.2;
    const place = (k: number) => treats.forEach((t) => { const s = t.userData.slot as number[]; t.visible = k > 0.01; t.scale.setScalar(Math.max(k, 0.01) * 1.25); t.position.set(s[0] * k, 0.7 + (s[1] - 0.7) * k, s[2] * k); });
    if (o.open) { lids[0].rotation.z = -2.1; lids[1].rotation.z = 2.1; place(1); }
    return {
      root, camera: { fov: 30, pos: [0, 3.4, 6.2], target: [0, 0.8, 0] }, shadow: 3.5,
      update(_dt, t) { treats.forEach((m, i) => { if (m.visible) m.rotation.y = Math.sin(t * 0.8 + i) * 0.4; }); },
      markRead(i) { const ck = treats[i]?.getObjectByName('check'); if (ck) ck.visible = true; },
      async open() {
        await ctx.tween(1.0, (k) => { strap.scale.setScalar(1 - k * 0.99); strap.position.y = 0.8 - k * 0.1; }, ease.in); strap.visible = false;
        await ctx.tween(1.3, (k) => { lids[0].rotation.z = -2.1 * k; lids[1].rotation.z = 2.1 * k; }, ease.out);
        await ctx.tween(1.4, (k) => place(k), ease.back);
      },
    };
  };
}
