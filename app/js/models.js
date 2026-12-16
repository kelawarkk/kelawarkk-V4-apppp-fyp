// =====================================================================
// ReproScience AR — 3D models and animations (built in code with three.js)
//
// Every builder returns a "model" object:
//   group      THREE.Group to add to a scene (y is up, ~1 unit wide)
//   parts      [{ name, info, object }]  tappable parts
//   update(t)  called every frame with time in seconds
//   duration   (animations only) loop length in seconds
//   variants / setVariant(i)  optional switch (e.g. Female / Male)
//   pose       'stand' = stand up on the AR card, 'flat' = lie on the card
//
// To use your own Blender model instead, export it as .glb and set
// `ar.glb` in content.js — see loadGLBModel() at the bottom.
// =====================================================================
import * as THREE from 'three';

// ------------------------------------------------------------ helpers
const V = (x, y, z = 0) => new THREE.Vector3(x, y, z);
const lerp = (a, b, k) => a + (b - a) * k;
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const seg = (t, a, b) => clamp01((t - a) / (b - a)); // 0..1 progress of t inside [a,b]
const ease = (k) => k * k * (3 - 2 * k);

// Soft "toy" look: physical material with a light clear-coat and velvet sheen
function M(color, o = {}) {
  return new THREE.MeshPhysicalMaterial({
    color, roughness: 0.48, metalness: 0.0, envMapIntensity: 0.55,
    clearcoat: 0.3, clearcoatRoughness: 0.35,
    sheen: 0.35, sheenRoughness: 0.7, sheenColor: new THREE.Color(color).lerp(new THREE.Color(0xffffff), 0.35),
    ...o,
  });
}
function glass(color, opacity = 0.35, o = {}) {
  return M(color, { transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, roughness: 0.15, clearcoat: 1, clearcoatRoughness: 0.1, sheen: 0, ...o });
}
function mesh(geo, mat) {
  const m = new THREE.Mesh(geo, mat);
  return m;
}
function sphere(r, mat, seg = 48) {
  return mesh(new THREE.SphereGeometry(r, seg, Math.round(seg * 0.7)), mat);
}
function tube(curve, r, mat, segs = 120, radial = 18) {
  return mesh(new THREE.TubeGeometry(curve, segs, r, radial, false), mat);
}
function cylinderBetween(a, b, r1, r2, mat, radial = 12) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  const m = mesh(new THREE.CylinderGeometry(r2, r1, len, radial), mat);
  m.position.copy(a).addScaledVector(dir, 0.5);
  m.quaternion.setFromUnitVectors(V(0, 1, 0), dir.normalize());
  return m;
}

// Text label rendered to a sprite (always faces the camera).
export function makeLabel(text, accent = '#F04D28') {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ depthTest: false, depthWrite: false, transparent: true })
  );
  sprite.renderOrder = 999;
  sprite.center.set(0.5, 0);
  sprite.raycast = () => {};
  sprite.userData.isLabel = true;
  const draw = (str) => {
    const fs = 42, padX = 22, padY = 14, bar = 26;
    ctx.font = `500 ${fs}px Poppins, system-ui, -apple-system, Segoe UI, Roboto, sans-serif`;
    const w = Math.ceil(ctx.measureText(str).width) + padX * 2 + bar;
    const h = fs + padY * 2;
    canvas.width = w; canvas.height = h;
    ctx.font = `500 ${fs}px Poppins, system-ui, -apple-system, Segoe UI, Roboto, sans-serif`;
    ctx.fillStyle = 'rgba(255,255,255,0.96)';
    const r = 16;
    ctx.beginPath();
    ctx.moveTo(r, 0); ctx.arcTo(w, 0, w, h, r); ctx.arcTo(w, h, 0, h, r);
    ctx.arcTo(0, h, 0, 0, r); ctx.arcTo(0, 0, w, 0, r); ctx.fill();
    ctx.strokeStyle = 'rgba(37,50,107,0.16)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = accent;
    ctx.beginPath(); ctx.arc(padX + 4, h / 2, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#25326B';
    ctx.textBaseline = 'middle';
    ctx.fillText(str, padX + bar, h / 2 + 2);
    if (sprite.material.map) sprite.material.map.dispose();
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    sprite.material.map = tex;
    sprite.material.needsUpdate = true;
    const H = 0.045;
    sprite.scale.set((H * w) / h, H, 1);
  };
  draw(text);
  sprite.userData.setText = draw;
  return sprite;
}

// Small toolkit shared by all builders
function kit(pose = 'stand') {
  const group = new THREE.Group();
  const parts = [];
  const model = {
    group, parts, pose,
    update: () => {},
    setLabels(v) {
      group.traverse((o) => { if (o.userData.isLabel && !o.userData.alwaysOn) o.visible = v; });
    },
  };
  // tag(obj, name, info, labelPos?, parent?) — makes obj tappable and optionally labelled
  model.tag = (obj, name, info, labelPos, parent = group, accent) => {
    const ref = { name, info, object: obj };
    obj.traverse((o) => { o.userData.part = ref; });
    if (!obj.parent) parent.add(obj);
    if (labelPos) {
      const s = makeLabel(name, accent);
      s.position.copy(labelPos);
      parent.add(s);
      ref.label = s;
    }
    parts.push(ref);
    return obj;
  };
  return model;
}

// Cute cartoon eyes (white + pupil + sparkle), facing +z
function eyes(spacing = 0.06, size = 0.028) {
  const g = new THREE.Group();
  const white = M(0xffffff, { roughness: 0.2, sheen: 0 });
  const black = M(0x111111, { roughness: 0.15, clearcoat: 1, sheen: 0 });
  const shine = new THREE.MeshBasicMaterial({ color: 0xffffff });
  [-1, 1].forEach((sd) => {
    const e = sphere(size, white, 24); e.scale.z = 0.6;
    const p = sphere(size * 0.58, black, 20); p.position.set(0, -size * 0.1, size * 0.42); p.scale.z = 0.5;
    const h = sphere(size * 0.2, shine, 10); h.position.set(size * 0.22, size * 0.15, size * 0.72);
    const eg = new THREE.Group(); eg.add(e, p, h); eg.position.x = sd * spacing;
    g.add(eg);
  });
  g.userData.isFace = true;
  return g;
}

// Soft contact shadow under (stand) or behind (flat) a model
export function addShadow(model) {
  const box = new THREE.Box3();
  model.group.updateMatrixWorld(true);
  model.group.traverse((o) => { if (o.isMesh && !o.material.transparent) box.expandByObject(o); });
  if (box.isEmpty()) return;
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, 'rgba(0,0,0,0.38)'); grd.addColorStop(0.55, 'rgba(0,0,0,0.14)'); grd.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  const size = box.getSize(new THREE.Vector3());
  const ctr = box.getCenter(new THREE.Vector3());
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
  plane.raycast = () => {};
  plane.renderOrder = -1;
  if (model.pose === 'flat') {
    plane.scale.set(size.x * 1.15, size.y * 1.15, 1);
    plane.position.set(ctr.x, ctr.y - 0.02, box.min.z - 0.04);
  } else {
    plane.rotation.x = -Math.PI / 2;
    plane.scale.set(size.x * 1.3, size.z * 1.3 + 0.1, 1);
    plane.position.set(ctr.x, box.min.y - 0.005, ctr.z);
  }
  model.group.add(plane);
  model.shadow = plane;
}

// A soft wobbly blob (used for cells)
function blob(radius, mat, seed = 0) {
  const geo = new THREE.SphereGeometry(radius, 64, 44);
  const base = geo.attributes.position.array.slice();
  const m = mesh(geo, mat);
  m.userData.wobble = (t, amp = 1) => {
    const p = geo.attributes.position;
    const k = 1 / radius;
    for (let i = 0; i < p.count; i++) {
      const x = base[i * 3], y = base[i * 3 + 1], z = base[i * 3 + 2];
      const n = 1 + amp * (0.07 * Math.sin(x * k * 3.5 + t * 1.3 + seed) +
        0.05 * Math.sin(y * k * 4.2 + t * 1.7 + seed * 2) +
        0.04 * Math.sin(z * k * 2.7 - t + seed));
      p.setXYZ(i, x * n, y * n, z * n);
    }
    p.needsUpdate = true;
    geo.computeVertexNormals();
  };
  return m;
}

