const key='earth-'+self.registration.scope+'-1'
self.oninstall=e=>e.waitUntil(caches.open(key).then(c=>c.addAll(['./','index.html','music.mp3','mill.ttf','mill.png'])))
self.onfetch=e=>{if(e.request.url.startsWith(self.registration.scope))e.respondWith(fetch(e.request).catch(()=>caches.open(key).then(c=>c.match(e.request))))}
