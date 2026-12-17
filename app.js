// =====================================================================
// ReproScience AR — app shell, screens and navigation (hash router)
// Visual identity follows the ReproScience Brand Guidelines (2026):
// cream backgrounds, white cards, navy buttons, orange progress, Poppins.
// =====================================================================
import { SUBTOPICS, CHAPTER, byId } from './content.js';
import { db } from './db.js';
import { I } from './icons.js';

export const ABOUT = {
  app: 'ReproScience AR',
  tagline: 'Explore the Science of Life',
  by: 'Aziz',
  note: 'Final Year Project prototype · Multimedia',
};

const root = document.getElementById('app');
let cleanup = null;              // dispose() of the current screen (camera, WebGL…)
let progress = { topics: {}, attempts: [] };

// ------------------------------------------------------------ utilities
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = (sel, el = root) => el.querySelector(sel);
const $$ = (sel, el = root) => [...el.querySelectorAll(sel)];
const go = (hash) => { location.hash = hash; };
const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

function toast(msg, ms = 2400) {
  let t = document.getElementById('toast');
  if (!t) {
    t = document.createElement('div'); t.id = 'toast';
    t.setAttribute('role', 'status'); t.setAttribute('aria-live', 'polite');
    document.body.appendChild(t);
  }
  t.textContent = msg; t.classList.add('show');
  clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('show'), ms);
}

// Topic progress: 4 steps — Learn, 3D/AR card, Animation, Quiz (≥3/5)
const STEP_NAMES = [['learn', 'Lesson'], ['ar', '3D / AR'], ['anim', 'Video'], ['quiz', 'Quiz']];
function steps(id) {
  const t = progress.topics[id] || {};
  return { learn: !!t.viewed, ar: !!(t.scanned || t.explored), anim: !!t.animWatched, quiz: (t.bestScore || 0) >= 3 };
}
function doneCount(id) { return Object.values(steps(id)).filter(Boolean).length; }
function pct(id) { return Math.round((doneCount(id) / 4) * 100); }
function overall() { return Math.round(SUBTOPICS.reduce((a, s) => a + pct(s.id), 0) / SUBTOPICS.length); }

async function mark(id, patch) {
  try { progress = await db.saveTopic(id, patch); } catch (e) { console.warn(e); }
}

// Orange progress bar (brand: "orange progress indicators") with an accessible label
function bar(p, label) {
  return `<div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${p}" aria-label="${esc(label)}"><i style="width:${p}%"></i></div>`;
}

// Bottom navigation, as in the brand UI direction: Home · Learn · AR · Quiz
function nav(active) {
  const item = (hash, icon, label, key) =>
    `<a href="#/${hash}" class="nav-item${active === key ? ' active' : ''}"${active === key ? ' aria-current="page"' : ''}>${icon}<span>${label}</span></a>`;
  return `<nav class="bottom-nav" aria-label="Main">
    ${item('home', I.home, 'Home', 'home')}
    ${item('learn', I.book, 'Learn', 'learn')}
    ${item('scan', I.scan, 'AR', 'scan')}
    ${item('quizzes', I.quiz, 'Quiz', 'quiz')}
    ${item('notebook', I.notebook, 'Notebook', 'notebook')}
  </nav>`;
}

function topbar(title, back = '#/home', extra = '') {
  return `<header class="topbar"><a class="icon-btn" href="${back}" aria-label="Back">${I.back}</a>
    <p class="topbar-title">${esc(title)}</p>${extra || '<span class="icon-btn spacer" aria-hidden="true"></span>'}</header>`;
}

const symbolTile = (size = 'md') => `<span class="symbol-tile ${size}"><img src="assets/brand/symbol-reversed.png" alt="" width="40" height="43"></span>`;

// ------------------------------------------------------------ screens
const screens = {};