// A sperm cell pointing along +x (head at origin) with a wiggling tail
function makeSperm(scale = 1) {
  const g = new THREE.Group();
  const head = sphere(0.018, M(0x5AA9FF, { roughness: 0.35 }), 20);
  head.scale.set(1.5, 1, 0.75);
  const mid = mesh(new THREE.CylinderGeometry(0.006, 0.007, 0.03, 10), M(0x8CC4FF));
  mid.rotation.z = Math.PI / 2;
  mid.position.x = -0.038;
  const L = 0.2;
  const tailGeo = new THREE.CylinderGeometry(0.0045, 0.0012, L, 6, 30);
  tailGeo.rotateZ(Math.PI / 2);
  tailGeo.translate(-0.053 - L / 2, 0, 0);
  const base = tailGeo.attributes.position.array.slice();
  const tail = mesh(tailGeo, M(0xB5D8FF));
  g.add(head, mid, tail);
  g.scale.setScalar(scale);
  g.userData.wiggle = (t, amp = 1) => {
    const p = tailGeo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = base[i * 3];
      const d = (-x - 0.053) / L; // 0 at base, 1 at tip
      p.setY(i, base[i * 3 + 1] + amp * 0.03 * d * Math.sin(x * 55 + t * 14));
    }
    p.needsUpdate = true;
  };
  g.userData.head = head;
  return g;
}

// Annulus sector (for the cycle wheel), extruded
function sector(r1, r2, a0, a1, depth, mat) {
  const s = new THREE.Shape();
  s.absarc(0, 0, r2, a0, a1, false);
  s.absarc(0, 0, r1, a1, a0, true);
  const geo = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 8 });
  return mesh(geo, mat);
}

// =====================================================================
// 4.1  Amoeba (binary fission)
// =====================================================================
function amoebaCell(seed = 0) {
  const g = new THREE.Group();
  const body = blob(0.25, glass(0x8FE6D4, 0.55, { side: THREE.FrontSide, depthWrite: true }), seed);
  body.scale.set(1, 0.55, 1);
  const nucleus = sphere(0.06, M(0x7B5CFF, { roughness: 0.35 }));
  nucleus.position.set(0.02, 0.0, 0.03);
  const food = new THREE.Group();
  [[-0.12, 0.01, 0.06], [-0.08, -0.02, -0.1], [0.1, 0.01, -0.09]].forEach(([x, y, z]) => {
    const f = sphere(0.028, M(0xF2A65A));
    f.position.set(x, y, z); food.add(f);
  });
  const cv = sphere(0.038, glass(0xE8FBFF, 0.6, { depthWrite: true }));
  cv.position.set(0.12, 0.02, 0.08);
  const pseudo = blob(0.1, body.material, seed + 3);
  pseudo.scale.set(1.3, 0.45, 0.8);
  pseudo.position.set(-0.25, 0, 0.05);
  const face = eyes(0.055, 0.032);
  face.position.set(0.06, 0.1, 0.16);
  face.rotation.x = -0.55;
  g.add(body, nucleus, food, cv, pseudo, face);
  g.userData = { body, nucleus, food, cv, pseudo, face };
  return g;
}

function buildFission() {
  const m = kit('stand');
  m.cam = [0, 0.75, 0.95];
  const cell = amoebaCell();
  m.group.add(cell);
  const { body, nucleus, food, cv, pseudo } = cell.userData;
  m.tag(body, 'Cell membrane & cytoplasm', 'The whole Amoeba is just ONE cell. Its cytoplasm is surrounded by a thin cell membrane.', V(0.08, 0.12, -0.2));
  m.tag(nucleus, 'Nucleus', 'Controls all the activities of the cell. In binary fission the nucleus divides first.', V(0.0, 0.08, 0.12));
  m.tag(food, 'Food vacuole', 'Stores and digests food that the Amoeba has swallowed.', V(-0.2, 0.04, 0.22));
  m.tag(cv, 'Contractile vacuole', 'Removes excess water from the cell.', V(0.22, 0.05, 0.2));
  m.tag(pseudo, 'Pseudopodium', '“False foot”: the Amoeba uses it to move and to catch food.', V(-0.3, 0.06, -0.05));
  m.update = (t) => { body.userData.wobble(t); pseudo.userData.wobble(t * 1.2, 1.5); };
  return m;
}

function animFission() {
  const m = kit('stand');
  m.duration = 12;
  const mat = glass(0x8FE6D4, 0.55, { side: THREE.FrontSide, depthWrite: true });
  const single = blob(0.25, mat, 0);
  single.scale.set(1, 0.55, 1);
  const a = blob(0.205, mat, 1), b = blob(0.205, mat, 2);
  a.scale.set(1, 0.6, 1); b.scale.set(1, 0.6, 1);
  const nMat = M(0x7B5CFF, { roughness: 0.35 });
  const n1 = sphere(0.06, nMat), n2 = sphere(0.06, nMat);
  const vac = sphere(0.028, M(0xF2A65A));
  vac.position.set(-0.1, 0, 0.08);
  m.group.add(single, a, b, n1, n2, vac);
  const f0 = eyes(0.055, 0.03); f0.position.set(0.05, 0.06, 0.2); single.add(f0); f0.scale.set(1, 1 / 0.55, 1);
  [a, b].forEach((cell) => { const f = eyes(0.045, 0.025); f.position.set(0, 0.06, 0.17); f.scale.set(1, 1 / 0.6, 1); cell.add(f); });
  m.tag(single, 'Amoeba', 'A single-celled organism.');
  m.tag(a, 'Daughter cell', 'Each daughter cell is identical to the parent.');
  m.tag(b, 'Daughter cell', 'Each daughter cell is identical to the parent.');
  m.tag(n1, 'Nucleus', 'The nucleus divides into two before the cell splits.');
  m.tag(n2, 'Nucleus', 'The nucleus divides into two before the cell splits.');
  m.update = (t) => {
    const s1 = ease(seg(t, 3, 6));           // nucleus divides, cell stretches
    const s2 = ease(seg(t, 6, 9));           // pinching
    const s3 = ease(seg(t, 9, 10.5));        // separate
    const stretched = t < 6;
    single.visible = stretched; a.visible = b.visible = !stretched;
    single.scale.set(lerp(1, 1.25, s1), 0.55, lerp(1, 0.9, s1));
    single.userData.wobble(t, 1 - s1 * 0.6);
    const d = t < 6 ? 0 : lerp(0.1, 0.2, s2) + 0.1 * s3;
    a.position.x = -d; b.position.x = d;
    a.userData.wobble(t, 0.6); b.userData.wobble(t + 1, 0.6);
    const nd = t < 6 ? lerp(0, 0.1, s1) : d;
    n1.position.set(-nd, 0, 0.02); n2.position.set(nd, 0, 0.02);
    n1.scale.setScalar(lerp(1, 0.8, s1)); n2.scale.setScalar(lerp(1, 0.8, s1));
    n2.visible = t >= 3;
    vac.position.x = -0.1 - d * 0.6;
  };
  return m;
}

// =====================================================================
// 4.2  Female and male reproductive systems (front view)
// =====================================================================
const PINK = 0xFFA3B5, DEEP = 0xE8657F;

