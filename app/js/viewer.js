// =====================================================================
// 3D viewer (lesson page) and AR Animation view (camera + 3D overlay)
// =====================================================================
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createModel, createAnimation, loadGLBModel } from './models.js';

// Studio lighting: soft environment reflections + warm key light + cool rim light
export function addLights(scene, renderer) {
  if (renderer) {
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.92;
    const pm = new THREE.PMREMGenerator(renderer);
    scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    pm.dispose();
  }
  scene.add(new THREE.HemisphereLight(0xffffff, 0xd8c8b8, 0.45));
  const key = new THREE.DirectionalLight(0xfff2e6, 1.8);
  key.position.set(0.8, 1.4, 1.2);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xcfe4ff, 1.2);
  rim.position.set(-1.2, 0.6, -1.0);
  scene.add(rim);
  const fill = new THREE.DirectionalLight(0xffffff, 0.4);
  fill.position.set(0, -1, 0.8);
  scene.add(fill);
}

export async function buildModelFor(sub) {
  if (sub.ar.glb) {
    try { return await loadGLBModel(sub.ar.glb, sub.ar.pose || 'stand'); }
    catch (e) { console.warn('GLB failed, using built-in model', e); }
  }
  return createModel(sub.ar.model);
}

// Returns the tapped part ({name, info}) or null
export function pick(evt, el, camera, root) {
  const r = el.getBoundingClientRect();
  const p = evt.changedTouches ? evt.changedTouches[0] : evt;
  const ndc = new THREE.Vector2(((p.clientX - r.left) / r.width) * 2 - 1, -((p.clientY - r.top) / r.height) * 2 + 1);
  const ray = new THREE.Raycaster();
  ray.setFromCamera(ndc, camera);
  const hits = ray.intersectObject(root, true).filter((h) => isVisible(h.object) && h.object.userData.part);
  return hits.length ? hits[0].object.userData.part : null;
}
function isVisible(o) { while (o) { if (!o.visible) return false; o = o.parent; } return true; }

// Flash a tapped part so the student sees what they selected
export function highlight(part) {
  if (!part) return;
  const mats = [];
  part.object.traverse((o) => { if (o.material && o.material.emissive) mats.push(o.material); });
  const saved = mats.map((m) => m.emissive.clone());
  mats.forEach((m) => m.emissive.setRGB(0.35, 0.3, 0.05));
  setTimeout(() => mats.forEach((m, i) => m.emissive.copy(saved[i])), 450);
}

// A tap = pointer that did not move much (so dragging to rotate is not a tap)
function onTap(el, cb) {
  let sx = 0, sy = 0, st = 0;
  el.addEventListener('pointerdown', (e) => { sx = e.clientX; sy = e.clientY; st = performance.now(); });
  el.addEventListener('pointerup', (e) => {
    if (Math.hypot(e.clientX - sx, e.clientY - sy) < 8 && performance.now() - st < 400) cb(e);
  });
}

