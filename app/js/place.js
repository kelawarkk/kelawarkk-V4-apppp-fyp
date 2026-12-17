// =====================================================================
// "Place in your room": tap-to-place AR without a card
//
// • Android (Chrome + ARCore): real WebXR AR. The phone finds the floor or a
//   table, the student taps to place the model or video, and it stays fixed
//   in the room. Walk around it, drag to turn, pinch to resize, tap a part.
// • iPhone / phones without WebXR: camera view + motion sensors (3DoF).
//   The object stays in the same direction while the phone turns.
//   Models also get an "iPhone AR" button (Apple Quick Look, .usdz) when a
//   .usdz file exists for that model.
//
// kind: 'model' (3D model with tappable parts) or 'video' (lesson video on
// a floating screen).
// =====================================================================
import * as THREE from 'three';
import { addLights, buildModelFor, highlight } from './viewer.js';

export async function xrSupported() {
  try { return !!(navigator.xr && (await navigator.xr.isSessionSupported('immersive-ar'))); }
  catch { return false; }
}

// ---------------------------------------------------------------- content
async function buildContent(sub, kind) {
  const holder = new THREE.Group();     // positioned in the room
  const spin = new THREE.Group();       // turned by the student's drag
  holder.add(spin);
  let model = null, video = null, baseScale = 1;

  if (kind === 'video') {
    video = document.createElement('video');
    video.src = sub.video; video.playsInline = true; video.preload = 'auto';
    video.setAttribute('playsinline', ''); video.crossOrigin = 'anonymous';
    // unlock sound while we are still inside the student's tap
    video.play().then(() => { video.pause(); video.currentTime = 0; }).catch(() => {});
    const tex = new THREE.VideoTexture(video);
    tex.colorSpace = THREE.SRGBColorSpace;
    const W = 0.96, H = 0.54;
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
    const frame = new THREE.Mesh(new THREE.BoxGeometry(W + 0.04, H + 0.04, 0.025), new THREE.MeshStandardMaterial({ color: 0x25326B, roughness: 0.5 }));
    frame.position.z = -0.014;
    const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.3, 16), new THREE.MeshStandardMaterial({ color: 0x25326B }));
    stand.position.y = -H / 2 - 0.15;
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.13, 0.015, 32), new THREE.MeshStandardMaterial({ color: 0x25326B }));
    foot.position.y = -H / 2 - 0.3;
    const g = new THREE.Group();
    g.add(screen, frame, stand, foot);
    g.position.y = H / 2 + 0.3; // foot rests on the surface
    spin.add(g);
    baseScale = 0.7;
  } else {
    model = await buildModelFor(sub);
    // rest the model on the surface: lowest point at y = 0
    const box = new THREE.Box3();
    model.group.updateMatrixWorld(true);
    model.group.traverse((o) => { if (o.isMesh && !o.userData.isLabel && o !== model.shadow) box.expandByObject(o); });
    if (!box.isEmpty()) model.group.position.y = -box.min.y;
    spin.add(model.group);
    baseScale = 0.45; // about 45 cm tall/wide on a table
  }
  holder.scale.setScalar(baseScale);
  return { holder, spin, model, video, baseScale };
}

