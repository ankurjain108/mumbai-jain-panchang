const CACHE_NAME='jain-panchang-v4';
const CORE=['/manifest.json','/icon-192.png','/icon-512.png','/apple-touch-icon.png','/icon.svg'];
self.addEventListener('install',e=>e.waitUntil((async()=>{const c=await caches.open(CACHE_NAME);await Promise.allSettled(CORE.map(x=>c.add(x)));await self.skipWaiting();})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{const keys=await caches.keys();await Promise.all(keys.filter(k=>k.startsWith('jain-panchang-')&&k!==CACHE_NAME).map(k=>caches.delete(k)));await self.clients.claim();})()));
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET')return;const u=new URL(r.url);if(u.origin!==self.location.origin)return;
if(r.mode==='navigate'){e.respondWith((async()=>{try{const x=await fetch(r);if(x.ok){const c=await caches.open(CACHE_NAME);await c.put('/index.html',x.clone());}return x;}catch{return await caches.match('/index.html')||new Response('Offline application shell unavailable.',{status:503});}})());return;}
if(u.pathname.endsWith('.ics')){e.respondWith((async()=>{try{const x=await fetch(r);if(x.ok){const c=await caches.open(CACHE_NAME);await c.put(r,x.clone());}return x;}catch{return await caches.match(r)||new Response('Calendar unavailable offline.',{status:503});}})());return;}
if(u.pathname.startsWith('/assets/'))e.respondWith((async()=>{const cached=await caches.match(r);if(cached)return cached;const x=await fetch(r);if(x.ok){const c=await caches.open(CACHE_NAME);await c.put(r,x.clone());}return x;})());});
