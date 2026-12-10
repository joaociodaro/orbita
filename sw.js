const C="orb-v7",SHELL=["./","index.html","config.js","lib/sync.js","apps/plataforma.html","apps/estudio.html","apps/plano.html","apps/pontos.html","apps/conteudo.html","manifest.webmanifest","icons/icon-192.png","icons/logo-128.png"];
self.addEventListener("install",e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting()))});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
/* rede primeiro (pega atualizações na hora); sem internet, usa a cópia guardada */
self.addEventListener("fetch",e=>{const u=new URL(e.request.url);if(e.request.method!=="GET"||u.origin!==location.origin)return;
 e.respondWith(fetch(e.request).then(r=>{const cp=r.clone();caches.open(C).then(c=>c.put(e.request,cp));return r}).catch(()=>caches.match(e.request).then(r=>r||caches.match("index.html"))))});
