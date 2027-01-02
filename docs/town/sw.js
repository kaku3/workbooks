// The publication build replaces the version and asset list with a content hash.
const VERSION='db2a1d46fb7c071a';
const ASSETS=["./","./data/dialogue.json","./data/events.json","./data/workbooks-town-jobs-2026-v3.json","./help/clearer-explanation-drill.html","./help/commu-checker.html","./help/design-block-drill.html","./help/help.css","./help/learn-with-ai.html","./help/promo.js","./help/report-drill.html","./icons/town-180.png","./icons/town-192.png","./icons/town-512.png","./icons/town.svg","./index.html","./job-collection.css","./manifest.webmanifest","./scripts/arrival.js","./scripts/atelier-tickets.js","./scripts/audio/audio-config.js","./scripts/audio/audio-manager.js","./scripts/audio/drill-audio.js","./scripts/audio/drill-playlist.js","./scripts/audio/drill-profiles.js","./scripts/audio/entrance-audio.js","./scripts/audio/reading-audio.js","./scripts/audio/sound-events.js","./scripts/audio/train-audio.js","./scripts/audio/typing-audio.js","./scripts/books.js","./scripts/calendar-service.js","./scripts/calendar-ui.js","./scripts/calendar.js","./scripts/clocks.js","./scripts/cloud-config.js","./scripts/cloud-save.js","./scripts/cloud-ui.js","./scripts/content-base.js","./scripts/data.js","./scripts/dialogue.js","./scripts/engine.js","./scripts/event-decorations.js","./scripts/event-models/autumn.js","./scripts/event-models/blossoms.js","./scripts/event-models/market.js","./scripts/event-models/model-builder.js","./scripts/event-models/new-year.js","./scripts/event-models/winter-tree.js","./scripts/gacha-backdrop.js","./scripts/gacha-models.js","./scripts/gacha-stage.js","./scripts/gacha-state.js","./scripts/gacha-ui.js","./scripts/gacha-world.js","./scripts/guide-speech.js","./scripts/guide.js","./scripts/job-card-props.js","./scripts/job-card.js","./scripts/job-collection-ui.js","./scripts/job-collection.js","./scripts/life.js","./scripts/lighting.js","./scripts/main.js","./scripts/movement.js","./scripts/notification-settings.js","./scripts/parks.js","./scripts/prize-catalog.js","./scripts/prize-icons.js","./scripts/prize-models.js","./scripts/progress-adapters.js","./scripts/progress-history.js","./scripts/progress-ui.js","./scripts/pwa.js","./scripts/ranking-boards.js","./scripts/resources.js","./scripts/return-source.js","./scripts/rewards/coin-notice-config.js","./scripts/rewards/coin-notice.css","./scripts/rewards/coin-notice.js","./scripts/room-scene.js","./scripts/settings.js","./scripts/street-life.js","./scripts/thinklab-rewards.js","./scripts/time.js","./scripts/town.js","./scripts/traffic.js","./scripts/ui.js","./scripts/vehicle-motion.js","./scripts/visit-state.js","./scripts/workbook-help.js","./shops/gallery/application-format.js","./shops/gallery/drill-controls.css","./shops/gallery/exhibition.js","./shops/gallery/exhibits.js","./shops/gallery/gallery.css","./shops/gallery/gallery.js","./shops/gallery/index.html","./shops/gallery/indexed-palette.js","./shops/gallery/published/33a0c1b2-037c-47ce-a9e7-cdc0b3099012.png","./shops/gallery/published/fa77d6af-1b63-49dc-8c8e-ef8d13affab1.png","./shops/gallery/published.json","./shops/gallery/showroom.js","./shops/gallery/storage.js","./town.css","../assets/content-data.js"];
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
self.addEventListener('push',event=>{
  let notice;
  try{notice=event.data?.json();}catch{return;}
  if(!notice?.title||!notice.body)return;
  const url=new URL('./',self.registration.scope);
  if(notice.park===true)url.searchParams.set('park','cards');
  else if(typeof notice.boardId==='string')url.searchParams.set('ranking',notice.boardId);
  event.waitUntil(self.registration.showNotification(notice.title,{
    body:notice.body,tag:notice.tag,icon:new URL('icons/town-192.png',self.registration.scope).href,data:{url:url.href}
  }));
});
self.addEventListener('notificationclick',event=>{
  event.notification.close();
  const url=new URL(event.notification.data?.url??'./',self.registration.scope);
  if(url.origin!==self.location.origin||!url.href.startsWith(self.registration.scope))return;
  event.waitUntil((async()=>{
    const clients=await self.clients.matchAll({type:'window'});
    const matching=clients.find(client=>client.url===url.href);
    if(matching)await matching.focus();
    else await self.clients.openWindow(url.href);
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