screens.login = () => {
  const local = db.mode === 'local';
  root.innerHTML = `
  <div class="screen login">
    <div class="login-hero">
      <img class="logo-stacked" src="assets/brand/logo-stacked.png" alt="ReproScience" width="220" height="161">
      <p class="tagline">${esc(ABOUT.tagline)}</p>
    </div>
    <section class="card login-card" aria-label="Sign in">
      <div class="seg" role="tablist">
        <button role="tab" aria-selected="true" class="on" data-tab="login">Log in</button>
        <button role="tab" aria-selected="false" data-tab="register">Register</button>
        <button role="tab" aria-selected="false" data-tab="guest">Guest</button>
      </div>
      <form id="authForm" autocomplete="on" novalidate>
        <label class="field name-only" hidden>Your name<input name="name" autocomplete="name" placeholder="e.g. Nur Aisyah" maxlength="40"></label>
        <label class="field acct-only">Email<input name="email" type="email" inputmode="email" autocomplete="email" spellcheck="false" placeholder="student@email.com"></label>
        <label class="field acct-only">Password<input name="pass" type="password" minlength="6" autocomplete="current-password" placeholder="At least 6 characters"></label>
        <p class="err" id="authErr" role="alert"></p>
        <button class="btn primary block" type="submit" id="authBtn">Log in</button>
      </form>
    </section>
    <p class="mode-note">${local ? `${I.phone}<span>Demo mode: accounts and scores are saved on this device only.</span>` : `${I.cloud}<span>Online: progress syncs to your account.</span>`}</p>
  </div>`;
  let tab = 'login';
  const labels = { login: 'Log in', register: 'Create account', guest: 'Start as guest' };
  $$('.seg button').forEach((b) => b.onclick = () => {
    tab = b.dataset.tab;
    $$('.seg button').forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-selected', x === b); });
    $$('.name-only').forEach((x) => (x.hidden = tab === 'login'));
    $$('.acct-only').forEach((x) => (x.hidden = tab === 'guest'));
    $('#authBtn').textContent = labels[tab];
    $('[name=pass]').autocomplete = tab === 'login' ? 'current-password' : 'new-password';
    $('#authErr').textContent = '';
  });
  $('#authForm').onsubmit = async (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    const name = (f.get('name') || '').trim(), email = (f.get('email') || '').trim(), pass = f.get('pass') || '';
    const err = $('#authErr');
    if (tab !== 'login' && !name) { err.textContent = 'Please enter your name.'; $('[name=name]').focus(); return; }
    if (tab !== 'guest' && !/^\S+@\S+\.\S+$/.test(email)) { err.textContent = 'Please enter a valid email address.'; $('[name=email]').focus(); return; }
    if (tab !== 'guest' && pass.length < 6) { err.textContent = 'Password must be at least 6 characters.'; $('[name=pass]').focus(); return; }
    const btn = $('#authBtn'); btn.disabled = true; btn.setAttribute('aria-busy', 'true'); err.textContent = '';
    try {
      if (tab === 'login') await db.login(email, pass);
      else if (tab === 'register') await db.register(name, email, pass);
      else await db.guest(name);
      go('#/home');
    } catch (ex) { err.textContent = ex.message; }
    btn.disabled = false; btn.removeAttribute('aria-busy');
  };
};

screens.home = () => {
  const u = db.user();
  const first = (u.name || 'explorer').split(' ')[0];
  const next = SUBTOPICS.find((s) => pct(s.id) < 100) || SUBTOPICS[0];
  const done = SUBTOPICS.filter((s) => pct(s.id) === 100).length;
  root.innerHTML = `
  <div class="screen has-nav home">
    <header class="home-head">
      <div class="home-title">
        <h1 class="display">Hi, ${esc(first)}!</h1>
        <p class="sub">Chapter 4 / Reproduction</p>
      </div>
      <a class="avatar-btn" href="#/profile" aria-label="Profile and settings">${esc(initials(u.name))}</a>
    </header>

    <section class="card resume" aria-labelledby="resumeTitle">
      <h2 id="resumeTitle">${esc(next.title)}</h2>
      <p class="meta">Subtopic ${next.id}</p>
      ${bar(pct(next.id), `${next.title} progress`)}
      <p class="meta"><span class="num">${doneCount(next.id)} of 4</span> steps done</p>
    </section>
    <a class="btn primary block lg" href="#/topic/${next.id}">Continue learning</a>

    <a class="scan-row card" href="#/scan">
      <span class="scan-ico">${I.scan}</span>
      <span class="grow"><strong>Scan an AR card</strong><small>See a 3D model appear on your printed card</small></span>
      <span class="chev" aria-hidden="true">${I.next}</span>
    </a>
    <a class="scan-row card nb-row-home" href="#/notebook/challenge">
      <span class="scan-ico">${I.notebook}</span>
      <span class="grow"><strong>Notebook challenge</strong><small>Sketch a mystery part. Guess right and it comes alive in 3D</small></span>
      <span class="chev" aria-hidden="true">${I.next}</span>
    </a>

    <p class="overview"><span class="num">${done} of ${SUBTOPICS.length}</span> subtopics finished. <a class="link" href="#/progress">View progress</a></p>
  </div>${nav('home')}`;
};

function initials(name = 'S') { return (name || 'S').split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase(); }

// Learn: list of the 7 subtopics
screens.learn = () => {
  root.innerHTML = `
  <div class="screen has-nav">
    <header class="page-head"><h1>${esc(CHAPTER.title)}</h1><p class="sub">${esc(CHAPTER.subtitle)}</p></header>
    <ol class="topic-list">
      ${SUBTOPICS.map((s) => `
        <li><a class="card topic-row" href="#/topic/${s.id}">
          <span class="topic-no num">${s.id}</span>
          <span class="grow"><strong>${esc(s.title)}</strong><small>${esc(s.short)}</small>
            ${bar(pct(s.id), `${s.title} progress`)}</span>
          ${pct(s.id) === 100 ? `<span class="done-mark" aria-label="Completed">${I.check}</span>` : ''}
        </a></li>`).join('')}
    </ol>
  </div>${nav('learn')}`;
};

