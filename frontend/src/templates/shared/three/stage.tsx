import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';

/** Film finish: soft vignette, a touch of warm grade and fine grain. */
const FILM = {
  uniforms: { tDiffuse: { value: null as THREE.Texture | null }, time: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float time; varying vec2 vUv;
    void main(){ vec4 c = texture2D(tDiffuse, vUv); vec2 d = vUv - 0.5;
      float v = smoothstep(0.95, 0.2, length(d * vec2(1.0, 1.15))); c.rgb *= mix(0.5, 1.0, v);
      c.rgb = mix(c.rgb, c.rgb * vec3(1.05, 1.0, 0.93), 0.55);
      float l = dot(c.rgb, vec3(0.299, 0.587, 0.114)); c.rgb = mix(vec3(l), c.rgb, 1.08);
      float g = fract(sin(dot(vUv * vec2(1234.0, 4321.0) + time, vec2(12.9898, 78.233))) * 43758.5453); c.rgb += (g - 0.5) * 0.03;
      gl_FragColor = vec4(c.rgb, 1.0); }`,
};

function skyTexture(top: string, bottom: string) {
  const c = document.createElement('canvas'); c.width = 8; c.height = 256; const g = c.getContext('2d')!;
  const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, top); gr.addColorStop(1, bottom); g.fillStyle = gr; g.fillRect(0, 0, 8, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export interface Ctx { tween(dur: number, fn: (k: number) => void, ease?: (k: number) => number): Promise<void>; wait(sec: number): Promise<void> }
export interface Rig {
  root: THREE.Object3D;
  camera?: { fov: number; pos: [number, number, number]; target: [number, number, number] };
  floorY?: number; shadow?: number; exposure?: number; env?: number;
  update?(dt: number, t: number): void;
}
export type RigFactory = (ctx: Ctx) => Rig;

interface Tw { t: number; dur: number; fn: (k: number) => void; ease: (k: number) => number; done: () => void }

/** A transparent WebGL canvas with studio lighting, soft shadows and tappable parts (userData.pick). */
export function Stage({ make, onPick, onReady, hint, hintLabel = 'Tap to open', className = '', still = false, fallbackSrc, cinematic = false, sky, photo }: {
  make: RigFactory; onPick?: (name: string) => void; onReady?: (rig: Rig) => void;
  hint?: string | null; hintLabel?: string; className?: string; still?: boolean; fallbackSrc?: string;
  /** bloom, vignette and grain, and an opaque sky behind the scene */
  cinematic?: boolean; sky?: [string, string]; photo?: string;
}) {
  const host = useRef<HTMLDivElement>(null);
  const ring = useRef<HTMLButtonElement>(null);
  const hintRef = useRef(hint); hintRef.current = hint;
  const pickRef = useRef(onPick); pickRef.current = onPick;
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const el = host.current; if (!el) return;
    let renderer: THREE.WebGLRenderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: still }); } catch { setFailed(true); return; }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, cinematic ? 1.5 : 2));
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.domElement.style.cssText = 'width:100%;height:100%;display:block;touch-action:manipulation;';
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const pm = new THREE.PMREMGenerator(renderer);
    scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    const tws: Tw[] = []; const waits: { t: number; done: () => void }[] = [];
    const ctx: Ctx = {
      tween: (dur, fn, e = (k) => k) => new Promise<void>((res) => { tws.push({ t: 0, dur, fn, ease: e, done: res }); }),
      wait: (sec) => new Promise<void>((res) => { waits.push({ t: sec, done: res }); }),
    };
    const rig = make(ctx);
    scene.environmentIntensity = rig.env ?? 0.7; renderer.toneMappingExposure = (rig.exposure ?? 0.85) * (cinematic ? 0.8 : 1);
    scene.add(rig.root);
    scene.add(new THREE.HemisphereLight('#fff6ea', '#7b6a58', 0.55));
    const key = new THREE.DirectionalLight('#fff1dc', 2.2); key.position.set(-2.5, 7, 3.5); key.castShadow = true;
    const S = rig.shadow ?? 3.2; Object.assign(key.shadow.camera, { left: -S, right: S, top: S, bottom: -S, near: 0.5, far: 20 });
    key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02; key.shadow.radius = 5; scene.add(key);
    const rim = new THREE.DirectionalLight('#cfe0ff', 0.9); rim.position.set(4, 3, -4); scene.add(rim);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ opacity: 0.32 }));
    floor.rotation.x = -Math.PI / 2; floor.position.y = rig.floorY ?? 0; floor.receiveShadow = true; scene.add(floor);

    const cam = new THREE.PerspectiveCamera(rig.camera?.fov ?? 30, 1, 0.1, 100);
    const c = rig.camera ?? { fov: 30, pos: [0, 1.6, 6], target: [0, 0.7, 0] };
    cam.position.set(...c.pos); cam.lookAt(...c.target);
    if (cinematic) {
      scene.background = skyTexture(...(sky || ['#1b1b2e', '#3a2f4a']));
      if (photo) new THREE.TextureLoader().load(photo, (t) => { t.colorSpace = THREE.SRGBColorSpace; scene.background = t; }, undefined, () => {});
    }
    let composer: EffectComposer | null = null; let film: ShaderPass | null = null;

    const size = () => { const w = el.clientWidth || 300, h = el.clientHeight || 300; renderer.setSize(w, h, false); cam.aspect = w / h; const base = c.fov; cam.fov = cam.aspect < 1 ? (2 * Math.atan(Math.tan((base * Math.PI) / 360) / cam.aspect) * 180) / Math.PI : base; cam.updateProjectionMatrix(); composer?.setSize(w, h); };
    if (cinematic) {
      const w0 = el.clientWidth || 300, h0 = el.clientHeight || 300;
      const rt = new THREE.WebGLRenderTarget(w0, h0, { type: THREE.HalfFloatType, samples: 4 });
      composer = new EffectComposer(renderer, rt); composer.addPass(new RenderPass(scene, cam));
      composer.addPass(new UnrealBloomPass(new THREE.Vector2(w0, h0), 0.22, 0.5, 1.15)); composer.addPass(new OutputPass());
      film = new ShaderPass(FILM); composer.addPass(film);
    }
    size(); const ro = new ResizeObserver(size); ro.observe(el);
    onReady?.(rig);

    // picking
    const ray = new THREE.Raycaster(); const ndc = new THREE.Vector2();
    const hit = (ev: PointerEvent) => {
      const r = renderer.domElement.getBoundingClientRect(); ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, cam); const hs = ray.intersectObject(rig.root, true);
      for (const h of hs) { let o: THREE.Object3D | null = h.object; while (o) { if (o.userData.pick) return o.userData.pick as string; o = o.parent; } }
      return null;
    };
    const down = (ev: PointerEvent) => { const n = hit(ev); if (n) pickRef.current?.(n); };
    const move = (ev: PointerEvent) => { renderer.domElement.style.cursor = hit(ev) ? 'pointer' : 'default'; };
    renderer.domElement.addEventListener('pointerdown', down); renderer.domElement.addEventListener('pointermove', move);

    const tmp = new THREE.Vector3(); const box = new THREE.Box3();
    let raf = 0, last = performance.now(), t = 0, visible = true, frames = 0;
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; }, { threshold: 0 }); io.observe(el);
    const loop = () => {
      raf = requestAnimationFrame(loop); if (!visible && frames > 2) return;
      const now = performance.now(); const dt = Math.min((now - last) / 1000, 0.05); last = now; t += dt; frames++;
      for (let i = tws.length - 1; i >= 0; i--) { const w = tws[i]; w.t += dt; const k = Math.min(w.t / w.dur, 1); w.fn(w.ease(k)); if (k >= 1) { tws.splice(i, 1); w.done(); } }
      for (let i = waits.length - 1; i >= 0; i--) { waits[i].t -= dt; if (waits[i].t <= 0) { const w = waits.splice(i, 1)[0]; w.done(); } }
      rig.update?.(dt, t);
      // keep the tap ring glued to the hinted part
      const rb = ring.current;
      if (rb) {
        const name = hintRef.current; let target: THREE.Object3D | null = null;
        if (name) rig.root.traverse((o) => { if (!target && o.userData.hintAnchor === name) target = o; });
        if (target) { box.setFromObject(target); box.getCenter(tmp); tmp.project(cam); rb.style.display = 'block'; rb.style.left = `${((tmp.x + 1) / 2) * 100}%`; rb.style.top = `${((1 - tmp.y) / 2) * 100}%`; } else rb.style.display = 'none';
      }
      if (cinematic) { cam.position.set(...c.pos); cam.lookAt(...c.target); }
      if (composer) { if (film) film.uniforms.time.value = t; composer.render(); } else renderer.render(scene, cam);
    };
    loop();
    return () => {
      cancelAnimationFrame(raf); ro.disconnect(); io.disconnect();
      renderer.domElement.removeEventListener('pointerdown', down); renderer.domElement.removeEventListener('pointermove', move);
      scene.traverse((o) => { const m = o as THREE.Mesh; if (m.geometry) m.geometry.dispose(); });
      pm.dispose(); renderer.dispose(); renderer.domElement.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (failed) return (
    <div className={`${/\b(absolute|fixed)\b/.test(className) ? '' : 'relative'} ${className}`}>
      {fallbackSrc && <img src={fallbackSrc} alt="" className="w-full h-full object-contain" />}
      {hint && <button type="button" onClick={() => pickRef.current?.(hint)} className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/90 px-5 py-3 font-semibold shadow-lg">{hintLabel}</button>}
    </div>
  );
  return (
    <div ref={host} className={`${/\b(absolute|fixed)\b/.test(className) ? '' : 'relative'} ${className}`}>
      <button ref={ring} type="button" aria-label={hintLabel} onClick={() => hint && pickRef.current?.(hint)}
        className="tap-ring absolute z-10 w-16 h-16 -translate-x-1/2 -translate-y-1/2 rounded-full" style={{ display: 'none' }} />
    </div>
  );
}
