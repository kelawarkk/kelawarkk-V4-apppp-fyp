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


  const el = renderer.domElement;
  let sx = 0, sy = 0;
  el.addEventListener('pointerdown', (e) => { sx = e.clientX; sy = e.clientY; });
  el.addEventListener('pointerup', (e) => {
    if (!current || Math.hypot(e.clientX - sx, e.clientY - sy) > 10) return;
    const root = current.mode === 'anim' ? current.anim.group : current.model.group;
    const p = pick(e, el, camera, root);
    highlight(p);
    ui.onPart && ui.onPart(p);
  });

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