screens.topic = async (id, tab = 'learn') => {
  const s = byId(id);
  if (!s) return go('#/learn');
  const st = steps(id);
  const tabs = [['learn', 'Lesson', I.book], ['3d', '3D model', I.cube], ['quiz', 'Quiz', I.quiz]];
  root.innerHTML = `
  <div class="screen topic">
    <div class="topic-hero">
      ${topbar(`Subtopic ${s.id}`, '#/learn')}
      <h1>${esc(s.title)}</h1>
      <ul class="step-row" aria-label="Your steps">
        ${STEP_NAMES.map(([k, l]) => `<li class="${st[k] ? 'done' : ''}">${st[k] ? I.check : '<i aria-hidden="true"></i>'}<span>${l}</span><span class="sr-only">${st[k] ? ' (done)' : ' (not done)'}</span></li>`).join('')}
      </ul>
      <div class="ar-actions">
        ${arActions(s)}
      </div>
    </div>
    <div class="tabs" role="tablist">${tabs.map(([k, l, ic]) => `<a role="tab" aria-selected="${tab === k}" href="#/topic/${s.id}/${k}" class="${tab === k ? 'on' : ''}">${ic}${l}</a>`).join('')}</div>
    <div id="tabBody" class="tab-body"></div>
  </div>`;
  const body = $('#tabBody');
  if (tab === 'learn') {
    body.innerHTML = `
      ${s.video ? `<section class="card lesson-video">
        <h2 class="h3">Lesson video</h2>
        <video id="lessonVideo" src="${s.video}" poster="${s.poster || ''}" controls playsinline preload="metadata"></video>
      </section>` : ''}
      <section class="card objectives"><h2 class="h3">In this lesson you will</h2><ul>${s.objectives.map((o) => `<li>${esc(o)}</li>`).join('')}</ul></section>
      ${s.sections.map((sec) => `<section class="card lesson">
        <h2 class="h3">${esc(sec.heading)}</h2>
        ${sec.text ? `<p>${esc(sec.text)}</p>` : ''}
        ${sec.bullets ? `<ul>${sec.bullets.map((b) => `<li>${fmt(b)}</li>`).join('')}</ul>` : ''}
      </section>`).join('')}
      <div class="next-row">
        <a class="btn secondary" href="#/topic/${s.id}/3d">${I.cube}See it in 3D</a>
        <a class="btn primary" href="#/topic/${s.id}/quiz">${I.quiz}Take the quiz</a>
      </div>`;
    if (!st.learn) mark(id, { viewed: true });
    const lv = $('#lessonVideo');
    if (lv) lv.addEventListener('timeupdate', () => {
      if (!steps(id).anim && lv.duration && lv.currentTime / lv.duration > 0.8) { mark(id, { animWatched: true }); toast('Video watched'); }
    });
  } else if (tab === '3d') {
    body.innerHTML = `
      <div class="viewer-wrap card">
        <div id="viewer" class="viewer" aria-label="Interactive 3D model of ${esc(s.title)}"><div class="loading">Loading 3D model…</div></div>
        <div class="viewer-tools">
          <button class="chip on" id="lblBtn" aria-pressed="true">${I.tag}Labels</button>
          ${s.ar.model === 'female-system' ? `<button class="chip" id="varBtn">${I.swap}Show male</button>` : ''}
          <span class="hint">Drag to turn · pinch to zoom</span>
        </div>
      </div>
      <div class="card part-info" id="partInfo" aria-live="polite"><strong>Tap a part of the model</strong><p>${esc(s.ar.caption)}</p></div>`;
    const { mountViewer } = await import('./viewer.js');
    const v = await mountViewer($('#viewer'), s, { onPart: (p) => showPart($('#partInfo'), p, s) });
    $('#viewer .loading')?.remove();
    cleanup = () => v.dispose();
    let lbl = true;
    $('#lblBtn').onclick = (e) => { lbl = !lbl; v.setLabels(lbl); e.currentTarget.classList.toggle('on', lbl); e.currentTarget.setAttribute('aria-pressed', lbl); };
    const vb = $('#varBtn');
    if (vb) { let i = 0; vb.onclick = () => { i = 1 - i; v.setVariant(i); vb.innerHTML = `${I.swap}Show ${i ? 'female' : 'male'}`; }; }
    if (!steps(id).ar) mark(id, { explored: true });
  } else {
    const t = progress.topics[id] || {};
    body.innerHTML = `
      <section class="card quiz-intro">
        <h2>Check what you know</h2>
        <p class="meta">${s.quiz.length} questions, about 3 minutes</p>
        <p>Score 3 or more to complete this subtopic. Each answer comes with an explanation.</p>
        ${t.attempts ? `<p class="meta">Best score <span class="num">${t.bestScore}/${s.quiz.length}</span> · ${t.attempts} ${t.attempts === 1 ? 'attempt' : 'attempts'}</p>` : ''}
        <a class="btn primary block" href="#/quiz/${s.id}">${t.attempts ? 'Try again' : 'Start quiz'}</a>
      </section>`;
  }
};

// AR choices on a subtopic. 4.3 leads with its video, the others with the 3D model.
function arActions(s) {
  const model = `<a class="ar-btn${s.ar.mode === 'video' ? ' alt' : ''}" href="#/place/${s.id}/model">${I.cube}<span><strong>3D model in AR</strong><small>Tap to place it in your room</small></span></a>`;
  const video = `<a class="ar-btn${s.ar.mode === 'video' ? '' : ' alt'}" href="#/place/${s.id}/video">${I.ar}<span><strong>Video in AR</strong><small>Watch the lesson video in your room</small></span></a>`;
  const card = `<a class="ar-btn alt" href="#/scan">${I.scan}<span><strong>Scan card ${s.card + 1}</strong><small>Show the model on the card</small></span></a>`;
  return s.ar.mode === 'video' ? video + model + card : model + video + card;
}

function fmt(b) {
  // bold the term before the first ":" e.g. "Testis: produces…"
  const i = b.indexOf(':');
  return i > 0 && i < 48 ? `<strong>${esc(b.slice(0, i))}</strong>${esc(b.slice(i))}` : esc(b);
}

