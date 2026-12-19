const CACHE = 'zakerly-v2';
const FILES = ['./','index.html','css/style.css','js/config.js','js/utils.js','js/api.js','js/prompts.js','js/summary.js','js/qa.js','js/app.js','manifest.json','icons/icon-192.png','icons/icon-512.png','icons/logo.svg'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// network-first، وعند انقطاع الإنترنت يفتح النسخة المحفوظة
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(fetch(e.request).then(r => {
    const copy = r.clone();
    caches.open(CACHE).then(c => c.put(e.request, copy)).catch(() => {});
    return r;
  }).catch(() => caches.match(e.request)));
});