function femaleSystem(m, parent) {
  const tissue = M(PINK, { roughness: 0.45 });
  // Uterus: pear shape made with a lathe
  const prof = [
    [0.0, 0.215], [0.07, 0.212], [0.13, 0.19], [0.165, 0.14], [0.165, 0.08],
    [0.14, 0.02], [0.1, -0.04], [0.065, -0.085], [0.05, -0.11], [0.0, -0.11],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  const uterus = mesh(new THREE.LatheGeometry(prof, 72), tissue);
  uterus.scale.z = 0.6;
  // Uterus cavity (visible lining) — a slightly darker inner shape in front
  const cav = mesh(new THREE.LatheGeometry(prof.map((p) => new THREE.Vector2(p.x * 0.55, p.y * 0.8 + 0.03)), 32), M(DEEP));
  cav.scale.z = 0.62;
  cav.position.z = 0.03;
  const uterusG = new THREE.Group(); uterusG.add(uterus, cav);
  const cervix = mesh(new THREE.CylinderGeometry(0.055, 0.05, 0.04, 32), M(DEEP));
  cervix.position.y = -0.13; cervix.scale.z = 0.7;
  const vagina = mesh(new THREE.CylinderGeometry(0.048, 0.058, 0.24, 32, 1, true), M(0xFFB8C4, { side: THREE.DoubleSide }));
  vagina.position.y = -0.27; vagina.scale.z = 0.7;

  const tubeMat = M(PINK, { roughness: 0.45, transparent: true, opacity: 0.8 });
  const ovMat = M(0xFFD3B0, { roughness: 0.6 });
  const curves = {};
  const tubes = new THREE.Group(), ovaries = new THREE.Group(), fimbs = new THREE.Group();
  [-1, 1].forEach((s) => {
    const c = new THREE.CatmullRomCurve3([
      V(0.13 * s, 0.17), V(0.24 * s, 0.215), V(0.35 * s, 0.205), V(0.42 * s, 0.13), V(0.41 * s, 0.05),
    ]);
    curves[s < 0 ? 'left' : 'right'] = c;
    tubes.add(tube(c, 0.017, tubeMat));
    const f = new THREE.Group();
    const cone = mesh(new THREE.ConeGeometry(0.04, 0.05, 24, 1, true), M(PINK, { side: THREE.DoubleSide }));
    f.add(cone);
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * Math.PI * 2;
      const fing = mesh(new THREE.CapsuleGeometry(0.006, 0.03, 4, 10), M(DEEP));
      fing.position.set(Math.cos(a) * 0.04, -0.035, Math.sin(a) * 0.04);
      fing.rotation.set(Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5);
      f.add(fing);
    }
    f.position.set(0.405 * s, 0.035, 0);
    fimbs.add(f);
    const o = new THREE.Group();
    const ob = sphere(0.055, ovMat); ob.scale.set(1.35, 0.8, 0.8); o.add(ob);
    [[0.03, 0.03, 0.03], [-0.035, 0.02, 0.035], [0.0, -0.025, 0.04], [0.05, -0.01, 0.02], [-0.05, -0.015, 0.02]].forEach(([x, y, z], k) => {
      const fol = sphere(0.012 + (k % 2) * 0.005, M(0xFFF1D6, { roughness: 0.3 }), 16); fol.position.set(x, y, z); o.add(fol);
    });
    o.position.set(0.31 * s, 0.035, 0.01);
    ovaries.add(o);
  });
  const ligG = new THREE.Group();
  [-1, 1].forEach((s) => ligG.add(cylinderBetween(V(0.14 * s, 0.08), V(0.27 * s, 0.035), 0.007, 0.007, M(0xE2B0B8))));
  parent.add(ligG);

  m.tag(ovaries, 'Ovary', 'Produces ova (egg cells) and the female hormones oestrogen and progesterone.', V(-0.31, 0.08, 0.05), parent, '#C45AB3');
  m.tag(tubes, 'Fallopian tube', 'Carries the ovum from the ovary to the uterus. Fertilisation happens here.', V(0.27, 0.24, 0.02), parent, '#C45AB3');
  m.tag(fimbs, 'Funnel (fimbriae)', 'Finger-like ends that catch the ovum when it is released.', V(0.43, -0.03, 0.04), parent, '#C45AB3');
  m.tag(uterusG, 'Uterus', 'The womb, where the embryo is implanted and grows into a foetus.', V(0, 0.07, 0.12), parent, '#C45AB3');
  m.tag(cervix, 'Cervix', 'Ring of muscle at the opening of the uterus.', V(0.1, -0.15, 0.05), parent, '#C45AB3');
  m.tag(vagina, 'Vagina', 'Receives sperm and is the birth canal.', V(0.09, -0.33, 0.05), parent, '#C45AB3');
  return { curves, tubeMat, ovaries };
}

function maleSystem(m, parent) {
  const bladder = sphere(0.1, glass(0xF2E29B, 0.45, { depthWrite: true }));
  bladder.position.set(0, 0.22, -0.02);
  const prostate = sphere(0.05, M(0xFFB98A));
  prostate.position.set(0, 0.085, -0.02);
  prostate.scale.set(1.2, 0.9, 1);
  const sv = new THREE.Group();
  [-1, 1].forEach((s) => {
    const c = mesh(new THREE.CapsuleGeometry(0.022, 0.07, 6, 12), M(0xFFC977));
    c.position.set(0.085 * s, 0.14, -0.07);
    c.rotation.z = -0.6 * s;
    sv.add(c);
  });
  const urethraCurve = new THREE.CatmullRomCurve3([V(0, 0.13, -0.02), V(0, 0.04, -0.02), V(0, -0.02, 0.05), V(0, -0.12, 0.1), V(0, -0.27, 0.1)]);
  const urethra = tube(urethraCurve, 0.011, M(0xF5D06B));
  const penis = mesh(new THREE.CapsuleGeometry(0.042, 0.2, 8, 20), glass(0xFFB59E, 0.55, { depthWrite: false }));
  penis.position.set(0, -0.15, 0.1);
  const scrotum = sphere(0.13, glass(0xFFB59E, 0.35));
  scrotum.scale.set(1.25, 0.85, 0.75);
  scrotum.position.set(0, -0.22, -0.02);
  const testes = new THREE.Group();
  const ducts = new THREE.Group();
  [-1, 1].forEach((s) => {
    const te = sphere(0.045, M(0xFFC2D0));
    te.scale.set(0.85, 1.15, 0.85);
    te.position.set(0.075 * s, -0.22, -0.02);
    testes.add(te);
    const c = new THREE.CatmullRomCurve3([
      V(0.075 * s, -0.17, -0.02), V(0.15 * s, -0.05, 0.0), V(0.17 * s, 0.15, 0.02), V(0.12 * s, 0.32, 0.0),
      V(0.05 * s, 0.3, -0.1), V(0.06 * s, 0.17, -0.09), V(0.02 * s, 0.1, -0.04),
    ]);
    ducts.add(tube(c, 0.01, M(0x4F8BFF)));
  });
  m.tag(testes, 'Testis', 'Produces sperm and the male hormone testosterone.', V(-0.17, -0.27, 0.05), parent, '#3B6FD8');
  m.tag(scrotum, 'Scrotum', 'Holds the testes outside the body at a slightly lower temperature, best for sperm production.', V(0.2, -0.3, 0.05), parent, '#3B6FD8');
  m.tag(ducts, 'Sperm duct', 'Carries sperm from the testis to the urethra.', V(0.25, 0.12, 0.03), parent, '#3B6FD8');
  m.tag(sv, 'Seminal vesicle', 'Produces a fluid that gives sperm energy. It forms part of the semen.', V(-0.22, 0.17, -0.05), parent, '#3B6FD8');
  m.tag(prostate, 'Prostate gland', 'Produces a fluid that mixes with sperm to form semen.', V(0.11, 0.04, 0.03), parent, '#3B6FD8');
  m.tag(urethra, 'Urethra', 'Tube that carries semen (and urine) out of the body.', V(-0.1, -0.06, 0.12), parent, '#3B6FD8');
  m.tag(penis, 'Penis', 'Delivers sperm into the female reproductive system.', V(0.08, -0.2, 0.14), parent, '#3B6FD8');
  m.tag(bladder, 'Urinary bladder', 'Stores urine. It is NOT a reproductive organ, but it shares the urethra.', V(0, 0.33, 0.02), parent, '#8A8F9C');
}

function buildReproSystems() {
  const m = kit('flat');
  const fem = new THREE.Group(), mal = new THREE.Group();
  m.group.add(fem, mal);
  femaleSystem(m, fem);
  maleSystem(m, mal);
  mal.visible = false;
  m.variants = ['Female', 'Male'];
  m.variant = 0;
  m.setVariant = (i) => { m.variant = i; fem.visible = i === 0; mal.visible = i === 1; };
  return m;
}

