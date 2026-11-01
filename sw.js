const C='urban-drip-v19',FILES=['./','index.html','manifest.webmanifest','icon-192.png','icon-512.png','logo.png','apple-touch-icon.png','favicon.png','firebase-config.js'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(FILES)));self.skipWaiting()});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))));self.clients.claim()});
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=='GET'||u.pathname.startsWith('/api/')||u.origin!==location.origin)return;
  e.respondWith(fetch(e.request).then(r=>{const cp=r.clone();caches.open(C).then(c=>c.put(e.request,cp));return r}).catch(()=>caches.match(e.request).then(r=>r||caches.match('index.html'))));
});
// push from ZR Express (sent by api/zr-webhook.js), also works when the app is closed
self.addEventListener('push',e=>{
  let d={};try{d=e.data.json()}catch(_){d={title:'Urban Drip',body:e.data?e.data.text():''}}
  e.waitUntil(self.registration.showNotification(d.title||'Urban Drip',{body:d.body||'',icon:'icon-192.png',badge:'icon-192.png',tag:d.tag,renotify:true,data:{url:d.url||'./'}}));
});
self.addEventListener('notificationclick',e=>{
  e.notification.close();
  const url=new URL((e.notification.data&&e.notification.data.url)||'./',self.registration.scope).href;
  e.waitUntil(clients.matchAll({type:'window',includeUncontrolled:true}).then(list=>{
    for(const c of list){if('focus'in c){c.postMessage({open:url});return c.focus()}}
    return clients.openWindow(url);
  }));
});