function showPart(el, p, s) {
  if (!el) return;
  if (!p) { el.innerHTML = `<strong>Tap a part of the model</strong><p>${esc(s.ar.caption)}</p>`; return; }
  el.innerHTML = `<strong>${esc(p.name)}</strong><p>${esc(p.info || '')}</p>`;
}

// --------------------------------------------- AR animation (camera view)
screens.ar = async (id) => {
  const s = byId(id);
  if (!s) return go('#/home');
  root.innerHTML = `
  <div class="screen arview">
    <div id="arStage" class="ar-stage"></div>
    <header class="ar-top">
      <a class="icon-btn float" href="#/topic/${s.id}" aria-label="Close animation">${I.close}</a>
      <div class="ar-title"><small>${s.id} · AR animation</small><strong>${esc(s.anim.title)}</strong></div>
      <button class="icon-btn float" id="lblBtn" aria-pressed="false" aria-label="Show labels">${I.tag}</button>
    </header>
    <p class="ar-hint" id="hint">Drag to turn · pinch to zoom · tap a part</p>
    <div class="ar-sheet">
      <p class="caption" id="caption" aria-live="polite">${esc(s.anim.steps[0].text)}</p>
      <div class="timeline" aria-hidden="true"><div class="bar" id="bar"></div>
        ${s.anim.steps.map((st) => `<i style="left:${(st.at / 12) * 100}%"></i>`).join('')}</div>
      <div class="ar-controls">
        <button class="icon-btn" id="restart" aria-label="Restart animation">${I.restart}</button>
        <button class="play" id="play" aria-label="Pause">${I.pause}</button>
        <a class="icon-btn" href="#/topic/${s.id}/quiz" aria-label="Go to quiz">${I.quiz}</a>
      </div>
      <p class="part-line" id="partLine" aria-live="polite"></p>
    </div>
  </div>`;
  const { mountARAnimation } = await import('./viewer.js');
  let stepIdx = -1, watched = !!(progress.topics[id] || {}).animWatched;
  const v = await mountARAnimation($('#arStage'), s, {
    onCamera: (ok) => { if (!ok) { $('#arStage').classList.add('nocam'); $('#hint').textContent = 'No camera found, so the animation plays without it'; } },
    onTime: (t, d) => {
      $('#bar').style.transform = `scaleX(${t / d})`;
      let i = 0; s.anim.steps.forEach((st, k) => { if (t >= st.at) i = k; });
      if (i !== stepIdx) { stepIdx = i; $('#caption').textContent = s.anim.steps[i].text; }
    },
    onLoop: () => { if (!watched) { watched = true; mark(id, { animWatched: true }); toast('Animation watched'); } },
    onPart: (p) => { $('#partLine').innerHTML = p ? `<strong>${esc(p.name)}:</strong> ${esc(p.info)}` : ''; },
  });
  cleanup = () => v.dispose();
  v.setLabels(false);
  if (reduceMotion()) { v.toggle(); $('#play').innerHTML = I.play; $('#play').setAttribute('aria-label', 'Play'); }
  let lbl = false;
  $('#lblBtn').onclick = (e) => { lbl = !lbl; v.setLabels(lbl); e.currentTarget.classList.toggle('on', lbl); e.currentTarget.setAttribute('aria-pressed', lbl); };
  $('#play').onclick = (e) => { const p = v.toggle(); e.currentTarget.innerHTML = p ? I.pause : I.play; e.currentTarget.setAttribute('aria-label', p ? 'Pause' : 'Play'); };
  $('#restart').onclick = () => { v.restart(); $('#play').innerHTML = I.pause; $('#play').setAttribute('aria-label', 'Pause'); };
  setTimeout(() => $('#hint')?.classList.add('fade'), 3500);
};

// --------------------------------------------- Notebook (diary)
screens.notebook = async (a, b) => {
  const { notebookScreens } = await import('./notebook.js');
  const nb = notebookScreens({ root, $, $$, esc, I, db, go, toast, nav, topbar, setCleanup: (fn) => { cleanup = fn; } });
  if (a === 'challenge') return nb.challenges();
  if (a === 'draw') return nb.draw(b || 'free');
  if (a === 'page' && b) return nb.page(b);
  return nb.list();
};

