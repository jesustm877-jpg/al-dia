'use strict';
const REV='v9-astra-19';
const PREFIX='al-dia-astra-'+self.registration.scope+'-';
const CACHE=PREFIX+REV;
const ROOT=new URL(self.registration.scope);
const SHELL=new URL('./',ROOT).href;
const assets=['manifest.webmanifest','icon-192.png','icon-512.png','mask-512.png','nubecita.webp'].map(name=>new URL(name,ROOT).href);
const marker='<meta name="al-dia-shell" content="'+REV+'">';
async function isShell(response) {
  if(!response.ok || response.redirected || !response.headers.get('content-type')?.includes('text/html')) return false;
  return (await response.clone().text()).includes(marker);
}
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const page=await fetch(SHELL,{cache:'no-store',credentials:'same-origin'});
  if(!await isShell(page))throw new Error('No se recibió el archivo de Al día');
  const cache=await caches.open(CACHE);
  await cache.put(SHELL,page);
  await Promise.all(assets.map(async url=>{
    try {
      const asset=await fetch(url,{cache:'reload',credentials:'same-origin'});
      if(asset.ok&&!asset.redirected)await cache.put(url,asset);
    } catch {}
  }));
  await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  const keys=await caches.keys();
  await Promise.all(keys.filter(key=>key!==CACHE && key.startsWith(PREFIX)).map(key=>caches.delete(key)));
  await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
  const req=event.request;
  if(req.method!=='GET')return;
  const url=new URL(req.url);
  if(url.origin!==ROOT.origin)return;
  const isStart=url.pathname===ROOT.pathname || url.pathname===new URL('index.html',ROOT).pathname;
  const asset=assets.includes(url.href);
  if(!(req.mode==='navigate' && isStart) && !asset)return;
  event.respondWith((async()=>{
    try{
      // La portada se revalida siempre con el servidor: si no, el navegador reutiliza hasta
      // 10 minutos la revisión anterior que GitHub Pages deja en su caché HTTP.
      return await fetch(req,asset?undefined:{cache:'no-cache'});
    }catch {
      const saved=await (await caches.open(CACHE)).match(asset?url.href:SHELL);
      return saved || new Response('Abre Al día con conexión una vez para usarlo después sin internet.',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store'}});
    }
  })());
});