function animOvulation() {
  const m = kit('flat');
  m.duration = 12;
  const fem = new THREE.Group(); m.group.add(fem);
  const { curves, tubeMat, ovaries } = femaleSystem(m, fem);
  tubeMat.opacity = 0.45; tubeMat.depthWrite = false;
  m.setLabels(true);
  const ovum = sphere(0.026, M(0xFFF1C9, { emissive: 0xFFD27A, emissiveIntensity: 0.35 }));
  fem.add(ovum);
  m.tag(ovum, 'Ovum', 'The female gamete (egg cell). It has no tail and moves with the help of cilia.');
  const sperm = [0, 1, 2].map(() => { const s = makeSperm(0.45); fem.add(s); return s; });
  const c = curves.left;
  const ovary = ovaries.children[0];
  const tmp = new THREE.Vector3(), tan = new THREE.Vector3();
  m.update = (t) => {
    // 0-3: ovum leaves ovary to funnel
    const k1 = ease(seg(t, 0.5, 3));
    const start = ovary.position.clone();
    const funnel = c.getPoint(1);
    if (t < 3) ovum.position.lerpVectors(start, funnel, k1);
    else {
      const u = lerp(1, 0.55, ease(seg(t, 3, 9)));
      ovum.position.copy(c.getPoint(u));
    }
    ovary.scale.setScalar(1 + 0.12 * Math.max(0, Math.sin(Math.min(t, 1.2) * Math.PI / 1.2)));
    // 9-12: sperm come up the tube from the uterus
    sperm.forEach((s, i) => {
      const k = ease(seg(t, 9, 11.6));
      s.visible = t > 9;
      const u = clamp01(lerp(0.02, 0.5 - i * 0.04, k));
      c.getPoint(u, tmp); c.getTangent(u, tan);
      s.position.copy(tmp).add(V(0, (i - 1) * 0.008, 0.01));
      s.rotation.z = Math.atan2(-tan.y, -tan.x) + Math.PI; // head points along +u
      s.userData.wiggle(t + i);
    });
  };
  return m;
}

// =====================================================================
// 4.3  Menstrual cycle wheel
// =====================================================================
const PHASES = [
  // KSSM Form 1 phases (match the 4.3 lesson video)
  { name: 'Menstrual phase (Day 1–5)', from: 1, to: 5, color: 0xD9415A, info: 'The thick uterus lining breaks down and flows out of the body with blood through the vagina.' },
  { name: 'Repair phase (Day 6–11)', from: 6, to: 11, color: 0x6CC4A1, info: 'The uterus lining repairs itself and starts to thicken. A follicle develops in the ovary.' },
  { name: 'Fertile phase (Day 12–17)', from: 12, to: 17, color: 0xA98BE0, info: 'Ovulation happens around day 14: a mature ovum is released from the ovary. Fertilisation is most likely in these days.' },
  { name: 'Premenstrual phase (Day 18–28)', from: 18, to: 28, color: 0xF5C542, info: 'The uterus lining stays thick and full of blood vessels, ready for a fertilised ovum. With no fertilisation, menstruation starts again.' },
];
const dayAngle = (d) => Math.PI / 2 - (d - 1) * ((2 * Math.PI) / 28); // start of day d (clockwise from top)

function buildCycleCommon(m) {
  const step = (2 * Math.PI) / 28;
  PHASES.forEach((ph) => {
    const g = new THREE.Group();
    for (let d = ph.from; d <= ph.to; d++) {
      const a1 = dayAngle(d), a0 = a1 - step;
      g.add(sector(0.24, 0.4, a0 + 0.012, a1 - 0.012, 0.035, M(ph.color, { roughness: 0.4 })));
    }
    const mid = dayAngle((ph.from + ph.to) / 2) - step / 2;
    m.tag(g, ph.name, ph.info, V(Math.cos(mid) * 0.32, Math.sin(mid) * 0.32, 0.05));
  });
  // fertile phase outer ring
  // ovulation marker on day 14
  const om = dayAngle(14) - step / 2;
  const ovMark = sphere(0.028, M(0xFFFFFF, { emissive: 0xFFD27A, emissiveIntensity: 0.5 }), 24);
  ovMark.position.set(Math.cos(om) * 0.44, Math.sin(om) * 0.44, 0.03);
  m.tag(ovMark, 'Ovulation (Day 14)', 'A mature ovum is released from the ovary, in the middle of the fertile phase.', V(Math.cos(om) * 0.53, Math.sin(om) * 0.53 - 0.02, 0.04), m.group, '#A98BE0');
  // day ticks
  [1, 7, 14, 21, 28].forEach((d) => {
    const a = dayAngle(d) - step / 2;
    const s = makeLabel(`Day ${d}`, '#8A8F9C');
    s.scale.multiplyScalar(0.7);
    s.position.set(Math.cos(a) * 0.53, Math.sin(a) * 0.53 - 0.015, 0.02);
    s.userData.alwaysOn = true;
    m.group.add(s);
  });
  // base disc + pointer
  const disc = mesh(new THREE.CylinderGeometry(0.235, 0.235, 0.02, 64), M(0xFFFFFF, { roughness: 0.8 }));
  disc.rotation.x = Math.PI / 2; disc.position.z = 0.01;
  m.group.add(disc);
  const pointer = new THREE.Group();
  const needle = mesh(new THREE.ConeGeometry(0.018, 0.2, 16), M(0x1C2333));
  needle.position.y = 0.32;
  const hub = sphere(0.025, M(0x1C2333));
  const arm = cylinderBetween(V(0, 0), V(0, 0.22), 0.006, 0.006, M(0x1C2333));
  needle.rotation.z = Math.PI; // tip outward? keep tip pointing inward toward ring
  needle.rotation.z = 0;
  pointer.add(arm, needle, hub);
  pointer.position.z = 0.06;
  needle.scale.set(1, 0.4, 1);
  needle.position.y = 0.24;
  m.group.add(pointer);
  return { pointer, step };
}

function buildCycle() {
  const m = kit('flat');
  const { pointer } = buildCycleCommon(m);
  const center = makeLabel('28 days', '#C45AB3');
  center.position.set(0, -0.12, 0.05);
  center.userData.alwaysOn = true;
  m.group.add(center);
  m.update = (t) => { pointer.rotation.z = -((t / 28) % 1) * Math.PI * 2; };
  return m;
}

function animCycle() {
  const m = kit('flat');
  m.duration = 12;
  const { pointer } = buildCycleCommon(m);
  m.setLabels(false);
  // centre: uterus lining bar + ovary + ovum
  const wall = mesh(new THREE.BoxGeometry(0.22, 0.03, 0.03), M(PINK));
  wall.position.set(0, -0.11, 0.05);
  const lining = mesh(new THREE.BoxGeometry(0.22, 1, 0.03), M(0xB4475E));
  lining.position.set(0, -0.095, 0.05);
  const ovary = sphere(0.035, M(0xFFD3B0));
  ovary.scale.set(1.3, 0.85, 0.8);
  ovary.position.set(-0.08, 0.1, 0.05);
  const ovum = sphere(0.016, M(0xFFF1C9, { emissive: 0xFFD27A, emissiveIntensity: 0.5 }));
  const drops = [0, 1, 2, 3].map((i) => { const d = sphere(0.01, M(0xD9415A)); d.position.set(-0.06 + i * 0.04, -0.14, 0.05); return d; });
  const dayLabel = makeLabel('Day 1', '#C45AB3');
  dayLabel.userData.alwaysOn = true;
  dayLabel.position.set(0.06, 0.06, 0.06);
  m.group.add(wall, lining, ovary, ovum, dayLabel, ...drops);
  m.tag(lining, 'Uterus lining', 'Watch it get thinner during menstruation and thicker after.');
  let lastDay = 0;
  m.update = (t) => {
    const day = 1 + Math.floor((t / 12) * 28) % 28;
    const frac = (t / 12) * 28; // continuous day-1
    pointer.rotation.z = -((t / 12) % 1) * Math.PI * 2 - Math.PI * 2 / 56;
    if (day !== lastDay) { dayLabel.userData.setText(`Day ${day}`); lastDay = day; }
    let h;
    if (frac < 5) h = lerp(0.12, 0.02, frac / 5);
    else if (frac < 13) h = lerp(0.02, 0.06, (frac - 5) / 8);
    else h = lerp(0.06, 0.13, (frac - 13) / 15);
    lining.scale.y = h; lining.position.y = -0.095 + h / 2;
    drops.forEach((d, i) => {
      d.visible = frac < 5;
      d.position.y = -0.14 - ((frac * 0.9 + i * 0.37) % 1) * 0.07;
    });
    // ovum released around day 14
    const k = seg(frac, 13, 15.5);
    ovum.visible = frac > 13 && frac < 22;
    ovum.position.set(lerp(-0.08, 0.05, ease(k)), lerp(0.1, 0.14, Math.sin(k * Math.PI)), 0.07);
    ovary.scale.set(1.3 * (1 + 0.15 * Math.sin(seg(frac, 12.5, 14.5) * Math.PI)), 0.85, 0.8);
  };
  return m;
}

