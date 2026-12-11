const CACHE = 'medlex-v1.9.11';
const ASSETS = ['./', './index.html', './app.css?v=1.9.11', './terms.js?v=1.9.11', './details.js?v=1.9.11',
  './definitions.js?v=1.9.11', './associations.js?v=1.9.11', './specimen.js?v=1.9.11', './updates.js?v=1.9.11', './app.js?v=1.9.11',
  './arrow-topic/topic.css', './arrow-topic/data.js', './arrow-topic/topic.js',
  './arrow-topic/yhz-data.js', './arrow-topic/yhz-exam-data.js',
  './arrow-topic/exam.css', './arrow-topic/exam-data.js', './arrow-topic/exam.js',
  './manifest.webmanifest', './icon-192.png', './icon-512.png'];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys
    .filter(key => key.startsWith('medlex-') && key !== CACHE)
    .map(key => caches.delete(key)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(() => caches.match('./index.html')));
    return;
  }
  event.respondWith(caches.match(request).then(response => response || fetch(request)));
});