// --------------------------------------------- Place in your room (markerless AR)
screens.place = async (id, kind = 'model') => {
  const s = byId(id);
  if (!s) return go('#/learn');
  if (kind !== 'video') kind = 'model';
  const { xrSupported, startXR, startFallback } = await import('./place.js');
  const xr = await xrSupported();
  const isVideo = kind === 'video';
  const title = isVideo ? 'Lesson video' : s.title;
  const usdz = !isVideo && s.ar.usdz && /iPhone|iPad|Macintosh/.test(navigator.userAgent) && document.createElement('a').relList.supports?.('ar') ? s.ar.usdz : null;
  root.innerHTML = `
  <div class="screen arview place">
    <div id="stage" class="ar-stage"></div>
    <div id="overlay" class="xr-overlay">
      <header class="ar-top">
        <a class="icon-btn float" href="#/topic/${s.id}" id="closeBtn" aria-label="Close AR">${I.close}</a>
        <div class="ar-title"><small>${s.id} · ${isVideo ? 'Video in AR' : '3D model in AR'}</small><strong>${esc(title)}</strong></div>
        ${isVideo ? '<span class="icon-btn spacer" aria-hidden="true"></span>' : `<button class="icon-btn float" id="lblBtn" aria-pressed="true" aria-label="Show labels">${I.tag}</button>`}
      </header>
      <p class="ar-hint" id="hint" hidden></p>
      <section class="place-start" id="start">
        <h2>Place it in your room</h2>
        <p>${xr
          ? 'Point your phone at the floor or a table and move it slowly. When the white ring appears, tap to place.'
          : 'Point your phone where you want it and tap the screen. It stays there while you turn your phone around.'}</p>
        <ul class="tips">
          <li>Drag with one finger to turn it</li>
          <li>Pinch with two fingers to make it bigger or smaller</li>
          ${isVideo ? '<li>Turn your sound on</li>' : '<li>Tap a part to learn what it does</li>'}
        </ul>
        <button class="btn primary block lg" id="goBtn">${I.ar}${xr ? 'Start AR' : 'Start camera'}</button>
        ${usdz ? `<a class="btn secondary block" rel="ar" href="${usdz}"><img src="${s.poster || 'assets/icons/icon-192.png'}" alt="" hidden>Open in iPhone AR</a>` : ''}
      </section>
      <div class="ar-sheet" id="sheet" hidden>
        <p class="caption" id="caption" aria-live="polite">${esc(isVideo ? s.anim.title : s.ar.caption)}</p>
        ${isVideo ? `<div class="timeline" aria-hidden="true"><div class="bar" id="bar"></div></div>
        <div class="ar-controls">
          <button class="icon-btn" id="restart" aria-label="Restart video">${I.restart}</button>
          <button class="play" id="play" aria-label="Pause">${I.pause}</button>
          <button class="icon-btn" id="moveBtn" aria-label="Move it">${I.ar}</button>
        </div>` : `<div class="chips">
          ${s.ar.model === 'female-system' ? `<button class="chip" id="varBtn">${I.swap}Show male</button>` : ''}
          <button class="chip" id="moveBtn">${I.ar}Move</button>
          <button class="chip" id="sizeBtn">${I.restart}Reset size</button>
        </div>`}
      </div>
    </div>
  </div>`;
  const hint = (t) => { const h = $('#hint'); if (!t) { h.hidden = true; return; } h.hidden = false; h.textContent = t; };
  let session = null;
  const ui = {
    onSurface: (ok) => hint(ok ? 'Tap to place' : 'Move your phone slowly to find a surface'),
    onCamera: (ok) => { if (!ok) hint('No camera found, so it shows without the camera'); },
    onSensors: (ok) => { if (!ok && !xr) hint('Tap to place. Your phone has no motion sensor, so drag to turn it'); },
    onPlaced: () => {
      hint(isVideo ? '' : 'Tap a part · drag to turn · pinch to resize');
      $('#sheet').hidden = false;
      if (!isVideo && !(progress.topics[id] || {}).explored) mark(id, { explored: true });
      setTimeout(() => hint(''), 3500);
    },
    onPart: (p) => { $('#caption').innerHTML = `<strong>${esc(p.name)}:</strong> ${esc(p.info || '')}`; },
    onTime: (t, d, ended) => {
      const b = $('#bar'); if (b) b.style.transform = `scaleX(${Math.min(1, t / d)})`;
      if (isVideo && !steps(id).anim && t / d > 0.8) { mark(id, { animWatched: true }); toast('Video watched'); }
      if (ended && $('#play')) { $('#play').innerHTML = I.play; $('#play').setAttribute('aria-label', 'Play'); }
    },
    onEnd: () => { session = null; $('#start') && ($('#start').hidden = false); $('#sheet') && ($('#sheet').hidden = true); hint(''); document.body.classList.remove('in-xr'); },
  };
  $('#goBtn').onclick = async () => {
    $('#start').hidden = true;
    try {
      if (xr) { document.body.classList.add('in-xr'); session = await startXR($('#overlay'), s, kind, ui); ui.onSurface(false); }
      else { session = await startFallback($('#stage'), $('#overlay'), s, kind, ui); hint('Tap where you want it'); }
    } catch (e) {
      console.error(e); document.body.classList.remove('in-xr');
      $('#start').hidden = false; toast('AR could not start. Allow camera access and try again.');
    }
  };
  // in WebXR the close button ends the AR session first
  $('#closeBtn').addEventListener('click', (e) => { if (session && xr) { e.preventDefault(); session.end(); } });
  cleanup = () => { if (session) session.end(); };
  const lbl = $('#lblBtn');
  if (lbl) { let on = true; lbl.onclick = () => { on = !on; session?.content.model?.setLabels(on); lbl.classList.toggle('on', on); lbl.setAttribute('aria-pressed', on); }; lbl.classList.add('on'); }
  const vb = $('#varBtn');
  if (vb) { let i = 0; vb.onclick = () => { i = 1 - i; session?.content.model?.setVariant(i); vb.innerHTML = `${I.swap}Show ${i ? 'female' : 'male'}`; }; }
  $('#moveBtn').onclick = () => { session?.replace(); $('#sheet').hidden = true; hint(xr ? 'Move your phone slowly to find a surface' : 'Tap where you want it'); };
  const sz = $('#sizeBtn'); if (sz) sz.onclick = () => session?.resetSize();
  const play = $('#play');
  if (play) play.onclick = () => {
    const v = session?.content.video; if (!v) return;
    if (v.paused) { v.play(); play.innerHTML = I.pause; play.setAttribute('aria-label', 'Pause'); }
    else { v.pause(); play.innerHTML = I.play; play.setAttribute('aria-label', 'Play'); }
  };
  const rs = $('#restart');
  if (rs) rs.onclick = () => { const v = session?.content.video; if (v) { v.currentTime = 0; v.play(); play.innerHTML = I.pause; } };
};