// =====================================================================
// 4.4  Fertilisation
// =====================================================================
function makeOvum() {
  const g = new THREE.Group();
  const cyto = sphere(0.17, M(0xFFE9B8, { roughness: 0.5 }), 48);
  const zona = sphere(0.19, glass(0xFFF6DD, 0.28), 48);
  const nucleus = sphere(0.05, M(0xFF9B3D, { roughness: 0.35 }));
  nucleus.position.set(0.04, 0.03, 0.13);
  const corona = new THREE.Group();
  const cm = M(0xFFE0A3);
  for (let i = 0; i < 40; i++) {
    const phi = Math.acos(1 - (2 * (i + 0.5)) / 40), th = Math.PI * (1 + Math.sqrt(5)) * i;
    const c = sphere(0.014, cm, 10);
    c.position.setFromSphericalCoords(0.215, phi, th);
    corona.add(c);
  }
  g.add(cyto, zona, nucleus, corona);
  g.userData = { cyto, zona, nucleus, corona };
  return g;
}

function buildFertilisation() {
  const m = kit('stand');
  const ov = makeOvum();
  m.group.add(ov);
  m.tag(ov.userData.cyto, 'Ovum (egg cell)', 'The female gamete. It is large, round and has no tail. Its cytoplasm stores food.', V(-0.12, 0.2, 0.1));
  m.tag(ov.userData.nucleus, 'Nucleus', 'Carries genetic material. It fuses with the sperm nucleus during fertilisation.', V(0.06, 0.09, 0.18));
  m.tag(ov.userData.zona, 'Protective layer', 'A jelly-like layer around the ovum. Once one sperm enters, it stops other sperm from entering.', V(0.17, 0.2, 0.05));
  const sperm = [];
  for (let i = 0; i < 6; i++) {
    const s = makeSperm(1);
    const a = (i / 6) * Math.PI * 2 + 0.3;
    s.userData.a = a;
    m.group.add(s);
    sperm.push(s);
  }
  m.tag(sperm[0], 'Sperm', 'The male gamete. The head contains the nucleus, and the tail helps it swim.', V(0.4, 0.06, 0.05));
  sperm.slice(1).forEach((s) => { s.traverse((o) => (o.userData.part = sperm[0].userData.part)); });
  m.update = (t) => {
    sperm.forEach((s, i) => {
      const a = s.userData.a + Math.sin(t * 0.3 + i) * 0.15;
      const r = 0.3 + 0.025 * Math.sin(t * 2 + i * 1.7);
      s.position.set(Math.cos(a) * r, Math.sin(a) * r * 0.6, Math.sin(a * 2) * 0.1);
      s.rotation.set(0, 0, a + Math.PI);
      s.userData.wiggle(t + i);
    });
    ov.rotation.y = t * 0.1;
  };
  return m;
}

function animFertilisation() {
  const m = kit('stand');
  m.duration = 12;
  const ov = makeOvum();
  m.group.add(ov);
  m.tag(ov, 'Ovum', 'The female gamete.');
  const sperm = [];
  for (let i = 0; i < 7; i++) {
    const s = makeSperm(1);
    const a = (i / 7) * Math.PI * 2 + 0.2;
    s.userData.dir = V(Math.cos(a), Math.sin(a) * 0.7, Math.sin(a * 3) * 0.3).normalize();
    m.group.add(s); sperm.push(s);
  }
  m.tag(sperm[0], 'Sperm', 'Only one sperm fertilises the ovum.');
  // cleavage cells
  const cellMat = M(0xFFE9B8, { roughness: 0.45 });
  const cells = [];
  for (let i = 0; i < 8; i++) { const c = sphere(0.1, cellMat); m.group.add(c); cells.push(c); }
  const cluster = new THREE.Group(); m.group.add(cluster);
  m.tag(cells[0], 'Zygote → embryo', 'The zygote divides again and again to form a ball of cells called an embryo.');
  cells.forEach((c) => (c.userData.part = cells[0].userData.part));
  // uterus wall
  const wallGeo = new THREE.BoxGeometry(0.9, 0.08, 0.5, 30, 1, 16);
  const wp = wallGeo.attributes.position;
  for (let i = 0; i < wp.count; i++) if (wp.getY(i) > 0) wp.setY(i, wp.getY(i) + 0.015 * Math.sin(wp.getX(i) * 30) * Math.cos(wp.getZ(i) * 25));
  wallGeo.computeVertexNormals();
  const wall = mesh(wallGeo, M(0xC25B6E, { transparent: true, opacity: 1 }));
  wall.position.y = -0.36;
  m.group.add(wall);
  m.tag(wall, 'Uterus wall', 'The embryo is implanted in the thick lining of the uterus.');
  const offsets = {
    1: [V(0, 0, 0)],
    2: [V(-0.06, 0, 0), V(0.06, 0, 0)],
    4: [V(-0.06, 0.05, 0), V(0.06, 0.05, 0), V(-0.06, -0.05, 0.02), V(0.06, -0.05, -0.02)],
    8: [V(-0.05, 0.05, 0.05), V(0.05, 0.05, 0.05), V(-0.05, -0.05, 0.05), V(0.05, -0.05, 0.05),
      V(-0.05, 0.05, -0.05), V(0.05, 0.05, -0.05), V(-0.05, -0.05, -0.05), V(0.05, -0.05, -0.05)],
  };
  const radius = { 1: 0.15, 2: 0.095, 4: 0.075, 8: 0.06 };
  m.update = (t) => {
    // sperm
    sperm.forEach((s, i) => {
      const winner = i === 0;
      let r;
      if (t < 3) r = lerp(0.8, 0.23, ease(seg(t, 0, 3)));
      else r = winner ? lerp(0.23, 0.05, ease(seg(t, 3, 4.5))) : 0.23 + 0.01 * Math.sin(t * 9 + i);
      s.position.copy(s.userData.dir).multiplyScalar(r);
      s.lookAt(0, 0, 0); s.rotateY(-Math.PI / 2);
      s.userData.wiggle(t + i, t < 3 || !winner ? 1 : 0.3);
      s.visible = t < 6 && !(winner && t > 4.5);
      const fade = 1 - seg(t, 4.5, 6);
      s.scale.setScalar(winner ? 1 : fade);
    });
    // ovum flash
    const flash = Math.sin(seg(t, 4, 5.5) * Math.PI);
    ov.userData.zona.material.opacity = 0.28 + 0.4 * flash;
    ov.userData.nucleus.scale.setScalar(1 + 0.5 * flash);
    ov.visible = t < 6;
    ov.rotation.y = t * 0.15;
    // cleavage
    let n = 0;
    if (t >= 6) n = t < 7 ? 1 : t < 8 ? 2 : t < 9 ? 4 : 8;
    const drop = ease(seg(t, 9.5, 11.5));
    cells.forEach((c, i) => {
      c.visible = i < n;
      if (!c.visible) return;
      const p = offsets[n][i];
      c.position.copy(p).multiplyScalar(lerp(1.15, 1, seg(t % 1, 0, 0.5)));
      c.position.y += lerp(0, -0.24, drop);
      c.scale.setScalar(radius[n] / 0.1 * lerp(1, 0.7, drop));
    });
    wall.visible = t > 9.3;
    wall.position.y = lerp(-0.6, -0.36, ease(seg(t, 9.3, 9.9)));
  };
  return m;
}

