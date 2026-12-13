// The publication build replaces the version and asset list with a content hash.
const VERSION='development';
const ASSETS=['./','./index.html','./town.css','./manifest.webmanifest','../assets/content-data.js'];
const CACHE='workbooks-town-'+VERSION;
const THREE='https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
self.addEventListener('install',event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(CACHE);
    await cache.addAll(ASSETS);
    // A CDN outage must not prevent installation of the accessible catalog.
    await cache.add(new Request(THREE,{mode:'cors'})).catch(()=>{});
  })());
});
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    for(const key of await caches.keys())if(key.startsWith('workbooks-town-')&&key!==CACHE)await caches.delete(key);
    await self.clients.claim();
  })());
});
self.addEventListener('fetch',event=>{
  const request=event.request,url=new URL(request.url),scope=new URL(self.registration.scope);
  const town=url.origin===scope.origin&&url.pathname.startsWith(scope.pathname);
  const content=url.href===new URL('../assets/content-data.js',scope).href;
  if(request.method!=='GET'||(!town&&!content&&url.href!==THREE))return;
  event.respondWith((async()=>{
    const cache=await caches.open(CACHE);
    // Return-animation queries share the town index; guide pages have their own documents.
    const index=new URL('./index.html',scope);
    const isTownIndex=url.pathname===scope.pathname||url.pathname===index.pathname;
    const key=request.mode==='navigate'&&isTownIndex?index.href:request;
    // HTML and scripts must come from the same installed publication.
    // A waiting worker brings the next complete version after old tabs close.
    const installed=await cache.match(key);if(installed)return installed;
    try {
      const response=await fetch(request);
      // Media range responses cannot be stored by the Cache API.
      if(response.ok&&response.status!==206)await cache.put(key,response.clone());
      return response;
    } catch(error) {
      const cached=await cache.match(key);if(cached)return cached;
      throw error;
    }
  })());
});
