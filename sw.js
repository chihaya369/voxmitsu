// Each deployment owns only caches for this application scope.
const scope = self.registration.scope;
const prefix = 'voxmitsu:' + scope + ':';
const version = prefix + '6dfdb1025b652e1';
const assets = [
  "./",
  "./index.html",
  "./studio.css",
  "./adaptive.css",
  "./inputs.js",
  "./voxels.js",
  "./studio.js",
  "./renderer.js",
  "./project.js",
  "./mesh.js",
  "./print-lab.css",
  "./filaments.js",
  "./print-lab.js",
  "./kit.js",
  "./atelier.js",
  "./atelier.css",
  "./compare.js",
  "./create.js",
  "./create.css",
  "./main.js",
  "./pwa.js",
  "./manifest.webmanifest",
  "./icon-192.png",
  "./icon-512.png",
  "./maskable.png",
  "./apple-touch-icon.png"
];
const urls = new Set(assets.map(name => new URL(name, scope).href));

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(version);
    await cache.addAll(assets.map(name => new Request(new URL(name, scope), {cache: 'reload'})));
  })());
});

// A new version waits for existing editor windows to close. No forced reload.
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith(prefix) && key !== version) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  url.search = '';
  if (!urls.has(url.href)) return;
  event.respondWith((async () => {
    const cache = await caches.open(version);
    const saved = await cache.match(url.href);
    return saved || fetch(event.request);
  })());
});