// =====================================================================
// 4.5  Foetus in the uterus
// =====================================================================
function foetusScene(m) {
  const outer = mesh(new THREE.SphereGeometry(0.4, 48, 32, (3 * Math.PI) / 4, 1.5 * Math.PI), M(PINK, { side: THREE.DoubleSide }));
  const inner = mesh(new THREE.SphereGeometry(0.37, 48, 32, (3 * Math.PI) / 4, 1.5 * Math.PI), M(0xB4475E, { side: THREE.BackSide }));
  outer.scale.set(1, 1.1, 0.9); inner.scale.copy(outer.scale);
  const uterus = new THREE.Group(); uterus.add(outer, inner);
  const cervix = mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.1, 32), M(DEEP));
  cervix.position.y = -0.46;
  const fluid = sphere(0.335, glass(0x9FD3F0, 0.16), 40);
  fluid.scale.copy(outer.scale);
  // placenta on upper inner wall
  const pdir = V(0.55, 0.7, -0.45).normalize();
  const placenta = mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.045, 32), M(0xC93F5D, { roughness: 0.8 }));
  placenta.position.copy(pdir).multiplyScalar(0.33);
  placenta.quaternion.setFromUnitVectors(V(0, 1, 0), pdir.clone().negate());
  // foetus (curled, head down)
  const skin = M(0xF7A98A, { roughness: 0.6 });
  const foetus = new THREE.Group();
  const head = sphere(0.09, skin); head.position.set(-0.02, -0.17, 0.02);
  const body = sphere(0.1, skin); body.scale.set(0.85, 1.15, 0.8); body.position.set(0.02, 0.01, 0);
  body.rotation.z = 0.35;
  const limb = (a, b, r) => foetus.add(cylinderBetween(a, b, r, r * 0.85, skin));
  limb(V(-0.04, -0.03, 0.07), V(-0.08, -0.1, 0.1), 0.022);
  limb(V(0.05, -0.02, 0.07), V(-0.03, -0.09, 0.11), 0.022);
  limb(V(0.06, 0.11, 0.05), V(-0.07, 0.07, 0.1), 0.03);
  limb(V(-0.07, 0.07, 0.1), V(-0.02, -0.02, 0.12), 0.026);
  limb(V(0.1, 0.1, -0.02), V(0.0, 0.14, 0.06), 0.03);
  [[-0.02, -0.02, 0.13], [0, 0.14, 0.07]].forEach(([x, y, z]) => { const f = sphere(0.024, skin, 12); f.position.set(x, y, z); foetus.add(f); });
  const ear = sphere(0.022, skin, 16); ear.scale.set(0.6, 1, 0.5); ear.position.set(0.06, -0.16, 0.03);
  const lid = mesh(new THREE.TorusGeometry(0.016, 0.004, 8, 20, Math.PI), M(0xC98872));
  lid.position.set(-0.05, -0.15, 0.1); lid.rotation.set(0.2, -0.4, Math.PI);
  foetus.add(head, body, ear, lid);
  const navel = V(0.0, 0.0, 0.08);
  const pp = placenta.position.clone().add(pdir.clone().multiplyScalar(-0.03));
  const cordCurve = new THREE.CatmullRomCurve3([pp, V(0.22, 0.2, 0.0), V(0.12, 0.08, 0.16), V(0.2, -0.02, 0.12), navel]);
  const cord = tube(cordCurve, 0.014, M(0xE9D7FF, { roughness: 0.4 }), 80, 10);
  const bubbles = new THREE.Group();
  for (let i = 0; i < 9; i++) {
    const b = sphere(0.008 + (i % 3) * 0.005, glass(0xFFFFFF, 0.5), 16);
    b.position.set(Math.sin(i * 2.1) * 0.22, Math.cos(i * 1.3) * 0.22, 0.12 + (i % 2) * 0.06);
    bubbles.add(b);
  }
  m.group.add(uterus, cervix, fluid, placenta, foetus, cord, bubbles);
  m.tag(uterus, 'Uterus wall', 'Thick muscular wall that protects the foetus and pushes the baby out during birth.', V(-0.33, 0.3, 0.1));
  m.tag(placenta, 'Placenta', 'Where oxygen and nutrients pass from mother to foetus, and carbon dioxide and waste pass back.', placenta.position.clone().add(V(0.0, 0.09, 0.08)));
  m.tag(cord, 'Umbilical cord', 'Connects the foetus to the placenta. It carries blood between them.', V(0.28, 0.0, 0.17));
  m.tag(foetus, 'Foetus', 'The developing baby. It gets everything it needs from the mother through the placenta.', V(-0.12, 0.08, 0.15));
  m.tag(fluid, 'Amniotic fluid', 'Fluid inside the amniotic sac that cushions the foetus from shock.', V(-0.18, -0.3, 0.2));
  m.tag(cervix, 'Cervix', 'Stays closed during pregnancy and opens during birth.', V(0.12, -0.48, 0.05));
  return { cordCurve, foetus, bubbles };
}

function buildFoetus() {
  const m = kit('stand');
  const { foetus, bubbles } = foetusScene(m);
  m.update = (t) => {
    foetus.rotation.y = Math.sin(t * 0.6) * 0.05;
    bubbles.children.forEach((b, i) => { b.position.y = ((Math.cos(i * 1.3) * 0.22 + t * 0.03 + 0.3) % 0.55) - 0.27; });
  };
  return m;
}

function animPlacenta() {
  const m = kit('stand');
  m.duration = 12;
  const { cordCurve } = foetusScene(m);
  m.setLabels(false);
  const mk = (color, n, dir, startAt, name, info) => {
    const arr = [];
    const mat = M(color, { emissive: color, emissiveIntensity: 0.6 });
    for (let i = 0; i < n; i++) {
      const s = sphere(0.016, mat, 12);
      s.userData = { off: i / n, dir, startAt };
      m.group.add(s); arr.push(s);
    }
    m.tag(arr[0], name, info);
    arr.forEach((s) => (s.userData.part = arr[0].userData.part));
    return arr;
  };
  const parts = [
    ...mk(0x3DD68C, 6, 1, 0, 'Oxygen & nutrients', 'Travel from the mother to the foetus.'),
    ...mk(0x4F8FE8, 5, -1, 3.5, 'Carbon dioxide & waste', 'Travel from the foetus back to the mother.'),
    ...mk(0xFF3B3B, 5, 1, 7, 'Harmful substances', 'Nicotine, alcohol and drugs can also pass through the placenta to the foetus.'),
  ];
  const legend = [['Nutrients & O₂', '#3DD68C', 0], ['CO₂ & waste', '#4F8FE8', 3.5], ['Nicotine, alcohol!', '#FF3B3B', 7]].map(([txt, c, at], i) => {
    const s = makeLabel(txt, c); s.userData.alwaysOn = true; s.userData.at = at;
    s.position.set(-0.12, 0.66 - i * 0.065, 0.15); m.group.add(s); return s;
  });
  const p = new THREE.Vector3();
  m.update = (t) => {
    parts.forEach((s) => {
      const { off, dir, startAt } = s.userData;
      s.visible = t >= startAt;
      if (!s.visible) return;
      let u = ((((t - startAt) * 0.25 + off) % 1) + 1) % 1;
      if (dir < 0) u = 1 - u;
      cordCurve.getPoint(u, p);
      s.position.copy(p);
      s.position.z += 0.02;
    });
    legend.forEach((s) => (s.visible = t >= s.userData.at));
  };
  return m;
}

// =====================================================================
// 4.6  Blocked Fallopian tube
// =====================================================================
function blockedScene(m) {
  const uterus = sphere(0.17, M(PINK)); uterus.scale.set(0.9, 1.1, 0.7); uterus.position.set(-0.48, 0, 0);
  const curve = new THREE.CatmullRomCurve3([V(-0.34, 0.02), V(-0.15, 0.07), V(0.05, 0.01), V(0.22, 0.06), V(0.36, 0.05)]);
  const tubeMesh = tube(curve, 0.04, glass(PINK, 0.42), 80, 20);
  const fimb = mesh(new THREE.ConeGeometry(0.075, 0.1, 20, 1, true), M(PINK, { side: THREE.DoubleSide, transparent: true, opacity: 0.6 }));
  fimb.rotation.z = Math.PI / 2; fimb.position.set(0.4, 0.05, 0);
  const ovary = sphere(0.07, M(0xFFD3B0)); ovary.scale.set(1.3, 0.85, 0.85); ovary.position.set(0.5, -0.07, 0);
  const ovum = sphere(0.03, M(0xFFF1C9, { emissive: 0xFFD27A, emissiveIntensity: 0.4 })); ovum.position.copy(curve.getPoint(0.88));
  const blockMat = M(0x6B2B2B, { emissive: 0x000000, transparent: true, opacity: 1 });
  const block = sphere(0.046, blockMat); block.scale.set(0.7, 1, 1); block.position.copy(curve.getPoint(0.5));
  const sperm = [0, 1, 2, 3, 4].map(() => { const s = makeSperm(0.55); m.group.add(s); return s; });
  m.group.add(uterus, tubeMesh, fimb, ovary, ovum, block);
  m.tag(block, 'Blocked section', 'A blockage (for example scar tissue after an infection) stops sperm from reaching the ovum. This is a common cause of infertility in women.', V(0.0, 0.1, 0.04));
  m.tag(tubeMesh, 'Fallopian tube', 'Normally the sperm and ovum meet here.', V(-0.2, 0.13, 0.02));
  m.tag(ovum, 'Ovum', 'Released from the ovary, but no sperm can reach it.', V(0.32, 0.11, 0.04));
  m.tag(ovary, 'Ovary', 'Produces ova.', V(0.53, -0.16, 0.04));
  m.tag(uterus, 'Uterus', 'Sperm enter the Fallopian tube from here.', V(-0.48, 0.2, 0.05));
  m.tag(sperm[0], 'Sperm', 'They swim up the tube but are stopped by the blockage.');
  sperm.forEach((s) => s.traverse((o) => (o.userData.part = sperm[0].userData.part)));
  return { curve, sperm, block, blockMat };
}