// ---------------------------------------------------------------------
// Interactive 3D viewer used on the lesson page
// ---------------------------------------------------------------------
export async function mountViewer(container, sub, { onPart } = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  container.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  addLights(scene, renderer);
  const camera = new THREE.PerspectiveCamera(40, 1, 0.01, 20);
  camera.position.set(0, 0.1, 1.55);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.enablePan = false;
  controls.minDistance = 0.6; controls.maxDistance = 3;
  controls.autoRotate = true;
  controls.autoRotateSpeed = 0.6;
  renderer.domElement.addEventListener('pointerdown', () => { controls.autoRotate = false; }, { once: true });
  const model = await buildModelFor(sub);
  scene.add(model.group);
  if (model.cam) camera.position.set(...model.cam);
  const size = () => {
    const w = container.clientWidth, h = container.clientHeight;
    renderer.setSize(w, h, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    camera.aspect = w / h; camera.updateProjectionMatrix();
  };
  size();
  const ro = new ResizeObserver(size); ro.observe(container);
  onTap(renderer.domElement, (e) => {
    const part = pick(e, renderer.domElement, camera, model.group);
    highlight(part);
    onPart && onPart(part);
  });
  const clock = new THREE.Clock();
  renderer.setAnimationLoop(() => {
    model.update(clock.getElapsedTime());
    controls.update();
    renderer.render(scene, camera);
  });
  return {
    model,
    setLabels: (v) => model.setLabels(v),
    setVariant: (i) => model.setVariant && model.setVariant(i),
    dispose() {
      renderer.setAnimationLoop(null); ro.disconnect(); controls.dispose();
      renderer.dispose(); renderer.forceContextLoss?.(); renderer.domElement.remove();
    },
  };
}

// ---------------------------------------------------------------------
// AR Animation view: rear camera as background + animated 3D in front.
// Drag to rotate, pinch to zoom. Works on every phone (no marker needed).
// If sub.anim.video is set, the video plays on a floating screen instead.
// ---------------------------------------------------------------------
export async function mountARAnimation(container, sub, ui) {
  const video = document.createElement('video');
  video.setAttribute('playsinline', ''); video.muted = true; video.autoplay = true;
  video.className = 'cam-bg';
  container.appendChild(video);
  let stream = null;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
    video.srcObject = stream;
    await video.play().catch(() => {});
    ui.onCamera && ui.onCamera(true);
  } catch (e) {
    console.warn('camera unavailable', e);
    ui.onCamera && ui.onCamera(false);
  }

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.domElement.className = 'ar-canvas';
  container.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  addLights(scene, renderer);
  const camera = new THREE.PerspectiveCamera(50, 1, 0.01, 20);
  camera.position.set(0, 0, 1.6);

  const pivot = new THREE.Group();
  scene.add(pivot);
  let anim, vidEl = null;
  if (sub.anim.video) {
    vidEl = document.createElement('video');
    vidEl.src = sub.anim.video; vidEl.loop = true; vidEl.playsInline = true; vidEl.muted = true; vidEl.crossOrigin = 'anonymous';
    vidEl.play().catch(() => {});
    const tex = new THREE.VideoTexture(vidEl); tex.colorSpace = THREE.SRGBColorSpace;
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.675), new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }));
    anim = { group: new THREE.Group(), duration: 12, update: () => {}, setLabels: () => {}, parts: [] };
    anim.group.add(screen);
    anim.isVideo = true;
  } else {
    anim = createAnimation(sub.anim.id);
  }
  pivot.add(anim.group);
  pivot.rotation.x = anim.pose === 'flat' ? 0 : 0.12;

  const size = () => {
    const w = container.clientWidth, h = container.clientHeight;
    renderer.setSize(w, h, false);
    renderer.domElement.style.width = '100%'; renderer.domElement.style.height = '100%';
    camera.aspect = w / h;
    camera.position.z = (anim.pose === 'flat' ? 1.25 : 1) * (w < h ? 1.6 / Math.min(1, (w / h) * 1.5) : 1.4);
    camera.updateProjectionMatrix();
  };
  size();
  const ro = new ResizeObserver(size); ro.observe(container);

  // gestures: drag rotate, pinch zoom, tap pick
  const pts = new Map();
  let lastDist = 0, scale = 1;
  const el = renderer.domElement;
  el.addEventListener('pointerdown', (e) => { el.setPointerCapture(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); });
  el.addEventListener('pointermove', (e) => {
    if (!pts.has(e.pointerId)) return;
    const prev = pts.get(e.pointerId);
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.size === 1) {
      pivot.rotation.y += (e.clientX - prev.x) * 0.01;
      pivot.rotation.x = Math.max(-1.2, Math.min(1.2, pivot.rotation.x + (e.clientY - prev.y) * 0.01));
    } else if (pts.size === 2) {
      const [a, b] = [...pts.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (lastDist) scale = Math.max(0.4, Math.min(3, scale * (d / lastDist)));
      lastDist = d;
    }
  });
  const up = (e) => { pts.delete(e.pointerId); if (pts.size < 2) lastDist = 0; };
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  el.addEventListener('wheel', (e) => { e.preventDefault(); scale = Math.max(0.4, Math.min(3, scale * (e.deltaY < 0 ? 1.1 : 0.9))); }, { passive: false });
  onTap(el, (e) => { const p = pick(e, el, camera, anim.group); highlight(p); ui.onPart && ui.onPart(p); });

  let t = 0, playing = true, last = performance.now();
  renderer.setAnimationLoop((now) => {
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (playing) {
      t += dt;
      if (t >= anim.duration) { t = 0; ui.onLoop && ui.onLoop(); }
    }
    anim.update(t);
    pivot.scale.setScalar(scale);
    ui.onTime && ui.onTime(vidEl ? vidEl.currentTime % 12 : t, anim.duration);
    renderer.render(scene, camera);
  });
  return {
    anim,
    get playing() { return playing; },
    toggle() { playing = !playing; if (vidEl) playing ? vidEl.play() : vidEl.pause(); return playing; },
    restart() { t = 0; playing = true; if (vidEl) { vidEl.currentTime = 0; vidEl.play(); } },
    setLabels: (v) => anim.setLabels(v),
    dispose() {
      renderer.setAnimationLoop(null); ro.disconnect();
      renderer.dispose(); renderer.forceContextLoss?.();
      if (stream) stream.getTracks().forEach((tr) => tr.stop());
      if (vidEl) vidEl.pause();
      container.innerHTML = '';
    },
  };
}
