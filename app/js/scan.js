// =====================================================================
// AR card scanning (image tracking) with MindAR + three.js
// Each printed card (assets/cards) is one image target inside
// assets/targets/targets.mind. Card index = subtopic.card in content.js.
// =====================================================================
import * as THREE from 'three';
import { MindARThree } from '../lib/mindar/mindar-image-three.prod.js';
import { SUBTOPICS, byCard } from './content.js';
import { createAnimation } from './models.js';
import { addLights, buildModelFor, pick, highlight } from './viewer.js';

const TARGETS = 'assets/targets/targets.mind';

// Put a model onto the card: "stand" models rise out of the card,
// "flat" diagrams lie on the card, tilted a little towards the viewer.
function poseOnCard(model) {
  const holder = new THREE.Group();
  holder.add(model.group);
  if (model.pose === 'flat') { holder.rotation.x = 0.45; holder.position.set(0, 0, 0.06); }
  else { holder.rotation.x = Math.PI / 2; holder.position.set(0, -0.05, 0.02); }
  holder.scale.setScalar(0.8);
  return holder;
}

export async function mountScanner(container, ui) {
  const mindar = new MindARThree({
    container,
    imageTargetSrc: TARGETS,
    maxTrack: 1,
    uiLoading: 'no', uiScanning: 'no', uiError: 'no',
    filterMinCF: 0.0001, filterBeta: 0.001, // smoother, less jitter
  });
  const { renderer, scene, camera } = mindar;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  addLights(scene, renderer);

  const slots = SUBTOPICS.map((sub) => {
    const anchor = mindar.addAnchor(sub.card);
    const slot = { sub, anchor, model: null, anim: null, mode: 'model', holder: null, labels: true, t0: 0 };
    anchor.onTargetFound = async () => {
      if (!slot.model) {
        slot.model = await buildModelFor(sub);
        slot.holder = poseOnCard(slot.model);
        anchor.group.add(slot.holder);
      }
      current = slot;
      ui.onFound && ui.onFound(sub, slot);
    };
    anchor.onTargetLost = () => { if (current === slot) { current = null; ui.onLost && ui.onLost(sub); } };
    return slot;
  });
  let current = null;


  // MindAR puts an extra (CSS) layer on top of the 3D canvas, so we listen on
  // the whole container. One finger: turn the model. Two fingers: resize it.
  // A quick tap: show the part's name and explanation.
  const el = renderer.domElement;
  const pts = new Map();
  let tap = null, pinch = null;
  const active = () => current && (current.mode === 'anim' ? current.animHolder : current.holder);
  const spinTarget = () => current && (current.mode === 'anim' ? current.anim.group : current.model.group);
  container.style.touchAction = 'none';
  container.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button, a')) return;
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.size === 1) tap = { x: e.clientX, y: e.clientY, t: performance.now() };
    if (pts.size === 2 && active()) {
      const [a, b] = [...pts.values()];
      pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), s: active().scale.x }; tap = null;
    }
  });
  container.addEventListener('pointermove', (e) => {
    const prev = pts.get(e.pointerId); if (!prev) return;
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (tap && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) > 10) tap = null;
    if (pts.size === 1 && !tap && spinTarget()) spinTarget().rotation.y += (e.clientX - prev.x) * 0.012;
    if (pts.size === 2 && pinch && active()) {
      const [a, b] = [...pts.values()];
      active().scale.setScalar(Math.min(3, Math.max(0.3, pinch.s * Math.hypot(a.x - b.x, a.y - b.y) / pinch.d)));
    }
  });
  const up = (e) => {
    pts.delete(e.pointerId);
    if (pts.size < 2) pinch = null;
    if (tap && current && performance.now() - tap.t < 400) {
      const p = pick(e, el, camera, spinTarget());
      highlight(p);
      ui.onPart && ui.onPart(p);
    }
    tap = null;
  };
  container.addEventListener('pointerup', up);
  container.addEventListener('pointercancel', (e) => { pts.delete(e.pointerId); tap = null; pinch = null; });

  await mindar.start();
  const clock = new THREE.Clock();
  renderer.setAnimationLoop(() => {
    const t = clock.getElapsedTime();
    slots.forEach((s) => {
      if (!s.anchor.visible) return;
      if (s.mode === 'anim' && s.anim) {
        const at = (t - s.t0) % s.anim.duration;
        s.anim.update(at);
        ui.onAnimTime && ui.onAnimTime(at, s.anim.duration);
      } else if (s.model) s.model.update(t);
    });
    renderer.render(scene, camera);
  });

  return {
    get current() { return current; },
    setLabels(v) {
      if (!current) return;
      current.labels = v;
      (current.mode === 'anim' ? current.anim : current.model).setLabels(v);
    },
    setVariant(i) { if (current && current.model.setVariant) current.model.setVariant(i); },
    // Swap the 3D model on the card for its animation (and back)
    toggleAnimation() {
      const s = current;
      if (!s) return false;
      if (s.mode === 'model') {
        if (!s.anim) {
          s.anim = createAnimation(s.sub.anim.id);
          s.animHolder = poseOnCard(s.anim);
          s.anchor.group.add(s.animHolder);
        }
        s.t0 = clock.getElapsedTime();
        s.holder.visible = false; s.animHolder.visible = true; s.mode = 'anim';
      } else {
        s.holder.visible = true; s.animHolder.visible = false; s.mode = 'model';
      }
      return s.mode === 'anim';
    },
    async dispose() {
      renderer.setAnimationLoop(null);
      try { await mindar.stop(); } catch { /* already stopped */ }
      try { renderer.dispose(); renderer.forceContextLoss?.(); } catch { /* ignore */ }
      container.innerHTML = '';
    },
  };
}

export { byCard };
