const CACHE = 'eldeeb-v4';
const SHELL = ['./', 'index.html', 'styles.css', 'app.js', 'data/products.json'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});
self.addEventListener('fetch', e => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET') return;            // مفيش أي تدخل في الإرسال
  if (url.origin !== location.origin) return;  // ولا في طلبات الـAPI (Supabase)
  if (url.pathname.indexOf('/v2/') !== -1) return; // صفحات v2 دايمًا من الشبكة
  e.respondWith(caches.match(req).then(r => r || fetch(req).then(resp => {
    const copy = resp.clone();
    caches.open(CACHE).then(c => c.put(req, copy)).catch(() => {});
    return resp;
  }).catch(() => caches.match('index.html'))));
});
