import * as THREE from 'three';

export const rng = (seed: number) => { let s = (seed >>> 0) || 1; return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296; };
export const ease = {
  inOut: (k: number) => (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2),
  out: (k: number) => 1 - Math.pow(1 - k, 3),
  in: (k: number) => k * k * k,
  back: (k: number) => { const c = 1.70158; return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); },
  linear: (k: number) => k,
};

/** Procedural wood: planks, long grain lines, knots, seams. Returns a canvas. */
export function woodCanvas(o: { w?: number; h?: number; base: string; vary?: number; planks?: number; vertical?: boolean; grain?: number; knots?: number; seed?: number; seam?: number }) {
  const w = o.w ?? 1024, h = o.h ?? 1024; const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d')!; const r = rng(o.seed ?? 7); const base = new THREE.Color(o.base);
  const n = o.planks ?? 4; const vert = !!o.vertical; const span = vert ? w : h; const pw = span / n; const len = vert ? h : w;
  for (let p = 0; p < n; p++) {
    const k = 1 + (r() - 0.5) * 2 * (o.vary ?? 0.14);
    const col = base.clone().multiplyScalar(k);
    g.fillStyle = col.getStyle();
    const x0 = vert ? p * pw : 0, y0 = vert ? 0 : p * pw;
    g.fillRect(x0, y0, vert ? pw : w, vert ? h : pw);
    g.save(); g.beginPath(); g.rect(x0, y0, vert ? pw : w, vert ? h : pw); g.clip();
    const lines = Math.round((o.grain ?? 1) * (pw / 2.2));
    for (let i = 0; i < lines; i++) {
      const t = r() * pw, amp = 1 + r() * 5, fr = 0.002 + r() * 0.006, ph = r() * 6.28;
      const dark = r() < 0.7;
      g.strokeStyle = dark ? `rgba(48,26,10,${0.05 + r() * 0.2})` : `rgba(255,226,180,${0.04 + r() * 0.12})`;
      g.lineWidth = 0.5 + r() * 2.2; g.beginPath();
      for (let s = 0; s <= len; s += 14) {
        const off = t + Math.sin(s * fr + ph) * amp;
        if (vert) g.lineTo(x0 + off, s); else g.lineTo(s, y0 + off);
        if (s === 0) { /* first lineTo acts as moveTo */ }
      }
      g.stroke();
    }
    const knots = o.knots ?? 0.6;
    if (r() < knots) {
      const kx = r() * (vert ? pw : w), ky = r() * (vert ? h : pw);
      for (let q = 1; q < 9; q++) {
        g.strokeStyle = `rgba(44,22,8,${0.34 - q * 0.03})`; g.lineWidth = 1.4;
        g.beginPath();
        if (vert) g.ellipse(x0 + kx, ky, q * 2.4, q * 6.5, 0, 0, 6.28); else g.ellipse(kx, y0 + ky, q * 6.5, q * 2.4, 0, 0, 6.28);
        g.stroke();
      }
    }
    g.restore();
    g.fillStyle = `rgba(18,8,2,${o.seam ?? 0.75})`;
    if (vert) g.fillRect(x0 - 1.5, 0, 3, h); else g.fillRect(0, y0 - 1.5, w, 3);
    g.fillStyle = 'rgba(255,230,190,.14)';
    if (vert) g.fillRect(x0 + 2, 0, 1.5, h); else g.fillRect(0, y0 + 2, w, 1.5);
  }
  for (let i = 0; i < 5000; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '30,15,5' : '255,240,210'},${0.03 + r() * 0.05})`; g.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2); }
  return c;
}

export function canvasTex(c: HTMLCanvasElement, rep: [number, number] = [1, 1], srgb = true) {
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]);
  t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t;
}

export const M = {
  wood: (c: HTMLCanvasElement, rep: [number, number] = [1, 1], rough = 0.62, bump = 0.9) => {
    const map = canvasTex(c, rep); const b = canvasTex(c, rep, false);
    return new THREE.MeshStandardMaterial({ map, bumpMap: b, bumpScale: bump, roughness: rough, metalness: 0.02 });
  },
  iron: (color = '#4a4f57') => new THREE.MeshStandardMaterial({ color, metalness: 0.85, roughness: 0.5 }),
  brass: (color = '#d4a24a') => new THREE.MeshStandardMaterial({ color, metalness: 1, roughness: 0.28 }),
  gold: () => new THREE.MeshStandardMaterial({ color: '#ffc83a', metalness: 1, roughness: 0.22 }),
  paint: (color: string, rough = 0.42) => new THREE.MeshPhysicalMaterial({ color, roughness: rough, metalness: 0, clearcoat: 0.5, clearcoatRoughness: 0.35 }),
  satin: (color: string) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.38, sheen: 1, sheenColor: new THREE.Color(color).offsetHSL(0, 0, 0.2), sheenRoughness: 0.4 }),
  velvet: (color: string) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.95, sheen: 1, sheenColor: new THREE.Color(color).offsetHSL(0, 0, 0.25), sheenRoughness: 0.5 }),
  glass: (opacity = 0.2) => new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.02, metalness: 0, transparent: true, opacity, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.6, depthWrite: false }),
  latex: (color: string) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.22, clearcoat: 0.9, clearcoatRoughness: 0.15, sheen: 0.3 }),
};

export function shadowAll<T extends THREE.Object3D>(o: T, cast = true, receive = true) {
  o.traverse((m) => { if ((m as THREE.Mesh).isMesh) { m.castShadow = cast; m.receiveShadow = receive; } });
  return o;
}
export function pickable(o: THREE.Object3D, name: string) { o.traverse((m) => { m.userData.pick = name; }); return o; }
export function mesh(g: THREE.BufferGeometry, m: THREE.Material | THREE.Material[], pos?: [number, number, number]) {
  const x = new THREE.Mesh(g, m); if (pos) x.position.set(...pos); x.castShadow = true; x.receiveShadow = true; return x;
}
export function label(text: string, w = 512, h = 320, o: { bg?: string; fg?: string; font?: string; size?: number } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d')!;
  g.fillStyle = o.bg ?? '#fffdf6'; g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(0,0,0,.12)'; g.lineWidth = 6; g.strokeRect(10, 10, w - 20, h - 20);
  g.fillStyle = o.fg ?? '#6a2a3a'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `${o.size ?? 64}px ${o.font ?? "'Great Vibes', cursive"}`;
  const words = text.split(' '); const lines: string[] = []; let cur = '';
  for (const wd of words) { const t = cur ? cur + ' ' + wd : wd; if (g.measureText(t).width > w - 70 && cur) { lines.push(cur); cur = wd; } else cur = t; }
  lines.push(cur); const lh = (o.size ?? 64) * 1.1; lines.forEach((l, i) => g.fillText(l, w / 2, h / 2 + (i - (lines.length - 1) / 2) * lh));
  return canvasTex(c);
}

export function glowSprite(color = '#ffb347', size = 0.5, opacity = 0.9) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d')!;
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, color); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending })); sp.scale.set(size, size, 1); return sp;
}
export function checkSprite(size = 0.34) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d')!;
  g.fillStyle = '#2f9e6a'; g.beginPath(); g.arc(64, 64, 58, 0, 6.28); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 12; g.lineCap = 'round'; g.lineJoin = 'round';
  g.beginPath(); g.moveTo(36, 66); g.lineTo(56, 86); g.lineTo(92, 44); g.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false })); sp.scale.set(size, size, 1); sp.renderOrder = 10; return sp;
}
export function anchor(o: THREE.Object3D, name: string) { o.userData.hintAnchor = name; return o; }
export function paperCanvas(color: string, dots = true) {
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d')!; const r = rng(9);
  g.fillStyle = color; g.fillRect(0, 0, 512, 512);
  if (dots) { g.fillStyle = 'rgba(255,255,255,.16)'; for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.beginPath(); g.arc(32 + x * 64 + (y % 2) * 32, 32 + y * 64, 9, 0, 6.28); g.fill(); } }
  for (let i = 0; i < 6000; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '0,0,0' : '255,255,255'},${0.02 + r() * 0.05})`; g.fillRect(r() * 512, r() * 512, 1 + r() * 2, 1 + r() * 2); }
  return c;
}
