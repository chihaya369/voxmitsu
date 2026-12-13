// Each deployment owns only caches for this application scope.
const scope = self.registration.scope;
const prefix = 'voxmitsu:' + scope + ':';
const version = prefix + '3e31e40623673d3';
const assets = [
  "./",
  "./index.html",
  "./studio.css",
  "./adaptive.css",
  "./inputs.js",
  "./voxels.js",
  "./studio.js",
  "./pet.js",
  "./pet.css",
  "./renderer.js",
  "./project.js",
  "./mesh.js",
  "./print-lab.css",
  "./filaments.js",
  "./print-lab.js",
  "./kit.js",
  "./motion.js",
  "./gif.js",
  "./atelier.js",
  "./atelier.css",
  "./compare.js",
  "./create.js",
  "./create.css",
  "./title.css",
  "./title.js",
  "./lang-choice.js",
  "./messages.js",
  "./messages-more.js",
  "./locale.js",
  "./locale.css",
  "./letter-art.js",
  "./letter-studio.js",
  "./letter.css",
  "./works.js",
  "./forms.js",
  "./workshop.css",
  "./workshop-lang.js",
  "./share-art.js",
  "./share.js",
  "./share.css",
  "./cosmos.css",
  "./main.js",
  "./pwa.js",
  "./browser-guide.js",
  "./browser-guide.css",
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
    // Fetch one consistent release. Separate its requests from old HTTP cache entries.
    const build = version.slice(prefix.length);
    await cache.addAll(assets.map(name => {
      const url = new URL(name, scope);
      url.searchParams.set('build', build);
      return new Request(url, {cache: 'reload'});
    }));
    // Activate only after the whole release is available. Leave open documents intact.
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith(prefix) && key !== version) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('message', event => {
  if (event.data === 'creator-ready') event.ports[0]?.postMessage('ready');
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  url.search = '';
  // This path was never cached by versions that started in the sample editor.
  if (url.href === new URL('start.html', scope).href) url.href = new URL('index.html', scope).href;
  if (!urls.has(url.href)) return;
  event.respondWith((async () => {
    const cache = await caches.open(version);
    url.searchParams.set('build', version.slice(prefix.length));
    const saved = await cache.match(url.href);
    return saved || fetch(event.request);
  })());
});
