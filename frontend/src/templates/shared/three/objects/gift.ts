import * as THREE from 'three';
import type { Ctx, Rig } from '../stage';
import { M, anchor, canvasTex, ease, label, mesh, paperCanvas, pickable, shadowAll } from '../kit';

export const BOX_COLORS: Record<string, string> = { rose: '#e58aa3', navy: '#26407a', mint: '#8fd3b6', lilac: '#b9a3e3', kraft: '#b88a56', red: '#c8262e' };
export const RIBBON_COLORS: Record<string, string> = { gold: '#e2b84a', white: '#f6f2ea', red: '#c8262e', pink: '#f2a3bd', green: '#2f7d4e' };
export interface GiftRig extends Rig { untie(): Promise<void> }

export function makeGift(o: { box?: string; ribbon?: string; tag?: string; open?: boolean } = {}) {
  return (ctx: Ctx): GiftRig => {
    const root = new THREE.Group(); const boxC = BOX_COLORS[o.box || 'rose'] || BOX_COLORS.rose; const ribC = RIBBON_COLORS[o.ribbon || 'gold'] || RIBBON_COLORS.gold;
    const paper = new THREE.MeshPhysicalMaterial({ map: canvasTex(paperCanvas(boxC), [2, 2]), roughness: 0.55, clearcoat: 0.25, clearcoatRoughness: 0.5 });
    const rib = M.satin(ribC); const W = 1.2, H = 0.85;
    const body = new THREE.Group(); root.add(body);
    body.add(mesh(new THREE.BoxGeometry(W, H, W), paper, [0, H / 2, 0]));
    body.add(mesh(new THREE.BoxGeometry(0.2, H + 0.004, W + 0.01), rib, [0, H / 2, 0]), mesh(new THREE.BoxGeometry(W + 0.01, H + 0.004, 0.2), rib, [0, H / 2, 0]));
    const hole = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.2, W - 0.2), new THREE.MeshStandardMaterial({ color: '#2a1420', roughness: 1 })); hole.rotation.x = -Math.PI / 2; hole.position.y = H + 0.001; body.add(hole);
    const lid = new THREE.Group(); lid.position.y = H; root.add(lid);
    lid.add(mesh(new THREE.BoxGeometry(W + 0.1, 0.24, W + 0.1), paper, [0, 0.12, 0]));
    lid.add(mesh(new THREE.BoxGeometry(0.22, 0.246, W + 0.11), rib, [0, 0.12, 0]), mesh(new THREE.BoxGeometry(W + 0.11, 0.246, 0.22), rib, [0, 0.12, 0]));
    // bow
    const bow = new THREE.Group(); bow.position.y = 0.26; lid.add(bow);
    for (let i = 0; i < 4; i++) {
      const loop = mesh(new THREE.TorusGeometry(0.17, 0.06, 16, 40), rib); loop.scale.set(1, 1.5, 0.6);
      const piv = new THREE.Group(); loop.position.set(0, 0.12, 0.2); loop.rotation.x = 0.55; piv.rotation.y = (i / 4) * Math.PI * 2 + 0.4; piv.add(loop); bow.add(piv);
    }
    bow.add(mesh(new THREE.SphereGeometry(0.1, 24, 16), rib, [0, 0.08, 0]));
    for (const s of [-1, 1]) { const t = mesh(new THREE.BoxGeometry(0.13, 0.012, 0.5), rib, [s * 0.14, 0.03, 0.3]); t.rotation.set(0.2, s * 0.55, s * 0.2); bow.add(t); }
    anchor(bow, 'bow'); pickable(bow, 'bow');
    // gift tag on a string
    const tag = new THREE.Group(); tag.position.set(0.42, 0.45, W / 2 + 0.012); tag.rotation.z = -0.1; body.add(tag);
    tag.add(mesh(new THREE.BoxGeometry(0.46, 0.3, 0.012), new THREE.MeshStandardMaterial({ map: label(o.tag || 'To you, with love', 512, 340, { size: 70 }), roughness: 0.8 })));
    const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0.1, 0.3, 0.2), new THREE.Vector3(0.28, 0.2, 0.62), new THREE.Vector3(0.42, 0.72, W / 2 + 0.03)]);
    root.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.006, 6), new THREE.MeshStandardMaterial({ color: '#d9c8a0' })));
    // coupons fan out of the open box
    const cs = ['#ffd1dc', '#fff0b8', '#c9f0dc', '#d9d2ff']; const coupons: THREE.Mesh[] = [];
    cs.forEach((c, i) => { const m = mesh(new THREE.BoxGeometry(0.6, 0.38, 0.012), new THREE.MeshStandardMaterial({ map: label(['Hug', 'Dinner', 'Movie night', 'Breakfast'][i], 400, 250, { bg: c, size: 56, fg: '#5a3040' }), roughness: 0.8 }), [0, H + 0.02, 0]); m.visible = false; m.scale.setScalar(0.3); root.add(m); coupons.push(m); });
    shadowAll(root);
    const ang = [0.5, 0.18, -0.18, -0.5];
    if (o.open) { bow.visible = false; lid.position.set(1.05, H + 0.35, -0.3); lid.rotation.set(-0.3, 0.2, 0.5); coupons.forEach((m, i) => { m.visible = true; m.scale.setScalar(1); m.position.set(Math.sin(ang[i]) * 0.5 - 0.1, H + 0.75, 0.1 + i * 0.02); m.rotation.z = -ang[i]; }); }
    return {
      root, camera: { fov: 28, pos: [0, 3.2, 5.8], target: [0, 0.9, 0] }, shadow: 3,
      update(_dt, t) { coupons.forEach((m, i) => { if (m.visible && m.scale.x > 0.99) m.position.y = H + 0.75 + Math.sin(t * 1.4 + i) * 0.03; }); },
      async untie() {
        await ctx.tween(0.9, (k) => { bow.scale.setScalar(1 - k); bow.position.y = 0.26 + k * 0.5; bow.rotation.y = k * 2; }, ease.in); bow.visible = false;
        await ctx.tween(1.1, (k) => { lid.position.set(k * 1.05, H + k * 0.35, -k * 0.3); lid.rotation.set(-0.3 * k, 0.2 * k, 0.5 * k); }, ease.out);
        coupons.forEach((m) => (m.visible = true));
        await ctx.tween(1.2, (k) => coupons.forEach((m, i) => { m.scale.setScalar(0.3 + 0.7 * k); m.position.set(Math.sin(ang[i]) * 0.5 * k - 0.1 * k, H + 0.02 + k * 0.73, 0.1 + i * 0.02); m.rotation.z = -ang[i] * k; }), ease.back);
      },
    };
  };
}
