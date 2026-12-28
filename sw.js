// Keeps a copy of the site on the device so that it opens without the internet.
// Online, the newest files are used; the saved copy steps in when the connection is missing or slow.
const CACHE = 'urdu-textbook-1';
const SHELL = ['./', 'style.css', 'app.js', 'tools.js', 'manifest.webmanifest', 'icon.svg', 'icon-192.png', 'books/index.json', 'books/sample.book.json',
  'fonts/noto-nastaliq-urdu-arabic-400-normal.woff2', 'fonts/noto-nastaliq-urdu-arabic-700-normal.woff2',
  'fonts/alegreya-sans-latin-400-normal.woff2', 'fonts/alegreya-sans-latin-700-normal.woff2', 'fonts/alegreya-sans-latin-800-normal.woff2'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const q = e.request;
  if (q.method !== 'GET' || !q.url.startsWith(self.registration.scope)) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE), old = await c.match(q, { ignoreSearch: true });
    if (old && /\/fonts\/|\.png$/.test(new URL(q.url).pathname)) return old;
    const net = fetch(q).then(r => { if (r.ok) { c.put(q, r.clone()); return r; } return old || r; });
    if (!old) return net;
    return Promise.race([net.catch(() => old), new Promise(f => setTimeout(() => f(old), 3500))]);
  })());
});
