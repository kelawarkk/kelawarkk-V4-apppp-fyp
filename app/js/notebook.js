// =====================================================================
// AR Notebook (diary)
//   • Challenge: read a clue, sketch the part, then guess its name.
//     A right guess turns the page into 3D, with a button to place it in AR.
//   • Free sketch: draw anything and keep it in the diary.
//   • Every page is saved to the student's account (Firebase or this
//     device) and can be saved to the phone as an image.
// =====================================================================
import { byId } from './content.js';

export const CHALLENGES = [
  { id: 'uterus', part: 'Uterus', sub: '4.2', variant: 0,
    clue: 'I am a hollow, pear-shaped organ with thick muscular walls. An embryo grows inside me.',
    options: ['Uterus', 'Ovary', 'Cervix', 'Vagina'],
    hint: 'Think about where a baby grows for nine months.' },
  { id: 'ovary', part: 'Ovary', sub: '4.2', variant: 0,
    clue: 'I am small and oval. There are two of me, and I make ova (egg cells) and female hormones.',
    options: ['Testis', 'Ovary', 'Uterus', 'Fallopian tube'],
    hint: 'I am the female organ that makes egg cells.' },
  { id: 'fallopian', part: 'Fallopian tube', sub: '4.2', variant: 0,
    clue: 'I am a narrow tube that carries the ovum to the uterus. Fertilisation usually happens inside me.',
    options: ['Urethra', 'Sperm duct', 'Fallopian tube', 'Vagina'],
    hint: 'I connect the ovary side to the uterus.' },
  { id: 'testis', part: 'Testis', sub: '4.2', variant: 1,
    clue: 'I hang outside the body inside the scrotum, where it is a little cooler. I make sperm.',
    options: ['Prostate gland', 'Seminal vesicle', 'Ovary', 'Testis'],
    hint: 'I am the male organ that makes sperm and testosterone.' },
  { id: 'sperm', part: 'Sperm', sub: '4.4', variant: 0,
    clue: 'I am a tiny cell with a head, a middle piece and a long tail that I use to swim.',
    options: ['Sperm', 'Ovum', 'Zygote', 'Amoeba'],
    hint: 'I am the male gamete.' },
  { id: 'ovum', part: 'Ovum', sub: '4.4', variant: 0,
    clue: 'I am a large round cell with no tail. I have a nucleus and stored food in my cytoplasm.',
    options: ['Pollen grain', 'Sperm', 'Ovum', 'Zygote'],
    hint: 'I am the female gamete, also called the egg cell.' },
  { id: 'foetus', part: 'Foetus', sub: '4.5', variant: 0,
    clue: 'I float in amniotic fluid inside the uterus and I am joined to the placenta by a cord.',
    options: ['Placenta', 'Foetus', 'Ovum', 'Sperm'],
    hint: 'I am the developing baby.' },
  { id: 'flower', part: 'Flower', sub: '4.7', variant: 0,
    clue: 'I am the part of a plant used for sexual reproduction. I have petals, stamens and a pistil.',
    options: ['Leaf', 'Root', 'Flower', 'Stem'],
    hint: 'Bees visit me to collect nectar.' },
  { id: 'amoeba', part: 'Amoeba', sub: '4.1', variant: 0,
    clue: 'I am a living thing made of only one cell. I reproduce asexually by splitting into two.',
    options: ['Hydra', 'Amoeba', 'Yeast', 'Mushroom'],
    hint: 'I reproduce by binary fission.' },
];
export const byChallenge = (id) => CHALLENGES.find((c) => c.id === id);

const INKS = [['#25326B', 'Navy'], ['#F04D28', 'Orange'], ['#E0587A', 'Pink'], ['#2E9E6B', 'Green'], ['#3A7BD5', 'Blue'], ['#8A5A2B', 'Brown']];
const SIZES = [[3, 'Thin'], [7, 'Medium'], [14, 'Thick']];
const PAPER = '#FFFDF8', RULE = '#E7DECF', MARGIN = '#F6B7A6';