function placeSperm(curve, s, u, i, t) {
  const p = curve.getPoint(u), tan = curve.getTangent(u);
  s.position.copy(p).add(V(0, ((i % 3) - 1) * 0.014, ((i % 2) - 0.5) * 0.02));
  s.rotation.z = Math.atan2(tan.y, tan.x);
  s.userData.wiggle(t + i);
}

function buildBlocked() {
  const m = kit('flat');
  m.cam = [0, 0.1, 1.75];
  const { curve, sperm } = blockedScene(m);
  m.update = (t) => sperm.forEach((s, i) => placeSperm(curve, s, 0.44 - i * 0.05 + 0.01 * Math.sin(t * 6 + i), i, t));
  return m;
}

function animBlocked() {
  const m = kit('flat');
  m.duration = 12;
  const { curve, sperm, block, blockMat } = blockedScene(m);
  m.setLabels(false);
  const x = makeLabel('✕  No fertilisation', '#D9415A'); x.userData.alwaysOn = true;
  x.position.set(0.12, 0.17, 0.05); m.group.add(x);
  const fix = makeLabel('Surgery or IVF can help', '#3DAA7D'); fix.userData.alwaysOn = true;
  fix.position.set(0.0, -0.17, 0.05); m.group.add(fix);
  m.update = (t) => {
    sperm.forEach((s, i) => {
      const target = 0.44 - i * 0.05;
      let u = lerp(0.0, target, ease(seg(t, i * 0.3, 3.5)));
      if (t > 3.5) u = target + 0.012 * Math.sin(t * 8 + i * 2);
      placeSperm(curve, s, u, i, t);
    });
    const pulse = t > 3.5 && t < 9.5 ? 0.5 + 0.5 * Math.sin(t * 6) : 0;
    blockMat.emissive.setRGB(pulse * 0.6, 0, 0);
    blockMat.opacity = lerp(1, 0.25, seg(t, 9.5, 11));
    block.visible = true;
    x.visible = t > 7 && t < 9.5;
    fix.visible = t > 9.5;
  };
  return m;
}

// =====================================================================
// 4.7  Flower
// =====================================================================
function flowerScene(m) {
  const g = m.group;
  const green = M(0x4CC26A), lightGreen = M(0xA6E05A);
  const stem = cylinderBetween(V(0, -0.5), V(0, -0.17), 0.022, 0.026, green);
  const recept = sphere(0.055, green); recept.position.y = -0.16; recept.scale.set(1, 0.7, 1);
  // sepals
  const sepals = new THREE.Group();
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.3;
    const s = sphere(0.06, green, 16); s.scale.set(0.5, 1.4, 0.18);
    s.position.set(Math.cos(a) * 0.06, -0.2, Math.sin(a) * 0.06);
    s.lookAt(Math.cos(a) * 0.4, -0.45, Math.sin(a) * 0.4); s.rotateX(Math.PI / 2);
    sepals.add(s);
  }
  // petals (front ones removed to show the inside, like a cross-section)
  const petalMat = M(0xFFFFFF, { vertexColors: true, side: THREE.DoubleSide, transparent: true, opacity: 1, roughness: 0.4, sheen: 1, sheenColor: new THREE.Color(0xFFD6E0) });
  const petals = new THREE.Group();
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    if (Math.sin(a) > 0.55) continue; // cut-away facing the viewer (+z)
    const p = sphere(0.1, petalMat, 40); p.scale.set(0.9, 2.2, 0.14);
    if (!p.geometry.attributes.color) {
      const pos = p.geometry.attributes.position, col = [];
      const base = new THREE.Color(0xF0285A), tip = new THREE.Color(0xFF9DB4), cc = new THREE.Color();
      for (let k = 0; k < pos.count; k++) { cc.copy(base).lerp(tip, clamp01((pos.getY(k) + 0.1) / 0.2)); col.push(cc.r, cc.g, cc.b); }
      p.geometry.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    }
    const pivot = new THREE.Group();
    pivot.position.set(0, -0.13, 0);
    pivot.rotation.y = -a + Math.PI / 2;
    p.position.set(0, 0.18, 0);
    const tilt = new THREE.Group(); tilt.rotation.x = -0.7; tilt.add(p);
    pivot.add(tilt);
    petals.add(pivot);
  }
  // pistil
  const ovaryMat = glass(0x7FC46A, 0.55, { depthWrite: false });
  const ovary = sphere(0.065, ovaryMat); ovary.scale.set(1, 1.25, 1); ovary.position.y = -0.07;
  const ovules = new THREE.Group();
  [[0, -0.1, 0.02], [0.025, -0.07, 0.02], [-0.025, -0.07, 0.02], [0.0, -0.04, 0.02], [0.015, -0.1, -0.02]].forEach(([x, y, z]) => {
    const o = sphere(0.013, M(0xFFF3B0), 12); o.position.set(x, y, z); ovules.add(o);
  });
  const style = cylinderBetween(V(0, 0.0), V(0, 0.25), 0.012, 0.009, lightGreen);
  const stigma = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const l = sphere(0.022, M(0xD9E86B, { roughness: 0.9 }), 14);
    l.position.set(Math.cos(a) * 0.018, 0.265, Math.sin(a) * 0.018);
    stigma.add(l);
  }
  // stamens
  const filaments = new THREE.Group(), anthers = new THREE.Group();
  const antherTips = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.25;
    const base = V(Math.cos(a) * 0.045, -0.12, Math.sin(a) * 0.045);
    const tip = V(Math.cos(a) * 0.13, 0.15, Math.sin(a) * 0.13);
    filaments.add(cylinderBetween(base, tip, 0.006, 0.005, M(0xF7F1D5)));
    const an = mesh(new THREE.CapsuleGeometry(0.013, 0.035, 6, 12), M(0xFFB21E, { roughness: 0.7 }));
    an.position.copy(tip).add(V(0, 0.02, 0));
    for (let k = 0; k < 4; k++) {
      const d = sphere(0.0045, M(0xFFE066, { roughness: 0.8 }), 8);
      d.position.set(Math.cos(k * 1.7) * 0.013, -0.015 + k * 0.012, Math.sin(k * 1.7) * 0.013);
      an.add(d);
    }
    anthers.add(an); antherTips.push(an.position.clone());
  }
  g.add(stem, recept, sepals, petals, ovary, ovules, style, stigma, filaments, anthers);
  m.tag(petals, 'Petal', 'Brightly coloured to attract insects for pollination.', V(-0.27, 0.2, -0.1), g, '#E8506A');
  m.tag(sepals, 'Sepal', 'Green leaf-like parts that protect the flower when it is a bud.', V(0.16, -0.27, 0.05), g, '#4E9A3A');
  m.tag(anthers, 'Anther', 'Part of the stamen (male). Produces pollen grains, the male gametes.', V(0.18, 0.21, 0.08), g, '#F2A81D');
  m.tag(filaments, 'Filament', 'Part of the stamen (male). A stalk that holds up the anther.', V(0.17, 0.05, 0.1), g, '#F2A81D');
  m.tag(stigma, 'Stigma', 'Part of the pistil (female). Its sticky surface receives pollen grains.', V(-0.05, 0.31, 0.03), g, '#7FC46A');
  m.tag(style, 'Style', 'Part of the pistil (female). Joins the stigma to the ovary; the pollen tube grows through it.', V(-0.09, 0.12, 0.04), g, '#7FC46A');
  m.tag(ovary, 'Ovary', 'Part of the pistil (female). Contains ovules. After fertilisation it becomes the fruit.', V(-0.12, -0.04, 0.08), g, '#7FC46A');
  m.tag(ovules, 'Ovule', 'Contains the female gamete. After fertilisation it becomes the seed.', V(0.08, -0.12, 0.1), g, '#7FC46A');
  return { petals, petalMat, ovary, ovaryMat, ovules, stigma, antherTips };
}

function buildFlower() {
  const m = kit('stand');
  const f = flowerScene(m);
  m.update = (t) => { f.petals.rotation.y = Math.sin(t * 0.4) * 0.03; };
  return m;
}

