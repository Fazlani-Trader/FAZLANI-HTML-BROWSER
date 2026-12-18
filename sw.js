const VER = 'fzl-browser-v7';
const SHELL = [
  './',
  'index.html',
  'manifest.webmanifest',
  'icon-192.png',
  'icon-512.png',
  'apple-touch-icon.png'
];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(VER)
      .then(c => c.addAll(SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(ks => Promise.all(
        ks.filter(k => k !== VER && k !== 'fzl-share')
          .map(k => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  const url = new URL(req.url);

  if (req.method === 'POST' && url.pathname.endsWith('/share-target')) {
    e.respondWith((async () => {
      try {
        const fd = await req.formData();
        const c = await caches.open('fzl-share');
        for (const k of await c.keys()) await c.delete(k);
        let i = 0;
        for (const f of fd.getAll('files')) {
          if (!(f instanceof File)) continue;
          await c.put(
            './shared/' + (i++) + '-' + Date.now(),
            new Response(f, {
              headers: {
                'x-name': encodeURIComponent(f.name || 'shared.html'),
                'content-type': f.type || 'text/html'
              }
            })
          );
        }
      } catch (err) {}
      return Response.redirect('./?share=1', 303);
    })());
    return;
  }

  if (req.method !== 'GET' || url.origin !== location.origin) return;

  e.respondWith(
    fetch(req)
      .then(r => {
        if (r.ok && r.type === 'basic') {
          const cp = r.clone();
          caches.open(VER).then(c => c.put(req, cp));
        }
        return r;
      })
      .catch(() =>
        caches.match(req).then(r => {
          if (r) return r;
          if (req.mode === 'navigate') return caches.match('index.html');
        })
      )
  );
});