// Shared gesture handling on the overlay: 1 finger turns, 2 fingers resize,
// a quick tap selects a part.
function gestures(el, c, onTap, canInteract) {
  const pts = new Map();
  let startDist = 0, startScale = 1, tapStart = null;
  const opts = { passive: false };
  el.addEventListener('touchstart', (e) => {
    if (!canInteract() || e.target.closest('button, a, input, .no-gesture')) return;
    for (const t of e.changedTouches) pts.set(t.identifier, { x: t.clientX, y: t.clientY });
    if (pts.size === 1) { const t = e.changedTouches[0]; tapStart = { x: t.clientX, y: t.clientY, time: performance.now() }; }
    if (pts.size === 2) {
      const [a, b] = [...pts.values()];
      startDist = Math.hypot(a.x - b.x, a.y - b.y); startScale = c.holder.scale.x; tapStart = null;
    }
  }, opts);
  el.addEventListener('touchmove', (e) => {
    if (!pts.size) return;
    e.preventDefault();
    for (const t of e.changedTouches) {
      const prev = pts.get(t.identifier); if (!prev) continue;
      if (pts.size === 1) c.spin.rotation.y += (t.clientX - prev.x) * 0.012;
      pts.set(t.identifier, { x: t.clientX, y: t.clientY });
    }
    if (pts.size === 2 && startDist) {
      const [a, b] = [...pts.values()];
      const s = startScale * (Math.hypot(a.x - b.x, a.y - b.y) / startDist);
      c.holder.scale.setScalar(Math.min(c.baseScale * 4, Math.max(c.baseScale * 0.25, s)));
    }
    if (tapStart) {
      const t = e.changedTouches[0];
      if (Math.hypot(t.clientX - tapStart.x, t.clientY - tapStart.y) > 10) tapStart = null;
    }
  }, opts);
  el.addEventListener('touchend', (e) => {
    for (const t of e.changedTouches) pts.delete(t.identifier);
    if (tapStart && pts.size === 0 && performance.now() - tapStart.time < 350) onTap(tapStart.x, tapStart.y);
    tapStart = null;
  });
  // mouse (desktop testing)
  let drag = null;
  el.addEventListener('mousedown', (e) => { if (canInteract() && !e.target.closest('button, a, input, .no-gesture')) drag = { x: e.clientX, y: e.clientY, moved: false }; });
  el.addEventListener('mousemove', (e) => { if (!drag) return; c.spin.rotation.y += (e.clientX - drag.x) * 0.012; if (Math.abs(e.clientX - drag.x) > 3) drag.moved = true; drag.x = e.clientX; });
  el.addEventListener('mouseup', (e) => { if (drag && !drag.moved) onTap(e.clientX, e.clientY); drag = null; });
  el.addEventListener('wheel', (e) => {
    if (!canInteract()) return; e.preventDefault();
    const s = c.holder.scale.x * (e.deltaY < 0 ? 1.08 : 0.92);
    c.holder.scale.setScalar(Math.min(c.baseScale * 4, Math.max(c.baseScale * 0.25, s)));
  }, opts);
}

function pickAt(x, y, camera, root) {
  const ndc = new THREE.Vector2((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1);
  const ray = new THREE.Raycaster();
  ray.setFromCamera(ndc, camera);
  const vis = (o) => { while (o) { if (!o.visible) return false; o = o.parent; } return true; };
  const hit = ray.intersectObject(root, true).find((h) => h.object.userData.part && vis(h.object));
  return hit ? hit.object.userData.part : null;
}

function reticleMesh() {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.07, 0.09, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff }));
  const dot = new THREE.Mesh(new THREE.CircleGeometry(0.012, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xF04D28 }));
  g.add(ring, dot);
  g.matrixAutoUpdate = false; g.visible = false;
  return g;
}

