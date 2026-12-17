// =====================================================================
// Data layer: login + progress + quiz scores
// Uses Firebase (Auth + Firestore) when firebase-config.js is filled in,
// otherwise a local demo database stored in the browser (localStorage).
// Both expose exactly the same functions, so the rest of the app does not
// care which one is running.
// =====================================================================
import { firebaseConfig } from './firebase-config.js';

const FB_VER = '10.12.2';
const FB = `https://www.gstatic.com/firebasejs/${FB_VER}`;

const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage full or blocked */ } },
  del(k) { try { localStorage.removeItem(k); } catch { /* ignore */ } },
};

async function sha256(s) {
  if (!crypto.subtle) return s; // very old browsers
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
}

// ------------------------------------------------------------ local
function localBackend() {
  let user = store.get('rsar_session', null);
  const listeners = new Set();
  const emit = () => listeners.forEach((f) => f(user));
  const setUser = (u) => { user = u; u ? store.set('rsar_session', u) : store.del('rsar_session'); emit(); };
  const pkey = () => `rsar_progress_${user ? user.uid : 'none'}`;
  return {
    mode: 'local',
    async init() {},
    onAuth(f) { listeners.add(f); f(user); return () => listeners.delete(f); },
    user: () => user,
    async register(name, email, pass) {
      email = email.trim().toLowerCase();
      const users = store.get('rsar_users', {});
      if (users[email]) throw new Error('This email is already registered. Please log in.');
      const uid = 'u_' + Math.random().toString(36).slice(2, 10);
      users[email] = { uid, name, hash: await sha256(email + ':' + pass), createdAt: Date.now() };
      store.set('rsar_users', users);
      setUser({ uid, name, email, guest: false });
    },
    async login(email, pass) {
      email = email.trim().toLowerCase();
      const u = store.get('rsar_users', {})[email];
      if (!u || u.hash !== (await sha256(email + ':' + pass))) throw new Error('Wrong email or password.');
      setUser({ uid: u.uid, name: u.name, email, guest: false });
    },
    async guest(name) {
      setUser({ uid: 'guest_' + Math.random().toString(36).slice(2, 8), name: name || 'Guest', email: '', guest: true });
    },
    async logout() { setUser(null); },
    async getProgress() { return store.get(pkey(), { topics: {}, attempts: [] }); },
    async saveTopic(id, patch) {
      const p = store.get(pkey(), { topics: {}, attempts: [] });
      p.topics[id] = { ...(p.topics[id] || {}), ...patch, updatedAt: Date.now() };
      store.set(pkey(), p);
      return p;
    },
    async addAttempt(id, score, total) {
      const p = store.get(pkey(), { topics: {}, attempts: [] });
      p.attempts.unshift({ id, score, total, at: Date.now() });
      p.attempts = p.attempts.slice(0, 100);
      const t = p.topics[id] || {};
      p.topics[id] = { ...t, lastScore: score, total, bestScore: Math.max(score, t.bestScore || 0), attempts: (t.attempts || 0) + 1, updatedAt: Date.now() };
      store.set(pkey(), p);
      return p;
    },
    async resetProgress() { store.del(pkey()); },
    // ---- notebook (sketches saved as compressed JPEG data URLs)
    async listSketches() { return store.get(`rsar_notebook_${user ? user.uid : 'none'}`, []); },
    async saveSketch(page) {
      const k = `rsar_notebook_${user ? user.uid : 'none'}`;
      const list = store.get(k, []);
      const item = { ...page, id: page.id || 'n_' + Date.now().toString(36), createdAt: page.createdAt || Date.now() };
      const i = list.findIndex((x) => x.id === item.id);
      if (i >= 0) list[i] = item; else list.unshift(item);
      store.set(k, list.slice(0, 60));
      return item;
    },
    async deleteSketch(id) {
      const k = `rsar_notebook_${user ? user.uid : 'none'}`;
      store.set(k, store.get(k, []).filter((x) => x.id !== id));
    },
  };
}

