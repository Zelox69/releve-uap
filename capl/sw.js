// Cache hors ligne de l'appli de relevé CAPL / CAPM.
// La page (index.html) est prise sur le réseau quand il y en a, sinon dans le cache.
// Les librairies et icônes viennent du cache. Changer V à chaque mise à jour.
const V = 'releve-capl-v10';
const FILES = [
  './', './index.html', './manifest.webmanifest',
  './icon-192.png', './icon-512.png', './apple-touch-icon.png',
  '../lib/zxing.min.js', '../lib/xlsx.full.min.js',
  '../lib/jspdf.umd.min.js', '../lib/jspdf.plugin.autotable.min.js', '../lib/jszip.min.js', '../lib/zxing-wasm-reader.js', '../lib/zxing_reader.wasm',
  '../lib/btls-charte.js', '../lib/charte/Jost-Light.ttf', '../lib/charte/Jost-Regular.ttf', '../lib/charte/Jost-Medium.ttf', '../lib/charte/logo-btls.png', '../lib/charte/filigrane-btls.png',
  '../lib/tess/tesseract.min.js', '../lib/tess/worker.min.js', '../lib/tess/eng.traineddata.gz',
  '../lib/tess/tesseract-core-lstm.wasm.js', '../lib/tess/tesseract-core-simd-lstm.wasm.js', '../lib/tess/tesseract-core-relaxedsimd-lstm.wasm.js'
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(V)
    .then(c => c.addAll(FILES.map(u => new Request(u, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('releve-capl-') && k !== V).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
function fromNetwork(req) {
  return new Promise((ok, ko) => {
    const t = setTimeout(() => ko(new Error('timeout')), 4000);
    fetch(req, { cache: 'no-store' }).then(r => { clearTimeout(t); r.ok ? ok(r) : ko(new Error('http')); }, err => { clearTimeout(t); ko(err); });
  });
}
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  if (req.mode === 'navigate' || url.pathname.endsWith('/index.html')) {
    e.respondWith(fromNetwork(req)
      .then(r => { const copy = r.clone(); caches.open(V).then(c => c.put('./index.html', copy)); return r; })
      .catch(() => caches.match('./index.html')));
    return;
  }
  e.respondWith(caches.match(req, { ignoreSearch: true }).then(hit => hit || fetch(req)));
});
