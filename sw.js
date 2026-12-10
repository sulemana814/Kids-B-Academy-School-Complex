const CACHE = 'kidsb-install-v2';
self.addEventListener('install', e => {self.skipWaiting();e.waitUntil(caches.open(CACHE).then(c=>c.addAll(['./icon-192.png','./icon-512.png','./manifest.webmanifest'])));});
self.addEventListener('activate', e => {e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('kidsb-install-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));});
self.addEventListener('fetch', e => {if(e.request.mode==='navigate'){e.respondWith(fetch(e.request).catch(()=>new Response('<!doctype html><meta name="viewport" content="width=device-width"><h1>Kids-B Academy</h1><p>Internet connection required. Reconnect and reopen the app.</p>',{headers:{'Content-Type':'text/html; charset=utf-8'}})));}});