// --------------------------------------------- AR card scanner
screens.scan = async () => {
  root.innerHTML = `
  <div class="screen arview scan">
    <div id="scanStage" class="ar-stage"></div>
    <header class="ar-top">
      <a class="icon-btn float" href="#/home" aria-label="Close scanner">${I.close}</a>
      <div class="ar-title"><small>AR scanner</small><strong>Scan a ReproScience card</strong></div>
      <a class="icon-btn float" href="#/cards" aria-label="Printable AR cards">${I.cards}</a>
    </header>
    <div class="scan-frame" id="frame"><i></i><i></i><i></i><i></i><p id="status" role="status">Starting camera…</p></div>
    <div class="ar-sheet found" id="sheet" hidden>
      <div class="found-head"><span class="pill num" id="fPill"></span><strong id="fTitle"></strong></div>
      <p class="caption" id="fCap" aria-live="polite"></p>
      <div class="timeline" id="fTime" hidden aria-hidden="true"><div class="bar" id="fBar"></div></div>
      <div class="chips">
        <button class="chip on" id="sLbl" aria-pressed="true">${I.tag}Labels</button>
        <button class="chip" id="sVar" hidden>${I.swap}Show male</button>
        <button class="chip" id="sAnim">${I.play}Animation</button>
        <a class="chip" id="sOpen">${I.book}Lesson</a>
      </div>
    </div>
  </div>`;
  const { mountScanner } = await import('./scan.js');
  let sc, variant = 0, labels = true;
  const status = $('#status');
  try {
    sc = await mountScanner($('#scanStage'), {
      onFound: (s, slot) => {
        $('#frame').classList.add('hide');
        $('#sheet').hidden = false;
        $('#fPill').textContent = s.id;
        $('#fTitle').textContent = s.title;
        $('#fCap').textContent = slot.mode === 'anim' ? s.anim.steps[0].text : `${s.ar.caption} Drag to turn it, pinch to resize.`;
        $('#sOpen').href = `#/topic/${s.id}`;
        $('#sVar').hidden = s.ar.model !== 'female-system' || slot.mode === 'anim';
        $('#sAnim').innerHTML = slot.mode === 'anim' ? `${I.cube}3D model` : `${I.play}Animation`;
        $('#fTime').hidden = slot.mode !== 'anim';
        if (!(progress.topics[s.id] || {}).scanned) mark(s.id, { scanned: true });
        navigator.vibrate?.(30);
      },
      onLost: () => { $('#frame').classList.remove('hide'); status.textContent = 'Card lost. Point the camera at a card again.'; },
      onPart: (p) => {
        const cur = sc.current; if (!cur) return;
        $('#fCap').innerHTML = p ? `<strong>${esc(p.name)}:</strong> ${esc(p.info)}` : esc(cur.sub.ar.caption);
      },
      onAnimTime: (t, d) => {
        const cur = sc.current; if (!cur) return;
        $('#fBar').style.transform = `scaleX(${t / d})`;
        let i = 0; cur.sub.anim.steps.forEach((st, k) => { if (t >= st.at) i = k; });
        const txt = cur.sub.anim.steps[i].text;
        if ($('#fCap').textContent !== txt && !$('#fCap').querySelector('strong')) $('#fCap').textContent = txt;
        if (t > d - 0.2) mark(cur.sub.id, { animWatched: true });
      },
    });
    status.textContent = 'Point the camera at an AR card';
  } catch (e) {
    console.error(e);
    status.innerHTML = `The camera could not start.<br><small>Allow camera access, then open the app from its https:// link. (${esc(e.message || e)})</small>`;
    return;
  }
  cleanup = () => sc.dispose();
  $('#sLbl').onclick = (e) => { labels = !labels; sc.setLabels(labels); e.currentTarget.classList.toggle('on', labels); e.currentTarget.setAttribute('aria-pressed', labels); };
  $('#sVar').onclick = (e) => { variant = 1 - variant; sc.setVariant(variant); e.currentTarget.innerHTML = `${I.swap}Show ${variant ? 'female' : 'male'}`; };
  $('#sAnim').onclick = (e) => {
    const on = sc.toggleAnimation();
    const cur = sc.current;
    e.currentTarget.innerHTML = on ? `${I.cube}3D model` : `${I.play}Animation`;
    $('#fTime').hidden = !on;
    $('#sVar').hidden = on || cur.sub.ar.model !== 'female-system';
    $('#fCap').textContent = on ? cur.sub.anim.steps[0].text : cur.sub.ar.caption;
  };
};