// ---------------------------------------------------------------- canvas
function makePad(wrap) {
  const bg = document.createElement('canvas'), ink = document.createElement('canvas');
  bg.className = 'pad-bg'; ink.className = 'pad-ink';
  ink.setAttribute('role', 'img'); ink.setAttribute('aria-label', 'Drawing area');
  wrap.append(bg, ink);
  const dpr = Math.min(devicePixelRatio || 1, 2);
  let W = 0, H = 0;
  const bctx = bg.getContext('2d'), ctx = ink.getContext('2d');
  const strokes = []; let cur = null;
  const state = { color: INKS[0][0], size: SIZES[1][0], erase: false, dirty: false };

  const drawPaper = () => {
    bctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    bctx.fillStyle = PAPER; bctx.fillRect(0, 0, W, H);
    bctx.strokeStyle = RULE; bctx.lineWidth = 1;
    for (let y = 36; y < H; y += 28) { bctx.beginPath(); bctx.moveTo(0, y + 0.5); bctx.lineTo(W, y + 0.5); bctx.stroke(); }
    bctx.strokeStyle = MARGIN; bctx.beginPath(); bctx.moveTo(30.5, 0); bctx.lineTo(30.5, H); bctx.stroke();
  };
  const stroke = (s) => {
    ctx.save();
    ctx.globalCompositeOperation = s.erase ? 'destination-out' : 'source-over';
    ctx.strokeStyle = s.color; ctx.fillStyle = s.color; ctx.lineWidth = s.size; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const p = s.pts;
    if (p.length === 1) { ctx.beginPath(); ctx.arc(p[0][0], p[0][1], s.size / 2, 0, Math.PI * 2); ctx.fill(); }
    else {
      ctx.beginPath(); ctx.moveTo(p[0][0], p[0][1]);
      for (let i = 1; i < p.length - 1; i++) { const mx = (p[i][0] + p[i + 1][0]) / 2, my = (p[i][1] + p[i + 1][1]) / 2; ctx.quadraticCurveTo(p[i][0], p[i][1], mx, my); }
      const l = p[p.length - 1]; ctx.lineTo(l[0], l[1]); ctx.stroke();
    }
    ctx.restore();
  };
  const redraw = () => { ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H); strokes.forEach(stroke); };
  const size = () => {
    W = wrap.clientWidth; H = wrap.clientHeight;
    for (const c of [bg, ink]) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); c.style.width = W + 'px'; c.style.height = H + 'px'; }
    drawPaper(); redraw();
  };
  size();
  const ro = new ResizeObserver(size); ro.observe(wrap);

  const pos = (e) => { const r = ink.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  ink.addEventListener('pointerdown', (e) => {
    ink.setPointerCapture(e.pointerId);
    cur = { color: state.color, size: state.erase ? state.size * 2.2 : state.size, erase: state.erase, pts: [pos(e)] };
    strokes.push(cur); state.dirty = true; redraw();
  });
  ink.addEventListener('pointermove', (e) => {
    if (!cur) return;
    const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
    evs.forEach((ev) => cur.pts.push(pos(ev)));
    redraw();
  });
  const end = () => { cur = null; wrap.dispatchEvent(new Event('change')); };
  ink.addEventListener('pointerup', end); ink.addEventListener('pointercancel', end);

  return {
    state,
    get empty() { return !strokes.some((s) => !s.erase); },
    undo() { strokes.pop(); redraw(); wrap.dispatchEvent(new Event('change')); },
    clear() { strokes.length = 0; redraw(); wrap.dispatchEvent(new Event('change')); },
    // Paper + ink (+ optional title line) flattened into one image
    snapshot({ title = '', date = '', maxW = 900, type = 'image/jpeg', quality = 0.8 } = {}) {
      const k = Math.min(1, maxW / W);
      const out = document.createElement('canvas');
      out.width = Math.round(W * k); out.height = Math.round(H * k);
      const o = out.getContext('2d');
      o.drawImage(bg, 0, 0, out.width, out.height);
      o.drawImage(ink, 0, 0, out.width, out.height);
      if (title) {
        o.fillStyle = '#25326B'; o.font = `600 ${Math.round(18 * k)}px Poppins, system-ui, sans-serif`;
        o.fillText(title, 40 * k, 24 * k);
        o.fillStyle = '#4F5677'; o.font = `400 ${Math.round(12 * k)}px Poppins, system-ui, sans-serif`;
        const tw = o.measureText(date).width; o.fillText(date, out.width - tw - 12 * k, 24 * k);
      }
      return out.toDataURL(type, quality);
    },
    dispose() { ro.disconnect(); },
  };
}

