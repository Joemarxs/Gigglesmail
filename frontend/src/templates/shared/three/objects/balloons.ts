import * as THREE from 'three';
import type { Ctx, Rig } from '../stage';
import { M, anchor, ease, mesh, pickable, shadowAll } from '../kit';

export const SETS3: Record<string, string[]> = {
  rainbow: ['#ff4d4d', '#ffd23d', '#3fc46b', '#3a8bff', '#b86bff', '#ff8f4a'],
  pastel: ['#f7a8bd', '#ffd99a', '#a8e0c2', '#a9c2f5', '#d2b6f0', '#ffc2a6'],
  pinkgold: ['#f06fa0', '#e2b84a', '#ff9fc2', '#c9962c', '#ff7fb0', '#f0d078'],
  bluesilver: ['#3a8bff', '#c3cfe2', '#6aa6ff', '#9aa8bf', '#2564d0', '#e1e8f4'],
};
export interface BalloonRig extends Rig { release(): Promise<void>; pop(i: number): Promise<void> }
const SKY: [number, number, number][] = [[-1.8, 5.6, 0], [1.7, 6.3, -0.3], [-0.2, 4.4, 0.4], [2.5, 4.7, 0.2], [-2.5, 3.5, -0.2], [1.2, 3.1, 0.5]];

export function makeBalloons(o: { colours?: string; count?: number; free?: boolean } = {}) {
  return (ctx: Ctx): BalloonRig => {
    const root = new THREE.Group(); const cols = SETS3[o.colours || 'rainbow'] || SETS3.rainbow; const n = Math.min(6, o.count ?? 5);
    const egg = new THREE.LatheGeometry(Array.from({ length: 21 }, (_, i) => { const a = (i / 20) * Math.PI; return new THREE.Vector2(Math.sin(a) * 0.5 * (1 - 0.12 * Math.cos(a)), -Math.cos(a) * 0.62 + 0.62); }), 40);
    const anchorPt = new THREE.Vector3(0, 0.95, 0);
    const gift = new THREE.Group(); root.add(gift);
    gift.add(mesh(new THREE.BoxGeometry(1.1, 0.8, 1.1), M.paint('#e58aa3', 0.5), [0, 0.4, 0]), mesh(new THREE.BoxGeometry(0.18, 0.804, 1.104), M.satin('#f5d36a'), [0, 0.4, 0]), mesh(new THREE.BoxGeometry(1.104, 0.804, 0.18), M.satin('#f5d36a'), [0, 0.4, 0]));
    for (let i = 0; i < 2; i++) { const l = mesh(new THREE.TorusGeometry(0.13, 0.04, 12, 28), M.satin('#f5d36a')); l.scale.set(1, 1.4, 0.6); l.position.set((i ? 1 : -1) * 0.14, 0.92, 0); l.rotation.z = (i ? -1 : 1) * 0.6; gift.add(l); }
    gift.add(mesh(new THREE.SphereGeometry(0.08, 16, 12), M.satin('#f5d36a'), [0, 0.88, 0]));
    anchor(gift, 'gift'); pickable(gift, 'gift');
    type B = { g: THREE.Group; line: THREE.Line; alive: boolean; home: THREE.Vector3; sky: THREE.Vector3; cur: THREE.Vector3 };
    const bs: B[] = Array.from({ length: n }, (_, i) => {
      const g = new THREE.Group(); const m = M.latex(cols[i % cols.length]);
      const body = mesh(egg, m); g.add(body); const knot = mesh(new THREE.ConeGeometry(0.05, 0.09, 12), m, [0, 0.0, 0]); knot.rotation.x = Math.PI; g.add(knot);
      const hl = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 10), new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: 0.55 })); hl.scale.set(0.6, 1.3, 0.4); hl.position.set(-0.2, 0.85, 0.3); g.add(hl);
      g.position.set(0, 0, 0); pickable(g, `balloon:${i}`);
      const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(Array.from({ length: 15 }, () => new THREE.Vector3())), new THREE.LineBasicMaterial({ color: '#7a6a9a' })); root.add(g, line);
      const home = new THREE.Vector3((i - (n - 1) / 2) * 0.2, 2.0 + (i % 2) * 0.12, (i % 3) * 0.06); const sky = new THREE.Vector3(...SKY[i]);
      return { g, line, alive: true, home, sky, cur: (o.free ? sky : home).clone() };
    });
    shadowAll(root); bs.forEach((b) => { b.line.castShadow = false; b.line.frustumCulled = false; b.g.traverse((m) => { m.castShadow = false; }); });
    let free = !!o.free; let pull = o.free ? 1 : 0;
    return {
      root, camera: { fov: 40, pos: [0, 3.6, 13.5], target: [0, 3.5, 0] }, shadow: 6,
      update(_dt, t) {
        bs.forEach((b, i) => {
          if (!b.alive) return; b.cur.lerpVectors(b.home, b.sky, pull); const bob = free ? Math.sin(t * 1.1 + i * 1.7) * 0.12 : Math.sin(t * 1.4 + i) * 0.03;
          b.g.position.set(b.cur.x + (free ? Math.sin(t * 0.7 + i) * 0.1 : 0), b.cur.y + bob, b.cur.z); b.g.rotation.z = Math.sin(t * 0.8 + i) * 0.06;
          const a = b.g.position.clone(); const c = anchorPt.clone(); const mid = a.clone().lerp(c, 0.5); mid.x += Math.sin(t * 1.3 + i) * 0.1; mid.z += Math.cos(t + i) * 0.05;
          const pts = new THREE.QuadraticBezierCurve3(a, mid, c).getPoints(14); b.line.geometry.setFromPoints(pts);
        });
      },
      async release() { free = true; await ctx.tween(2.2, (k) => { pull = k; }, ease.out); },
      async pop(i) { const b = bs[i]; if (!b) return; b.alive = false; await ctx.tween(0.12, (k) => { b.g.scale.setScalar(1 + k * 0.25); }, ease.out); b.g.visible = false; b.line.visible = false; },
    };
  };
}
