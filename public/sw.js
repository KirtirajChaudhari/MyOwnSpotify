const version='timbra-BUILD_HASH'
const assets=['/','/app.css','/app.js','/hero.svg','/art0.svg','/art1.svg','/art2.svg','/art3.svg','/art4.svg','/manifest.webmanifest','/icon.svg']
self.addEventListener('install',e=>e.waitUntil(caches.open(version).then(c=>c.addAll(assets))))
self.addEventListener('activate',e=>e.waitUntil((async()=>{for(const k of await caches.keys())if(k.startsWith('timbra-')&&k!==version)await caches.delete(k);await clients.claim()})()))
self.addEventListener('fetch',e=>{
const u=new URL(e.request.url)
if(u.origin===location.origin&&assets.includes(u.pathname)&&!u.search)e.respondWith(caches.open(version).then(async c=>(await c.match(u.pathname))||fetch(e.request)))
})
