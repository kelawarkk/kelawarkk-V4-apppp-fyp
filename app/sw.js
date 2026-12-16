// Service worker: caches the app so it opens fast and works offline after the first visit.
// Change VERSION whenever you update the app so phones download the new files.
const VERSION = 'rsar-v6';
const CORE = [
  './', './index.html', './css/style.css', './manifest.json',
  './js/app.js', './js/content.js', './js/db.js', './js/firebase-config.js', './js/icons.js',
  './js/models.js', './js/viewer.js', './js/scan.js', './js/place.js', './js/notebook.js', './fonts/poppins-400.woff2', './fonts/poppins-500.woff2', './fonts/poppins-600.woff2', './fonts/poppins-700.woff2', './assets/brand/symbol.png', './assets/brand/symbol-reversed.png', './assets/brand/logo-stacked.png', './lib/three/addons/environments/RoomEnvironment.js',
  './lib/three/three.module.js', './lib/three/addons/controls/OrbitControls.js',
  './lib/three/addons/loaders/GLTFLoader.js', './lib/three/addons/utils/BufferGeometryUtils.js',
  './lib/three/addons/renderers/CSS3DRenderer.js',
  './lib/mindar/mindar-image-three.prod.js', './lib/mindar/controller-mGt1s8dJ.js', './lib/mindar/ui-fBadYuor.js',
  './assets/targets/targets.mind', './assets/icons/icon-192.png', './assets/icons/favicon-32.png',
];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return; // Firebase etc. go to network
  e.respondWith(
    fetch(e.request).then((res) => {
      const copy = res.clone();
      caches.open(VERSION).then((c) => c.put(e.request, copy));
      return res;
    }).catch(() => caches.match(e.request))
  );
});