// ------------------------------------------------------------ firebase
function firebaseBackend() {
  let fb = null, user = null, cache = null;
  const listeners = new Set();
  const emit = () => listeners.forEach((f) => f(user));
  const api = {
    mode: 'firebase',
    async init() {
      const [{ initializeApp }, auth, fs] = await Promise.all([
        import(`${FB}/firebase-app.js`),
        import(`${FB}/firebase-auth.js`),
        import(`${FB}/firebase-firestore.js`),
      ]);
      const app = initializeApp(firebaseConfig);
      fb = { auth, fs, a: auth.getAuth(app), db: fs.getFirestore(app) };
      await new Promise((resolve) => {
        auth.onAuthStateChanged(fb.a, async (u) => {
          cache = null;
          if (u) {
            let name = u.displayName || (u.isAnonymous ? 'Guest' : (u.email || '').split('@')[0]);
            try {
              const snap = await fs.getDoc(fs.doc(fb.db, 'users', u.uid));
              if (snap.exists() && snap.data().name) name = snap.data().name;
            } catch { /* offline */ }
            user = { uid: u.uid, name, email: u.email || '', guest: u.isAnonymous };
          } else user = null;
          emit(); resolve();
        });
      });
    },
    onAuth(f) { listeners.add(f); f(user); return () => listeners.delete(f); },
    user: () => user,
    async register(name, email, pass) {
      const { auth, fs, a, db } = fb;
      const cred = await auth.createUserWithEmailAndPassword(a, email.trim(), pass).catch(nice);
      await auth.updateProfile(cred.user, { displayName: name });
      await fs.setDoc(fs.doc(db, 'users', cred.user.uid), { name, email: email.trim(), createdAt: fs.serverTimestamp() });
      user = { uid: cred.user.uid, name, email, guest: false }; emit();
    },
    async login(email, pass) { await fb.auth.signInWithEmailAndPassword(fb.a, email.trim(), pass).catch(nice); },
    async guest(name) {
      const cred = await fb.auth.signInAnonymously(fb.a).catch(nice);
      await fb.fs.setDoc(fb.fs.doc(fb.db, 'users', cred.user.uid), { name: name || 'Guest', guest: true, createdAt: fb.fs.serverTimestamp() }, { merge: true });
      user = { uid: cred.user.uid, name: name || 'Guest', email: '', guest: true }; emit();
    },
    async logout() { await fb.auth.signOut(fb.a); },
    async getProgress() {
      if (cache) return cache;
      const { fs, db } = fb;
      const snap = await fs.getDoc(fs.doc(db, 'progress', user.uid));
      const data = snap.exists() ? snap.data() : {};
      const q = fs.query(fs.collection(db, 'progress', user.uid, 'attempts'), fs.orderBy('at', 'desc'), fs.limit(50));
      const at = await fs.getDocs(q).catch(() => ({ docs: [] }));
      cache = { topics: data.topics || {}, attempts: at.docs.map((d) => d.data()) };
      return cache;
    },
    async saveTopic(id, patch) {
      const p = await api.getProgress();
      p.topics[id] = { ...(p.topics[id] || {}), ...patch, updatedAt: Date.now() };
      await fb.fs.setDoc(fb.fs.doc(fb.db, 'progress', user.uid), { topics: { [id]: p.topics[id] } }, { merge: true });
      return p;
    },
    async addAttempt(id, score, total) {
      const p = await api.getProgress();
      const t = p.topics[id] || {};
      const a = { id, score, total, at: Date.now() };
      p.attempts.unshift(a);
      await fb.fs.addDoc(fb.fs.collection(fb.db, 'progress', user.uid, 'attempts'), a);
      return api.saveTopic(id, { lastScore: score, total, bestScore: Math.max(score, t.bestScore || 0), attempts: (t.attempts || 0) + 1 });
    },
    // ---- notebook: progress/{uid}/notebook/{pageId}
    async listSketches() {
      const { fs, db } = fb;
      const q = fs.query(fs.collection(db, 'progress', user.uid, 'notebook'), fs.orderBy('createdAt', 'desc'), fs.limit(60));
      const snap = await fs.getDocs(q);
      return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    },
    async saveSketch(page) {
      const { fs, db } = fb;
      const id = page.id || 'n_' + Date.now().toString(36);
      const item = { ...page, id, createdAt: page.createdAt || Date.now() };
      await fs.setDoc(fs.doc(db, 'progress', user.uid, 'notebook', id), item);
      return item;
    },
    async deleteSketch(id) { await fb.fs.deleteDoc(fb.fs.doc(fb.db, 'progress', user.uid, 'notebook', id)); },
    async resetProgress() {
      await fb.fs.setDoc(fb.fs.doc(fb.db, 'progress', user.uid), { topics: {} });
      cache = null;
    },
  };
  return api;
}

function nice(e) {
  const map = {
    'auth/email-already-in-use': 'This email is already registered. Please log in.',
    'auth/invalid-email': 'Please enter a valid email address.',
    'auth/weak-password': 'Password must be at least 6 characters.',
    'auth/invalid-credential': 'Wrong email or password.',
    'auth/wrong-password': 'Wrong email or password.',
    'auth/user-not-found': 'No account found with this email.',
    'auth/network-request-failed': 'No internet connection.',
    'auth/admin-restricted-operation': 'Guest login is disabled. Enable Anonymous sign-in in Firebase.',
  };
  throw new Error(map[e.code] || e.message);
}

const useFirebase = !!(firebaseConfig && firebaseConfig.apiKey);
export const db = useFirebase ? firebaseBackend() : localBackend();
