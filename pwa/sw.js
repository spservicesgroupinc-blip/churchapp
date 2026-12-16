const cacheName='garrett-__VERSION__';
const shell=['/my-church','/pwa/app.js','/pwa/church.css','/pwa/content.js','/pwa/app.webmanifest',
  '/pwa/icon-192.png','/pwa/icon-512.png','/assets/chapel.jpg','/assets/tom.jpg',
  '/assets/fonts/dm-sans.woff2','/assets/fonts/newsreader.woff2'];
self.addEventListener('install',e=>e.waitUntil(
  caches.open(cacheName).then(c=>c.addAll(shell)).then(()=>self.skipWaiting())
));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  for(const key of await caches.keys()) if(key.startsWith('garrett-') && key!==cacheName) await caches.delete(key);
  await self.clients.claim();
})()));
self.addEventListener('fetch',e=>{
  const url=new URL(e.request.url);
  if(e.request.method!=='GET'||url.origin!==self.location.origin||!shell.includes(url.pathname)||url.search) return;
  e.respondWith(caches.open(cacheName).then(async cache=>(await cache.match(e.request))||fetch(e.request)));
});