// --------------------------------------------- Quiz hub
screens.quizzes = () => {
  root.innerHTML = `
  <div class="screen has-nav">
    <header class="page-head"><h1>Quizzes</h1><p class="sub">5 questions for each subtopic</p></header>
    <ol class="topic-list">
      ${SUBTOPICS.map((s) => {
        const t = progress.topics[s.id] || {};
        const passed = (t.bestScore || 0) >= 3;
        return `<li><a class="card topic-row" href="#/quiz/${s.id}">
          <span class="topic-no num">${s.id}</span>
          <span class="grow"><strong>${esc(s.title)}</strong>
            <small>${t.attempts ? `Best score <span class="num">${t.bestScore}/${s.quiz.length}</span>` : 'Not attempted yet'}</small></span>
          ${passed ? `<span class="done-mark" aria-label="Passed">${I.check}</span>` : `<span class="chev" aria-hidden="true">${I.next}</span>`}
        </a></li>`;
      }).join('')}
    </ol>
  </div>${nav('quiz')}`;
};

// --------------------------------------------- Quiz
screens.quiz = (id) => {
  const s = byId(id);
  if (!s) return go('#/quizzes');
  const qs = [...s.quiz].sort(() => Math.random() - 0.5);
  let i = 0, score = 0;
  const render = () => {
    const q = qs[i];
    root.innerHTML = `
    <div class="screen quiz">
      ${topbar(`Quiz ${s.id}`, `#/topic/${s.id}/quiz`, `<span class="q-count num" aria-label="Question ${i + 1} of ${qs.length}">${i + 1}/${qs.length}</span>`)}
      ${bar(Math.round((i / qs.length) * 100), 'Quiz progress')}
      <div class="q-body">
        <h1 class="q-title">${esc(q.q)}</h1>
        <div class="options" role="group" aria-label="Answer options">${q.options.map((o, k) => `<button class="opt" data-k="${k}"><b aria-hidden="true">${'ABCD'[k]}</b><span>${esc(o)}</span><em class="tag"></em></button>`).join('')}</div>
        <div class="feedback" id="fb" hidden role="status" aria-live="polite"></div>
      </div>
    </div>`;
    $$('.opt').forEach((b) => b.onclick = () => {
      const k = +b.dataset.k, ok = k === q.answer;
      if (ok) score++;
      // Feedback is never colour alone: icons + words mark the right and chosen answers
      $$('.opt').forEach((x) => {
        x.disabled = true;
        const kk = +x.dataset.k, tag = x.querySelector('.tag');
        if (kk === q.answer) { x.classList.add('right'); tag.innerHTML = `${I.check}Correct answer`; }
        else if (kk === k) { x.classList.add('wrong'); tag.innerHTML = `${I.close}Your answer`; }
      });
      const fb = $('#fb'); fb.hidden = false; fb.className = `feedback ${ok ? 'ok' : 'no'}`;
      fb.innerHTML = `<strong>${ok ? 'Correct.' : 'Not quite.'}</strong><p>${esc(q.explain)}</p>
        <button class="btn primary block" id="nextBtn">${i + 1 < qs.length ? 'Next question' : 'See my score'}</button>`;
      navigator.vibrate?.(ok ? 20 : [30, 40, 30]);
      $('#nextBtn').onclick = () => { i++; i < qs.length ? render() : finish(); };
      $('#nextBtn').focus({ preventScroll: true });
      fb.scrollIntoView({ behavior: reduceMotion() ? 'auto' : 'smooth', block: 'nearest' });
    });
  };
  const finish = async () => {
    try { progress = await db.addAttempt(id, score, qs.length); } catch (e) { console.warn(e); }
    const pass = score >= 3;
    const best = (progress.topics[id] || {}).bestScore || score;
    const nextSub = SUBTOPICS[SUBTOPICS.indexOf(s) + 1];
    root.innerHTML = `
    <div class="screen quiz">
      ${topbar(`Quiz ${s.id}`, `#/topic/${s.id}`)}
      <section class="card result">
        <p class="score-big num">${score}<span>/${qs.length}</span></p>
        ${bar(Math.round((score / qs.length) * 100), 'Your score')}
        <h1>${pass ? 'Subtopic quiz passed' : 'Almost there'}</h1>
        <p class="meta">${esc(s.id)} ${esc(s.title)}</p>
        <p>${pass ? 'Nice work. This subtopic’s quiz step is complete.' : 'You need 3 or more. Review the lesson, then try again.'}</p>
        <p class="meta">Best score <span class="num">${best}/${qs.length}</span></p>
        <a class="btn primary block" href="#/quiz/${s.id}?r=${Date.now()}">Try again</a>
        ${nextSub ? `<a class="btn secondary block" href="#/topic/${nextSub.id}">Next: ${esc(nextSub.id)} ${esc(nextSub.title)}</a>` : `<a class="btn secondary block" href="#/progress">View my progress</a>`}
      </section>
    </div>`;
  };
  render();
};

// --------------------------------------------- Progress
screens.progress = () => {
  const done = SUBTOPICS.filter((s) => pct(s.id) === 100).length;
  const totalBest = SUBTOPICS.reduce((a, s) => a + ((progress.topics[s.id] || {}).bestScore || 0), 0);
  const totalQ = SUBTOPICS.reduce((a, s) => a + s.quiz.length, 0);
  const scanned = SUBTOPICS.filter((s) => (progress.topics[s.id] || {}).scanned).length;
  root.innerHTML = `
  <div class="screen">
    ${topbar('Progress', '#/home')}
    <header class="page-head"><h1>My progress</h1></header>
    <section class="card summary">
      <h2>${done} of 7 subtopics finished</h2>
      <p class="sub"><span class="num">${overall()}%</span> of ${esc(CHAPTER.title)} complete</p>
      ${bar(overall(), 'Chapter progress')}
      <dl class="facts">
        <div><dt>Subtopics finished</dt><dd class="num">${done}/7</dd></div>
        <div><dt>Best quiz marks</dt><dd class="num">${totalBest}/${totalQ}</dd></div>
        <div><dt>Cards scanned</dt><dd class="num">${scanned}/7</dd></div>
      </dl>
    </section>
    <h2 class="section-title">By subtopic</h2>
    <ol class="topic-list">
      ${SUBTOPICS.map((s) => {
        const st = steps(s.id);
        return `<li><a class="card topic-row" href="#/topic/${s.id}">
          <span class="topic-no num">${s.id}</span>
          <span class="grow"><strong>${esc(s.title)}</strong>
            <span class="step-dots">${STEP_NAMES.map(([k, l]) => `<span class="${st[k] ? 'on' : ''}">${st[k] ? I.check : ''}${l}</span>`).join('')}</span></span>
        </a></li>`;
      }).join('')}
    </ol>
    ${progress.attempts.length ? `<h2 class="section-title">Recent quizzes</h2>
      <div class="card attempts">${progress.attempts.slice(0, 8).map((a) => `<div><span>${esc(a.id)} ${esc((byId(a.id) || {}).title || '')}</span><b class="num">${a.score}/${a.total}</b><small>${new Date(a.at).toLocaleDateString('en-GB')}</small></div>`).join('')}</div>` : ''}
  </div>`;
};

// --------------------------------------------- Printable AR cards
screens.cards = () => {
  root.innerHTML = `
  <div class="screen">
    ${topbar('AR cards', '#/scan')}
    <header class="page-head"><h1>Print the AR cards</h1><p class="sub">One card for each subtopic. Scan a card to see its 3D model.</p></header>
    <section class="card tips">
      <ul>
        <li>Print in colour on A4, or show a card on another screen.</li>
        <li>Keep the card flat and use good lighting.</li>
      </ul>
      <a class="btn primary block" href="assets/cards/ReproScience-AR-Cards.pdf" target="_blank" rel="noopener">${I.print}Open printable PDF</a>
    </section>
    <div class="card-grid">
      ${SUBTOPICS.map((s) => `<figure class="print-card"><a href="assets/cards/card-${s.card + 1}.png" target="_blank" rel="noopener"><img src="assets/cards/card-${s.card + 1}.png" alt="AR card for ${s.id} ${esc(s.title)}" width="1000" height="1300" loading="lazy"></a><figcaption><span class="num">${s.id}</span> ${esc(s.title)}</figcaption></figure>`).join('')}
    </div>
  </div>`;
};

// --------------------------------------------- Profile
screens.profile = () => {
  const u = db.user();
  root.innerHTML = `
  <div class="screen">
    ${topbar('Profile', '#/home')}
    <header class="profile-head">
      <span class="avatar">${esc(initials(u.name))}</span>
      <div><h1>${esc(u.name)}</h1><p class="sub">${u.guest ? 'Guest account' : esc(u.email)}</p></div>
    </header>
    <nav class="card menu" aria-label="Profile">
      <a href="#/progress">${I.chart}<span>My progress</span>${I.next}</a>
      <a href="#/cards">${I.cards}<span>Printable AR cards</span>${I.next}</a>
      <button id="resetBtn">${I.trash}<span>Reset my progress</span></button>
      <button id="outBtn">${I.logout}<span>Log out</span></button>
    </nav>
    <section class="card about">
      <img src="assets/brand/logo-stacked.png" alt="ReproScience" width="120" height="88">
      <p>An augmented reality learning companion for ${esc(CHAPTER.title)} (${esc(CHAPTER.subtitle)}).</p>
      <p class="meta">${esc(ABOUT.note)} · by ${esc(ABOUT.by)} · ${db.mode === 'local' ? 'Data saved on this device' : 'Data saved to your account'}</p>
    </section>
  </div>`;
  $('#outBtn').onclick = async () => { await db.logout(); go('#/login'); };
  $('#resetBtn').onclick = async () => {
    if (!confirm('Reset all your progress and quiz scores? This cannot be undone.')) return;
    await db.resetProgress(); progress = await db.getProgress(); toast('Progress reset'); screens.profile();
  };
};

// ------------------------------------------------------------ router
async function route() {
  if (cleanup) { try { await cleanup(); } catch (e) { console.warn(e); } cleanup = null; }
  const [path] = location.hash.replace(/^#\/?/, '').split('?');
  const [name, a, b] = path.split('/');
  const user = db.user();
  if (!user && name !== 'login') return go('#/login');
  if (user && (!name || name === 'login')) return go('#/home');
  if (user) { try { progress = await db.getProgress(); } catch (e) { console.warn(e); } }
  const fn = screens[name] || screens.home;
  document.body.dataset.screen = name;
  window.scrollTo(0, 0);
  await fn(a, b);
  // Move focus to the page heading for screen-reader users
  const h = root.querySelector('h1');
  if (h) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); }
}

async function start() {
  try { await db.init(); } catch (e) { console.error('Database init failed', e); toast('Database offline: using this device only'); }
  try { await document.fonts.ready; } catch { /* fonts are optional */ }
  window.addEventListener('hashchange', route);
  route();
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
}
start();