// ================================================================ WebXR
// overlay: the DOM element shown on top of the camera during AR.
export async function startXR(overlay, sub, kind, ui) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.xr.enabled = true;
  renderer.domElement.className = 'xr-canvas';
  document.body.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  addLights(scene, renderer);
  const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.01, 40);
  const c = await buildContent(sub, kind);
  c.holder.visible = false;
  scene.add(c.holder);
  const reticle = reticleMesh();
  scene.add(reticle);

  const session = await navigator.xr.requestSession('immersive-ar', {
    requiredFeatures: ['hit-test'],
    optionalFeatures: ['dom-overlay', 'local-floor'],
    domOverlay: { root: overlay },
  });
  renderer.xr.setReferenceSpaceType('local');
  await renderer.xr.setSession(session);
  const viewerSpace = await session.requestReferenceSpace('viewer');
  const hitSource = await session.requestHitTestSource({ space: viewerSpace });
  // taps on our buttons must not place the object
  overlay.querySelectorAll('button, a').forEach((b) => b.addEventListener('beforexrselect', (e) => e.preventDefault()));

  let placed = false;
  const place = () => {
    if (!reticle.visible) return;
    const p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
    reticle.matrix.decompose(p, q, s);
    c.holder.position.copy(p);
    // face the student
    const cam = renderer.xr.getCamera();
    const cp = new THREE.Vector3().setFromMatrixPosition(cam.matrixWorld);
    c.holder.rotation.set(0, Math.atan2(cp.x - p.x, cp.z - p.z), 0);
    c.holder.visible = true; placed = true; reticle.visible = false;
    if (c.video) c.video.play().catch(() => {});
    ui.onPlaced && ui.onPlaced();
  };
  session.addEventListener('select', () => { if (!placed) place(); });

  gestures(overlay, c, (x, y) => {
    const cam = renderer.xr.getCamera();
    const p = pickAt(x, y, cam.cameras && cam.cameras[0] ? cam.cameras[0] : cam, c.holder);
    if (p) { highlight(p); ui.onPart && ui.onPart(p); }
  }, () => placed);

  let surfaceSeen = false;
  const clock = new THREE.Clock();
  renderer.setAnimationLoop((t, frame) => {
    if (frame && !placed) {
      const hits = frame.getHitTestResults(hitSource);
      if (hits.length) {
        const pose = hits[0].getPose(renderer.xr.getReferenceSpace());
        reticle.visible = true; reticle.matrix.fromArray(pose.transform.matrix);
        if (!surfaceSeen) { surfaceSeen = true; ui.onSurface && ui.onSurface(true); }
      } else reticle.visible = false;
    }
    if (c.model) c.model.update(clock.getElapsedTime());
    if (c.video && ui.onTime) ui.onTime(c.video.currentTime, c.video.duration || 1, c.video.ended);
    renderer.render(scene, camera);
  });

  const api = {
    content: c,
    replace() { placed = false; c.holder.visible = false; surfaceSeen = false; ui.onSurface && ui.onSurface(false); },
    resetSize() { c.holder.scale.setScalar(c.baseScale); c.spin.rotation.set(0, 0, 0); },
    end: () => session.end(),
  };
  session.addEventListener('end', () => {
    renderer.setAnimationLoop(null);
    if (c.video) { c.video.pause(); c.video.removeAttribute('src'); c.video.load(); }
    renderer.dispose(); renderer.domElement.remove();
    ui.onEnd && ui.onEnd();
  });
  return api;
}

// ================================================================ fallback
// Camera + motion sensors. Works on iPhone (Safari) and any phone browser.
function orientationQuat(alpha, beta, gamma, orient) {
  // adapted from three.js DeviceOrientationControls (MIT)
  const zee = new THREE.Vector3(0, 0, 1);
  const euler = new THREE.Euler();
  const q0 = new THREE.Quaternion();
  const q1 = new THREE.Quaternion(-Math.sqrt(0.5), 0, 0, Math.sqrt(0.5));
  const d = THREE.MathUtils.DEG2RAD;
  euler.set(beta * d, alpha * d, -gamma * d, 'YXZ');
  const q = new THREE.Quaternion().setFromEuler(euler);
  q.multiply(q1);
  q.multiply(q0.setFromAxisAngle(zee, -orient * d));
  return q;
}

