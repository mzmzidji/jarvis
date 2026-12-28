// Jarvis s'ouvre même sans réseau. La page est toujours reprise en ligne d'abord ; les fichiers de voix ont leur propre cache.
const C='jarvis-page-2';
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(['./','icone.png','app.webmanifest','police/b200.woff2','police/b300.woff2','police/b400.woff2','police/b600.woff2'])).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin||/\/(voix|oreille)\//.test(u.pathname))return;e.respondWith(fetch(e.request).then(r=>{if(r.ok){const k=r.clone();caches.open(C).then(c=>c.put(e.request,k))}return r}).catch(()=>caches.match(e.request,{ignoreSearch:true}).then(r=>r||caches.match('./'))))});