function makeBee() {
  const g = new THREE.Group();
  const body = sphere(0.035, M(0xF5C02A), 20); body.scale.set(1.5, 1, 1);
  const s1 = mesh(new THREE.TorusGeometry(0.032, 0.008, 8, 20), M(0x222222)); s1.rotation.y = Math.PI / 2; s1.position.x = -0.01;
  const s2 = s1.clone(); s2.position.x = -0.03; s2.scale.setScalar(0.85);
  const head = sphere(0.022, M(0x222222), 14); head.position.x = 0.05;
  const wMat = glass(0xE6F4FF, 0.6);
  const w1 = sphere(0.035, wMat, 12); w1.scale.set(1, 0.15, 0.55); w1.position.set(0, 0.04, 0.03);
  const w2 = w1.clone(); w2.position.z = -0.03;
  const face = eyes(0.011, 0.009); face.position.set(0.068, 0.006, 0); face.rotation.y = Math.PI / 2;
  g.add(body, s1, s2, head, w1, w2, face);
  g.userData = { w1, w2 };
  return g;
}

function animPollination() {
  const m = kit('stand');
  m.duration = 12;
  const f = flowerScene(m);
  m.setLabels(false);
  const bee = makeBee(); m.group.add(bee);
  m.tag(bee, 'Bee', 'An insect that carries pollen from anthers to stigmas.');
  const pollen = [];
  for (let i = 0; i < 6; i++) { const p = sphere(0.009, M(0xFFD23F, { emissive: 0xFFB000, emissiveIntensity: 0.5 }), 10); m.group.add(p); pollen.push(p); }
  m.tag(pollen[0], 'Pollen grain', 'Contains the male gamete.');
  pollen.forEach((p) => (p.userData.part = pollen[0].userData.part));
  // pollen tube grows from the stigma down the style to one ovule
  const target = f.ovules.children[3].position.clone();
  const tubeCurve = new THREE.CatmullRomCurve3([V(0.01, 0.26, 0.01), V(0.015, 0.15, 0.012), V(0.008, 0.02, 0.015), target.clone()]);
  const tubeGeo = new THREE.TubeGeometry(tubeCurve, 60, 0.005, 6, false);
  const ptube = mesh(tubeGeo, M(0xFF8A1F, { emissive: 0xFF6A00, emissiveIntensity: 0.4 }));
  m.group.add(ptube);
  m.tag(ptube, 'Pollen tube', 'Grows from the pollen grain down the style to the ovule, carrying the male nucleus.');
  const nucleus = sphere(0.009, M(0x3B6FD8, { emissive: 0x3B6FD8, emissiveIntensity: 0.6 }), 10); m.group.add(nucleus);
  const seedOvule = f.ovules.children[3];
  const seedMat = seedOvule.material.clone(); seedOvule.material = seedMat;
  const anther = f.antherTips[1].clone().add(V(0.03, 0.04, 0));
  const stigmaP = V(0.03, 0.3, 0.02);
  const start = V(0.6, 0.45, 0.25), away = V(-0.6, 0.5, 0.3);
  const total = 60 * 6;
  m.update = (t) => {
    // bee path
    let bp;
    if (t < 2) bp = start.clone().lerp(anther, ease(seg(t, 0, 2)));
    else if (t < 3.3) bp = anther.clone().add(V(0, 0.005 * Math.sin(t * 20), 0));
    else if (t < 4.6) bp = anther.clone().lerp(stigmaP, ease(seg(t, 3.3, 4.6)));
    else if (t < 5.4) bp = stigmaP.clone();
    else bp = stigmaP.clone().lerp(away, ease(seg(t, 5.4, 7)));
    bee.position.copy(bp);
    bee.visible = t < 7;
    bee.rotation.y = t < 3.3 ? Math.PI * 0.85 : t < 5.4 ? Math.PI * 1.1 : Math.PI * 0.1;
    const flap = Math.sin(t * 60) * 0.6;
    bee.userData.w1.rotation.x = flap; bee.userData.w2.rotation.x = -flap;
    // pollen: on anther → on bee → on stigma
    pollen.forEach((p, i) => {
      const off = V(Math.cos(i) * 0.02, -0.025 + (i % 2) * 0.01, Math.sin(i * 2) * 0.02);
      if (t < 2.5) { p.position.copy(f.antherTips[1]).add(V(off.x * 0.5, 0.02, off.z * 0.5)); }
      else if (t < 4.8) { p.position.copy(bee.position).add(off); }
      else { p.position.copy(V(0, 0.285, 0)).add(V(off.x * 0.8, 0.005, off.z * 0.8)); }
      p.visible = t < 11;
    });
    // pollen tube growth
    const g = ease(seg(t, 6.3, 9.3));
    ptube.visible = t > 6.3;
    tubeGeo.setDrawRange(0, Math.floor(g * 60) * 6 * 6);
    nucleus.visible = t > 6.3 && t < 10;
    tubeCurve.getPoint(Math.max(0.02, g), nucleus.position);
    void total;
    // fertilisation → seed and fruit
    const k = ease(seg(t, 9.5, 11.5));
    seedMat.color.lerpColors(new THREE.Color(0xFFF3B0), new THREE.Color(0x7A4A21), k);
    seedMat.emissive.setRGB(Math.sin(seg(t, 9.3, 10.3) * Math.PI) * 0.6, Math.sin(seg(t, 9.3, 10.3) * Math.PI) * 0.4, 0);
    seedOvule.scale.setScalar(lerp(1, 1.8, k));
    f.ovary.scale.set(lerp(1, 1.6, k), lerp(1.25, 1.8, k), lerp(1, 1.6, k));
    f.ovaryMat.color.lerpColors(new THREE.Color(0x7FC46A), new THREE.Color(0xF08A24), k);
    f.ovaryMat.opacity = lerp(0.55, 0.8, k);
    f.petalMat.opacity = lerp(1, 0.15, k);
  };
  return m;
}

// =====================================================================
// Registry
// =====================================================================
const MODELS = {
  fission: buildFission,
  'female-system': buildReproSystems,
  'cycle-wheel': buildCycle,
  fertilisation: buildFertilisation,
  foetus: buildFoetus,
  'blocked-tube': buildBlocked,
  flower: buildFlower,
};
const ANIMS = {
  fission: animFission,
  'ovulation-journey': animOvulation,
  cycle: animCycle,
  fertilisation: animFertilisation,
  'placenta-exchange': animPlacenta,
  blocked: animBlocked,
  pollination: animPollination,
};

export function createModel(id) {
  const fn = MODELS[id];
  if (!fn) throw new Error('Unknown model ' + id);
  const m = fn();
  if (id !== 'cycle-wheel') addShadow(m);
  return m;
}
export function createAnimation(id) {
  const fn = ANIMS[id];
  if (!fn) throw new Error('Unknown animation ' + id);
  const m = fn();
  m.duration = m.duration || 12;
  if (!['cycle', 'fertilisation', 'pollination'].includes(id)) addShadow(m);
  return m;
}

// ---------------------------------------------------------------------
// Blender pipeline: load a .glb exported from Blender as a model.
// Each named object in Blender becomes a tappable part. Add a custom
// property "info" to an object in Blender (Object Properties → Custom
// Properties) and it will appear as the explanation when tapped.
// Animations made in Blender play automatically.
// ---------------------------------------------------------------------
export async function loadGLBModel(url, pose = 'stand') {
  const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
  const gltf = await new GLTFLoader().loadAsync(url);
  const m = kit(pose);
  const root = gltf.scene;
  // normalise size to ~0.8 units and centre it
  const box = new THREE.Box3().setFromObject(root);
  const size = box.getSize(new THREE.Vector3()).length();
  const c = box.getCenter(new THREE.Vector3());
  root.position.sub(c);
  const holder = new THREE.Group();
  holder.add(root);
  holder.scale.setScalar(0.8 / (size || 1));
  m.group.add(holder);
  root.traverse((o) => {
    if (o.isMesh && o.name) {
      const info = (o.userData && o.userData.info) || (o.parent && o.parent.userData && o.parent.userData.info) || '';
      m.tag(o, o.name.replace(/[_.]/g, ' '), info);
    }
  });
  let mixer = null;
  if (gltf.animations && gltf.animations.length) {
    mixer = new THREE.AnimationMixer(root);
    gltf.animations.forEach((a) => mixer.clipAction(a).play());
  }
  let last = 0;
  m.update = (t) => { if (mixer) mixer.update(Math.max(0, t - last)); last = t; };
  m.duration = gltf.animations && gltf.animations[0] ? gltf.animations[0].duration : 12;
  return m;
}