export async function startFallback(stage, overlay, sub, kind, ui) {
  // 1. ask for motion sensors (iPhone needs a tap first, which we have)
  let sensors = false;
  try {
    if (typeof DeviceOrientationEvent !== 'undefined' && DeviceOrientationEvent.requestPermission) {
      sensors = (await DeviceOrientationEvent.requestPermission()) === 'granted';
    } else sensors = 'DeviceOrientationEvent' in window;
  } catch { sensors = false; }

  // 2. camera
  const cam = document.createElement('video');
  cam.className = 'cam-bg'; cam.muted = true; cam.playsInline = true; cam.setAttribute('playsinline', ''); cam.autoplay = true;
  stage.appendChild(cam);
  let stream = null;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
    cam.srcObject = stream; await cam.play().catch(() => {});
  } catch { stage.classList.add('nocam'); ui.onCamera && ui.onCamera(false); }

  // 3. scene
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.domElement.className = 'ar-canvas';
  stage.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  addLights(scene, renderer);
  const camera = new THREE.PerspectiveCamera(60, 1, 0.01, 40);
  camera.position.set(0, 1.4, 0); // eye height
  const c = await buildContent(sub, kind);
  c.holder.visible = false;
  scene.add(c.holder);

  let orient = null, screenOrient = 0, gotEvent = false;
  const onOri = (e) => { if (e.alpha == null) return; gotEvent = true; orient = e; };
  const onScr = () => { screenOrient = (screen.orientation && screen.orientation.angle) || window.orientation || 0; };
  if (sensors) { addEventListener('deviceorientation', onOri); addEventListener('orientationchange', onScr); onScr(); }

  const size = () => {
    const w = stage.clientWidth, h = stage.clientHeight;
    renderer.setSize(w, h, false);
    renderer.domElement.style.width = '100%'; renderer.domElement.style.height = '100%';
    camera.aspect = w / h; camera.updateProjectionMatrix();
  };
  size();
  const ro = new ResizeObserver(size); ro.observe(stage);

  let placed = false;
  const place = () => {
    // 1.2 m away, exactly where the phone points, centred on screen
    const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion).normalize();
    const flat = new THREE.Vector3(dir.x, 0, dir.z);
    if (flat.lengthSq() < 1e-4) flat.set(0, 0, -1);
    flat.normalize();
    c.holder.position.copy(camera.position).addScaledVector(dir, 1.2);
    c.holder.position.y -= (c.video ? 0.57 : 0.5) * c.baseScale; // centre of the object, not its base, at the aim point
    c.holder.rotation.set(0, Math.atan2(-flat.x, -flat.z), 0);
    c.holder.visible = true; placed = true;
    if (c.video) c.video.play().catch(() => {});
    ui.onPlaced && ui.onPlaced();
  };
  // first tap anywhere (not on a button) places the object
  const firstTap = (e) => { if (placed || e.target.closest('button, a')) return; place(); };
  overlay.addEventListener('click', firstTap);

  gestures(overlay, c, (x, y) => {
    const r = stage.getBoundingClientRect();
    const p = pickAt(x - r.left, y - r.top, camera, c.holder);
    if (p) { highlight(p); ui.onPart && ui.onPart(p); }
  }, () => placed);

  const clock = new THREE.Clock();
  renderer.setAnimationLoop(() => {
    if (orient) camera.quaternion.copy(orientationQuat(orient.alpha, orient.beta, orient.gamma, screenOrient));
    if (c.model) c.model.update(clock.getElapsedTime());
    if (c.video && ui.onTime) ui.onTime(c.video.currentTime, c.video.duration || 1, c.video.ended);
    renderer.render(scene, camera);
  });
  setTimeout(() => ui.onSensors && ui.onSensors(gotEvent), 1200);

  return {
    content: c,
    replace() { placed = false; c.holder.visible = false; },
    resetSize() { c.holder.scale.setScalar(c.baseScale); c.spin.rotation.set(0, 0, 0); },
    end() {
      renderer.setAnimationLoop(null); ro.disconnect();
      removeEventListener('deviceorientation', onOri); removeEventListener('orientationchange', onScr);
      overlay.removeEventListener('click', firstTap);
      if (stream) stream.getTracks().forEach((t) => t.stop());
      if (c.video) { c.video.pause(); c.video.removeAttribute('src'); c.video.load(); }
      renderer.dispose(); renderer.domElement.remove(); cam.remove();
      ui.onEnd && ui.onEnd();
    },
  };
}