// Save an image to the phone: share sheet on phones (iPhone: "Save Image"),
// download link everywhere else.
export async function saveToPhone(dataUrl, filename) {
  try {
    const blob = await (await fetch(dataUrl)).blob();
    const file = new File([blob], filename, { type: blob.type });
    if (navigator.canShare && navigator.canShare({ files: [file] }) && /Android|iPhone|iPad/i.test(navigator.userAgent)) {
      await navigator.share({ files: [file], title: 'My ReproScience notebook' });
      return 'shared';
    }
  } catch (e) { if (e && e.name === 'AbortError') return 'cancelled'; }
  const a = document.createElement('a');
  a.href = dataUrl; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
  return 'downloaded';
}

const fileName = (t) => `ReproScience-notebook-${(t || 'sketch').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}.png`;
const today = () => new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

// ---------------------------------------------------------------- screens
export function notebookScreens(h) {
  const { root, $, $$, esc, I, db, go, toast, nav, topbar, setCleanup } = h;

  // Diary: all saved pages
  async function list() {
    root.innerHTML = `
    <div class="screen has-nav notebook">
      <header class="page-head"><h1>My notebook</h1><p class="sub">Sketch the parts you learn. Guess right and they come alive in 3D.</p></header>
      <a class="btn primary block lg" href="#/notebook/challenge">${I.sparkle}New challenge</a>
      <a class="btn secondary block" href="#/notebook/draw/free">${I.pen}Free sketch</a>
      <h2 class="section-title">Saved pages</h2>
      <div id="pages" class="nb-grid" aria-live="polite"><p class="meta">Loading…</p></div>
    </div>${nav('notebook')}`;
    let pages = [];
    try { pages = await db.listSketches(); } catch (e) {
      console.warn(e);
      const msg = e && e.code === 'permission-denied'
        ? 'Your notebook can’t be opened yet: the database rules need updating (see the README).'
        : 'Could not load your pages. Check your internet connection.';
      $('#pages').innerHTML = `<p class="meta">${msg}</p>`; return;
    }
    $('#pages').innerHTML = pages.length ? pages.map((p) => `
      <a class="nb-page" href="#/notebook/page/${encodeURIComponent(p.id)}">
        <img src="${p.image}" alt="Sketch: ${esc(p.title)}" loading="lazy">
        <span class="nb-cap"><strong>${esc(p.title)}</strong><small>${esc(new Date(p.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }))}${p.correct ? ' · Guessed right' : ''}</small></span>
      </a>`).join('') : `<p class="meta nb-empty">No pages yet. Start a challenge to make your first one.</p>`;
  }

  // Pick a challenge
  function challenges() {
    root.innerHTML = `
    <div class="screen notebook">
      ${topbar('New challenge', '#/notebook')}
      <header class="page-head"><h1>Pick a mystery part</h1><p class="sub">Read the clue, sketch it, then guess its name.</p></header>
      <ol class="nb-list">
        ${CHALLENGES.map((c, i) => `<li><a class="card nb-row" href="#/notebook/draw/${c.id}">
          <span class="topic-no num">${i + 1}</span>
          <span class="grow"><strong>Mystery part ${i + 1}</strong><small>${esc(byId(c.sub).title)}</small></span>
          <span class="chev" aria-hidden="true">${I.next}</span></a></li>`).join('')}
      </ol>
    </div>`;
  }

  // Drawing page (challenge or free)
  async function draw(cid) {
    const ch = cid === 'free' ? null : byChallenge(cid);
    if (cid !== 'free' && !ch) return go('#/notebook');
    root.innerHTML = `
    <div class="screen notebook draw">
      ${topbar(ch ? 'Notebook challenge' : 'Free sketch', ch ? '#/notebook/challenge' : '#/notebook')}
      ${ch ? `<section class="card clue"><h1 class="h3">Who am I?</h1><p>${esc(ch.clue)}</p></section>`
        : `<label class="field nb-title">Title<input id="title" maxlength="40" placeholder="e.g. My flower" autocomplete="off"></label>`}
      <div class="pad" id="pad"></div>
      <div class="toolbar" role="toolbar" aria-label="Drawing tools">
        <div class="swatches" role="radiogroup" aria-label="Colour">
          ${INKS.map(([c, n], i) => `<button class="swatch${i === 0 ? ' on' : ''}" style="--ink:${c}" data-c="${c}" role="radio" aria-checked="${i === 0}" aria-label="${n}"></button>`).join('')}
        </div>
        <div class="tools">
          ${SIZES.map(([s, n], i) => `<button class="tool size${i === 1 ? ' on' : ''}" data-s="${s}" aria-label="${n} pen" aria-pressed="${i === 1}"><i style="--d:${Math.max(4, s)}px"></i></button>`).join('')}
          <button class="tool" id="eraser" aria-label="Eraser" aria-pressed="false">${I.eraser}</button>
          <button class="tool" id="undo" aria-label="Undo">${I.undo}</button>
          <button class="tool" id="clear" aria-label="Clear page">${I.close}</button>
        </div>
      </div>
      ${ch ? `<section class="card guess" id="guess">
          <h2 class="h3">What did you draw?</h2>
          <div class="options" role="group" aria-label="Answer options">${ch.options.map((o, k) => `<button class="opt" data-o="${esc(o)}"><b aria-hidden="true">${'ABCD'[k]}</b><span>${esc(o)}</span><em class="tag"></em></button>`).join('')}</div>
          <p class="nb-hint" id="hint" role="status" aria-live="polite"></p>
        </section>`
        : `<button class="btn primary block lg" id="saveBtn">${I.check}Save to my notebook</button>`}
      <section class="reveal" id="reveal" hidden aria-live="polite">
        <div class="reveal-head"><h2>It’s the ${esc(ch ? ch.part.toLowerCase() : '')}!</h2><p class="sub">Your page has come alive. Turn it, zoom it, tap its parts.</p></div>
        <div class="reveal-stage">
          <img class="reveal-sketch" id="sketchThumb" alt="Your sketch">
          <div class="viewer reveal-3d" id="revealViewer"></div>
        </div>
        <p class="part-line" id="revealPart"></p>
        <div class="next-row">
          ${ch ? `<a class="btn primary" href="#/place/${ch.sub}/model">${I.ar}Place in AR</a>` : ''}
          <button class="btn secondary" id="phoneBtn">${I.download}Save to phone</button>
        </div>
        <a class="btn secondary block" href="#/notebook">Back to my notebook</a>
      </section>
    </div>`;
    const pad = makePad($('#pad'));
    let viewer = null;
    setCleanup(() => { pad.dispose(); viewer && viewer.dispose(); });

    $$('.swatch').forEach((b) => b.onclick = () => {
      $$('.swatch').forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-checked', x === b); });
      pad.state.color = b.dataset.c; pad.state.erase = false; $('#eraser').classList.remove('on'); $('#eraser').setAttribute('aria-pressed', 'false');
    });
    $$('.tool.size').forEach((b) => b.onclick = () => {
      $$('.tool.size').forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); });
      pad.state.size = +b.dataset.s;
    });
    $('#eraser').onclick = (e) => { pad.state.erase = !pad.state.erase; e.currentTarget.classList.toggle('on', pad.state.erase); e.currentTarget.setAttribute('aria-pressed', pad.state.erase); };
    $('#undo').onclick = () => pad.undo();
    $('#clear').onclick = () => { if (pad.empty || confirm('Clear this page?')) pad.clear(); };

    let saved = null, tries = 0;
    const save = async (title, correct) => {
      const image = pad.snapshot({ title, date: today(), maxW: 720, quality: 0.72 });
      saved = await db.saveSketch({ id: saved?.id, title, challenge: ch ? ch.id : null, sub: ch ? ch.sub : null, correct: !!correct, tries, image });
      return saved;
    };

    if (!ch) {
      $('#saveBtn').onclick = async () => {
        if (pad.empty) { toast('Draw something first'); return; }
        const title = ($('#title').value || '').trim() || 'My sketch';
        $('#saveBtn').disabled = true;
        try { const p = await save(title, false); toast('Saved to your notebook'); go(`#/notebook/page/${encodeURIComponent(p.id)}`); }
        catch (e) { console.warn(e); toast('Could not save. Try again.'); $('#saveBtn').disabled = false; }
      };
      return;
    }

    $$('#guess .opt').forEach((b) => b.onclick = async () => {
      if (pad.empty) { $('#hint').textContent = 'Sketch it first, then guess.'; return; }
      tries++;
      const ok = b.dataset.o === ch.part;
      if (!ok) {
        b.disabled = true; b.classList.add('wrong'); b.querySelector('.tag').innerHTML = `${I.close}Not this one`;
        $('#hint').textContent = `Hint: ${ch.hint}`;
        navigator.vibrate?.([30, 40, 30]);
        return;
      }
      $$('#guess .opt').forEach((x) => (x.disabled = true));
      b.classList.add('right'); b.querySelector('.tag').innerHTML = `${I.check}Correct`;
      navigator.vibrate?.(25);
      let page;
      try { page = await save(ch.part, true); } catch (e) { console.warn(e); toast('Saved on screen only. Check your connection.'); }
      // the page turns into 3D
      $('#sketchThumb').src = page ? page.image : pad.snapshot({ title: ch.part, date: today() });
      root.querySelector('.draw').classList.add('revealed');
      $('#reveal').hidden = false;
      $('#reveal').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
      const { mountViewer } = await import('./viewer.js');
      viewer = await mountViewer($('#revealViewer'), byId(ch.sub), {
        onPart: (p) => { $('#revealPart').innerHTML = p ? `<strong>${esc(p.name)}:</strong> ${esc(p.info || '')}` : ''; },
      });
      if (ch.variant) viewer.setVariant(ch.variant);
      $('#phoneBtn').onclick = async () => {
        const r = await saveToPhone(pad.snapshot({ title: ch.part, date: today(), maxW: 1400, type: 'image/png' }), fileName(ch.part));
        if (r === 'downloaded') toast('Image saved to your downloads');
      };
    });
  }

  // One saved page
  async function page(id) {
    let p = null;
    try { p = (await db.listSketches()).find((x) => x.id === decodeURIComponent(id)); } catch (e) { console.warn(e); }
    if (!p) return go('#/notebook');
    const ch = p.challenge ? byChallenge(p.challenge) : null;
    root.innerHTML = `
    <div class="screen notebook">
      ${topbar('Notebook page', '#/notebook')}
      <header class="page-head"><h1>${esc(p.title)}</h1><p class="sub">${esc(new Date(p.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }))}${p.correct ? ' · Guessed right' : ''}</p></header>
      <img class="nb-full" src="${p.image}" alt="Sketch: ${esc(p.title)}">
      <div class="next-row">
        ${ch && p.correct ? `<a class="btn primary" href="#/place/${ch.sub}/model">${I.ar}Place in AR</a>` : ''}
        <button class="btn secondary" id="phoneBtn">${I.download}Save to phone</button>
      </div>
      <button class="btn danger-link block" id="delBtn">${I.trash}Delete page</button>
    </div>`;
    $('#phoneBtn').onclick = async () => { const r = await saveToPhone(p.image, fileName(p.title)); if (r === 'downloaded') toast('Image saved to your downloads'); };
    $('#delBtn').onclick = async () => {
      if (!confirm('Delete this page? This cannot be undone.')) return;
      try { await db.deleteSketch(p.id); toast('Page deleted'); go('#/notebook'); } catch (e) { toast('Could not delete. Try again.'); }
    };
  }

  return { list, challenges, draw, page };
}
