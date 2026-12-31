const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const http=require('node:http');
const puppeteer=require('puppeteer');
const {isServable}=require('./support/paths.cjs');
const root=path.resolve(__dirname,'../..');
const server=http.createServer((req,res)=>{
  const file=path.resolve(root,decodeURIComponent(new URL(req.url,'http://localhost').pathname).replace(/^\//,''));
  if(!isServable(file)){res.writeHead(403).end();return;}
  try{const target=fs.statSync(file).isDirectory()?path.join(file,'index.html'):file;
    res.setHeader('Content-Type',({'.html':'text/html; charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png'})[path.extname(target)]||'application/octet-stream');fs.createReadStream(target).pipe(res);
  }catch{res.writeHead(404).end();}
});
const KEY='workbooks-town:gacha-v1';
let browser;
async function run(){
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  browser=await puppeteer.launch({executablePath:process.env.TOWN_BROWSER||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,pipe:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const base=`http://127.0.0.1:${server.address().port}`,page=await browser.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  await page.setRequestInterception(true);let no3d=false;
  page.on('request',req=>{const url=req.url();return (!url.startsWith(base)&&(!url.includes('three@')||no3d))?req.abort():req.continue();});
  await page.evaluateOnNewDocument(()=>{for(const id of ['design-layer-drill','jyunban-drill','organize-drill'])localStorage.setItem(`workbooks-howto-${id}-v1`,'seen');});
  const state=()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)),KEY);
  async function closeDialogs(){await page.evaluate(()=>document.querySelectorAll('dialog[open]').forEach(d=>d.close()));await page.waitForFunction(()=>!window.workbooksTownDebug||window.workbooksTownDebug.state().gacha.camera===null,{timeout:15000});}
  async function openGacha(){await page.click('#town-coins');await page.waitForSelector('#gacha[open]');}
  async function town(source=true){
    await page.goto(base+(source?'/27_town/src/index.html?debug=1&debugCoins=0':'/docs/town/'),{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>!document.body.classList.contains('town-loading')&&(!document.querySelector('#town-arrival')||document.querySelector('#town-arrival.is-running,#arrival-entry:not([hidden])')));
    if(await page.$('#arrival-entry:not([hidden])'))await page.click('#arrival-enter');
    if(await page.$('#town-arrival'))await page.keyboard.press('Escape');
    await closeDialogs();
    await page.waitForFunction(()=>document.querySelector('#town-coins').textContent.includes('枚')&&!document.querySelector('#town-coins').textContent.includes('—'));
  }
  await page.setViewport({width:1440,height:900});await town();
  await page.waitForFunction(()=>!!window.workbooksTownDebug);
  const marked=await page.$$eval('.product .coin-reward-badge',nodes=>nodes.map(node=>node.parentElement.dataset.workbookId));
  for(const id of ['design-layer-drill','jyunban-drill','organize-drill','clearer-explanation-drill','shiten-drill','think-lab-from-buggy-code','it-business-mail-typing','design-block-drill','report-drill'])assert(marked.includes(id),`Missing coin badge: ${id}`);
  assert.equal(new Set(marked).size,9);
  assert.equal(await page.$eval('.product[data-workbook-id="it-business-mail-typing"] .coin-reward-amount',node=>node.textContent),'+3〜6');
  assert.equal(await page.$eval('.product[data-workbook-id="think-lab-from-buggy-code"] .coin-reward-amount',node=>node.textContent),'+1〜3');
  assert.equal(await page.$eval('.product[data-workbook-id="report-drill"] .coin-reward-amount',node=>node.textContent),'+10');
  assert.equal(await page.$$eval('.coin-reward-badge.is-received',nodes=>nodes.length),0);
  const previousSave=await page.evaluate(key=>localStorage.getItem(key),KEY),other=await browser.newPage();
  await other.setRequestInterception(true);other.on('request',request=>request.url().startsWith(base)?request.continue():request.abort());
  await other.goto(base+'/docs/shiten-drill/',{waitUntil:'domcontentloaded'});
  await other.evaluate(async()=>{const {rewardWorkbook,rewardChapter}=await import('/27_town/src/scripts/gacha-state.js');await rewardChapter('report-drill','watermark');await rewardWorkbook('shiten-drill',{correct:3,count:5});});
  await page.bringToFront();
  await page.waitForSelector('.product[data-workbook-id="shiten-drill"] .coin-reward-badge.is-received');
  assert.equal(await page.$$eval('.product[data-workbook-id="organize-drill"] .coin-reward-badge.is-received',nodes=>nodes.length),0);
  assert.match(await page.$eval('.coin-reward-badge.is-received',node=>node.getAttribute('aria-label')),/本日のコイン獲得済み/);
  assert.match(await page.$eval('.product[data-workbook-id="report-drill"] .coin-reward-badge',node=>node.title),/1\/3章受取済み/);
  await openGacha();
  assert.match(await page.$eval('.gacha-workbook[data-workbook-id="shiten-drill"] .gacha-reward-status',node=>node.textContent),/本日1枚獲得・満点で/);
  assert.match(await page.$eval('.gacha-workbook[data-workbook-id="report-drill"] .gacha-reward-status',node=>node.textContent),/1\/3章受取済み・各10枚/);
  assert.deepEqual(await page.$$eval('.gacha-reward-stamp',nodes=>nodes.map(node=>[node.closest('a').dataset.workbookId,node.textContent])),[['shiten-drill','取得済']]);
  assert.equal(await page.$$eval('.gacha-workbooks>.gacha-workbook-row',nodes=>nodes.length),9);
  assert.equal(await page.$$eval('.gacha-workbook small',nodes=>nodes.length),0,'conditions are shown only in the help bubble');
  assert.equal(await page.$$eval('.gacha-reward-help-button',nodes=>nodes.length),9);
  for(const size of [{width:1440,height:900},{width:1366,height:768},{width:1280,height:640}]){
    await page.setViewport(size);
    const geometry=await page.evaluate(()=>{
      const dialog=document.querySelector('#gacha').getBoundingClientRect(),stage=document.querySelector('.gacha-viewport').getBoundingClientRect(),list=document.querySelector('.gacha-workbooks');
      const before=stage.height;list.scrollTop=list.scrollHeight;
      return {dialogFits:dialog.top>=0&&dialog.bottom<=innerHeight,stageFits:stage.height<=580&&stage.bottom<=innerHeight,listScrolls:list.scrollHeight>list.clientHeight&&list.scrollTop>0,listHeight:list.clientHeight,stableStage:document.querySelector('.gacha-viewport').getBoundingClientRect().height===before};
    });
    assert(geometry.dialogFits&&geometry.stageFits&&geometry.listScrolls&&geometry.listHeight<=340&&geometry.stableStage,JSON.stringify({size,...geometry}));
    await page.$eval('.gacha-workbooks',list=>list.scrollTop=0);
  }
  await page.setViewport({width:1440,height:900});
  await page.screenshot({path:path.join(require('os').tmpdir(),'town-gacha-scroll-desktop.png')});
  assert.doesNotMatch(await page.$eval('.gacha-line',node=>node.textContent),/教材を最後まで|もらえるようだ/);
  await page.click('[popovertarget="gacha-reward-help-design-layer-drill"]');
  await page.waitForFunction(()=>document.querySelector('#gacha-reward-help-design-layer-drill').matches(':popover-open'));
  assert.match(await page.$eval('#gacha-reward-help-design-layer-drill',node=>node.textContent),/100%なら2枚/);
  await page.keyboard.press('Escape');
  await page.$eval('[popovertarget="gacha-reward-help-think-lab-from-buggy-code"]',node=>node.scrollIntoView({block:'center',behavior:'instant'}));
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  await page.click('[popovertarget="gacha-reward-help-think-lab-from-buggy-code"]');
  await page.waitForFunction(()=>document.querySelector('#gacha-reward-help-think-lab-from-buggy-code').matches(':popover-open'));
  assert.equal(await page.$$eval('.gacha-reward-help:popover-open',nodes=>nodes.length),1);
  assert.match(await page.$eval('#gacha-reward-help-think-lab-from-buggy-code',node=>node.textContent),/初級1枚・中級2枚・上級3枚/);
  await page.keyboard.press('Escape');assert(await page.$eval('#gacha',node=>node.open));
  assert.equal(await page.$$eval('.gacha-reward-help:popover-open',nodes=>nodes.length),0);
  await page.setViewport({width:390,height:844});
  await page.$eval('[popovertarget="gacha-reward-help-it-business-mail-typing"]',node=>node.scrollIntoView({block:'center',behavior:'instant'}));
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  await page.click('[popovertarget="gacha-reward-help-it-business-mail-typing"]');
  await page.waitForFunction(()=>document.querySelector('#gacha-reward-help-it-business-mail-typing').matches(':popover-open'));
  const bubbleBounds=await page.$eval('#gacha-reward-help-it-business-mail-typing',node=>{const r=node.getBoundingClientRect();return {inside:r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight,text:node.textContent};});
  assert(bubbleBounds.inside);assert.match(bubbleBounds.text,/100%なら6枚/);
  await page.screenshot({path:path.join(require('os').tmpdir(),'town-reward-help-mobile.png')});
  await page.keyboard.press('Escape');await page.setViewport({width:1440,height:900});
  await closeDialogs();
  await other.evaluate((key,value)=>localStorage.setItem(key,value),KEY,previousSave);
  await page.waitForFunction(()=>document.querySelectorAll('.coin-reward-badge.is-received').length===0);
  await other.close();
  if(process.argv.includes('--coins-only')){
    await openGacha();
    await Promise.all([page.waitForNavigation({waitUntil:'domcontentloaded'}),page.click('.gacha-workbook[data-workbook-id="think-lab-from-buggy-code"]')]);
    assert.match(new URL(page.url()).pathname,/think-lab-from-buggy-code\/$/);
    await page.waitForSelector('#code-input');
    await page.goto('about:blank');await page.setRequestInterception(false);
    console.log('PASS: list links navigate directly, help bubbles work on desktop/mobile, reward status synchronizes across tabs.');return;
  }
  const trafficResult=await page.evaluate(async()=>{
    const T=await import('https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js');
    const {createResources}=await import('/27_town/src/scripts/resources.js');
    const {createTraffic}=await import('/27_town/src/scripts/traffic.js');
    const scene=new T.Scene(),resources=createResources(T,scene);
    let unlocked=false;
    const traffic=createTraffic(T,scene,resources,{R:49,roadStart:-48,roadEnd:120,roadLength:168,crossings:[],bend:x=>new T.Vector3(x,0,0)},()=>unlocked);
    traffic.moveActors(0);const before=traffic.snapshot().vehicles;
    unlocked=true;traffic.moveActors(100);const immediate=traffic.snapshot().vehicles;
    for(let frame=2;frame<2500;frame++)traffic.moveActors(frame*100);
    return {before,immediate,after:traffic.snapshot().vehicles};
  });
  assert.equal(trafficResult.before.length,6);assert.equal(trafficResult.after.length,6);
  assert(trafficResult.immediate.some(v=>v.variant==='yellow-bus'));
  assert(trafficResult.after.some(v=>v.variant==='yellow-bus'));
  assert(trafficResult.after.some(v=>v.variant==='bus'));
  const appearance=await page.evaluate(async()=>{
    const T=await import('https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js');
    const {createResources}=await import('/27_town/src/scripts/resources.js');const {createTraffic}=await import('/27_town/src/scripts/traffic.js');
    const results=[];
    for(const focus of [0,48,84]){
      const scene=new T.Scene(),resources=createResources(T,scene),owned={};
      const traffic=createTraffic(T,scene,resources,{R:49,roadStart:-48,roadEnd:133,roadLength:181,crossings:[6,30,54,78,90],bend:x=>new T.Vector3(x,0,0)},()=>owned);
      const visible=point=>Math.abs(point.x-focus)<15,seen={},previous=new Map();let popped=false,max=0;
      for(let frame=0;frame<500;frame++){
        const now=frame*333;if(frame===10)owned['yellow-bus']=1;if(frame===80){owned['blue-truck']=1;owned['red-sports']=1;}
        traffic.moveActors(now,{cars:.2,people:.2,night:1},visible,{focus});
        for(const actor of traffic.actors.filter(actor=>actor.kind!=='person')){
          const old=previous.get(actor.i),variant=actor.g.userData.vehicleType;
          if(old?.visible&&old.variant!==variant)popped=true;
          const inView=actor.g.visible&&visible(actor.g.position);previous.set(actor.i,{variant,visible:inView});
          if(inView&&owned[variant]&&!seen[variant])seen[variant]=(now-(variant==='yellow-bus'?3330:26640))/1000;
        }
        max=Math.max(max,traffic.snapshot().vehicles.length);
      }
      results.push({focus,seen,popped,max,normalBus:traffic.snapshot().vehicles.some(v=>v.variant==='bus')});
    }
    return results;
  });
  for(const scenario of appearance){assert.equal(scenario.max,6);assert(scenario.normalBus);assert(!scenario.popped);for(const id of ['yellow-bus','blue-truck','red-sports'])assert(scenario.seen[id]>=0&&scenario.seen[id]<25,JSON.stringify(scenario));}
  const blocks=await page.$$eval('#nav [data-destination]:not([data-destination="GALLERY"])',nodes=>nodes.map(node=>{const r=node.getBoundingClientRect();return {x:r.x,y:r.y};}));
  assert(blocks.slice(4).every(block=>block.y===blocks[4].y));
  assert(blocks.slice(0,4).every(block=>block.x===blocks[4].x));
  assert(blocks[0].y>blocks[1].y&&blocks[1].y>blocks[2].y&&blocks[2].y>blocks[3].y&&blocks[3].y>blocks[4].y);
  const galleryBlock=await page.$eval('#nav [data-destination="GALLERY"]',node=>{const r=node.getBoundingClientRect();return {x:r.x,y:r.y};});
  assert(galleryBlock.x===blocks[0].x&&galleryBlock.y>blocks[0].y);
  await page.screenshot({path:path.join(require('os').tmpdir(),'town-gacha-desktop.png')});
  const machine=await page.evaluate(()=>window.workbooksTownDebug.projectGacha());
  await page.mouse.click(machine.x,machine.y);await page.waitForSelector('#gacha[open]');assert(await page.$eval('#gacha',d=>d.open));
  await page.waitForFunction(()=>document.querySelector('.gacha-line').textContent.includes('２枚'));
  assert(await page.$eval('.gacha-line',node=>{const r=node.getBoundingClientRect(),v=node.closest('.gacha-viewport').getBoundingClientRect();return r.left>=v.left&&r.right<=v.right&&r.top>=v.top&&r.bottom<=v.bottom;}));await closeDialogs();
  assert.equal((await state()).coins,2);
  await openGacha();await page.waitForSelector('.gacha-draw');
  assert(await page.$eval('.gacha-draw',b=>b.disabled));
  assert.equal(await page.$$eval('.gacha-workbook',nodes=>nodes.length),9);
  await page.click('.gacha-rates summary');
  assert.match(await page.$eval('.gacha-rates',node=>node.textContent),/60%/);
  assert.match(await page.$eval('.gacha-rates',node=>node.textContent),/3%/);
  await closeDialogs();
  // Complete a session: 40% gives nothing; reaching 60% on replay gives one coin.
  await page.goto(base+'/docs/design-layer-drill/',{waitUntil:'domcontentloaded'});
  await page.waitForSelector('.zone');
  async function playLayer(correctCount,start){
    await page.$eval(start,button=>button.click());
    for(let i=0;i<5;i++){
      await page.evaluate(correct=>{const zones=[...document.querySelectorAll('.zone')];zones.find(zone=>(zone.dataset.level===current.answer)===correct).click();},i<correctCount);
      if(i===0)assert.equal((await state()).coins,2);
      await page.$eval('#next',button=>button.click());
    }
    await page.waitForFunction(()=>!document.querySelector('#resultView').hidden);
  }
  await playLayer(2,'#start5');assert.equal((await state()).coins,2);
  await playLayer(3,'#again');
  await page.waitForFunction(key=>JSON.parse(localStorage.getItem(key)).coins===3,{},KEY);
  await town();assert.equal((await state()).coins,3);
  await openGacha();await page.waitForSelector('.gacha-draw');await page.click('.gacha-draw');
  await page.waitForFunction(key=>JSON.parse(localStorage.getItem(key)).history.length===1,{},KEY);
  assert.equal((await state()).coins,0);
  await page.waitForSelector('.gacha-stage[data-phase=capsule]',{visible:true});
  assert(await page.$eval('.gacha-stage',node=>{const canvas=node.querySelector('canvas').getBoundingClientRect(),host=node.getBoundingClientRect();return Math.abs(canvas.width-host.width)<2&&Math.abs(canvas.height-host.height)<2;}));
  assert.equal(await page.$('.gacha-open-capsule'),null);
  await page.screenshot({path:path.join(require('os').tmpdir(),'town-gacha-capsule.png')});
  await page.waitForSelector('.gacha-stage[data-phase=discovery]');
  assert(await page.$eval('.gacha-new-badge',node=>!node.hidden));
  await page.waitForFunction(()=>document.querySelector('.gacha-stage').dataset.phase==='result');
  assert.equal(await page.$eval('.gacha-content>.prize-rarity',node=>node.textContent),'N');
  assert(await page.evaluate(()=>window.workbooksTownDebug.state().gacha.scene.hasModel));
  const rotation=await page.evaluate(()=>window.workbooksTownDebug.state().gacha.scene.rotation);
  await page.waitForFunction(previous=>window.workbooksTownDebug.state().gacha.scene.rotation>previous+.15,{},rotation);
  assert.equal(await page.$eval('#gacha-coin-count',node=>node.textContent),'0');
  assert(await page.$eval('.gacha-balance',node=>!!node.querySelector('svg')&&!!node.closest('.gacha-viewport')));
  await page.screenshot({path:path.join(require('os').tmpdir(),'town-gacha-model.png')});
  await page.waitForFunction(()=>window.workbooksTownDebug.state().gacha.construction);
  assert.equal(await page.$$eval('.gacha-content button',buttons=>buttons.some(button=>['見に行く','走る姿を見る'].includes(button.textContent))),false);
  await page.click('[data-tab="collection"]');
  await page.evaluate(()=>[...document.querySelectorAll('.collection-selected button')].find(button=>button.textContent==='見に行く').click());
  await page.waitForFunction(()=>Math.abs(window.workbooksTownDebug.state().position-6)<.01);
  await openGacha();
  await page.click('[data-tab="collection"]');assert.equal(await page.$$eval('.gacha-card',cards=>cards.length),30);
  assert.equal(await page.$('#collection-search'),null);assert.equal(await page.$('[data-owned-only]'),null);
  assert.deepEqual(await page.$$eval('.collection-card:not(.is-locked)',nodes=>nodes.map(node=>node.dataset.prizeId)),['construction']);
  assert.equal(await page.$$eval('.collection-card.is-locked button:disabled',nodes=>nodes.length),29);
  await page.waitForFunction(()=>window.workbooksTownDebug.state().gacha.scene.location==='gacha-construction');
  assert(await page.$eval('.collection-selected',node=>!!node.closest('.gacha-viewport')&&!node.hidden&&!!node.querySelector('button')));
  await page.click('[data-tab="history"]');assert.equal(await page.$$eval('.gacha-content li',nodes=>nodes.length),1);
  await town();assert(await page.evaluate(()=>window.workbooksTownDebug.state().gacha.construction));
  // Finish the other two workbooks through their grading paths.
  await page.goto(base+'/docs/jyunban-drill/',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>!!document.querySelector('[class*=calendar-day],[class*=attendance-day]'));
  await page.$eval('#start5-button',button=>button.click());
  for(let i=0;i<5;i++)await page.evaluate(index=>{
    const list=document.querySelector('#sentence-list');
    for(let target=0;target<list.children.length;target++){
      let card=list.querySelector(`[data-sentence="${target}"]`);
      while([...list.children].indexOf(card)>target){card.querySelector('[data-move="-1"]').click();card=list.querySelector(`[data-sentence="${target}"]`);}
    }
    if(index>=3)list.firstElementChild.querySelector('[data-move="1"]').click();
    document.querySelector('#submit-answer').click();document.querySelector('#next-question').click();
  },i);
  await page.waitForFunction(key=>JSON.parse(localStorage.getItem(key)).coins===1,{},KEY);
  await page.goto(base+'/docs/organize-drill/',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>!!document.querySelector('[class*=calendar-day]'));
  await page.$eval('#start3',button=>button.click());
  for(let i=0;i<3;i++)await page.evaluate(index=>{
    document.querySelector('#clearLinks').click();
    for(const item of current.items){if(item.kind==='extra'&&placed.has(item.id))removeNode(item.id);if(item.kind==='required'&&!placed.has(item.id))addNode(item.id);}
    for(const [from,to] of current.connections){if(linkStart)selectConnectionNode(linkStart);selectConnectionNode(from);selectConnectionNode(to);}
    if(index===2){const required=current.items.find(item=>item.kind==='required');if(required)removeNode(required.id);}
    document.querySelector('#submitButton').click();document.querySelector('#nextButton').click();
  },i);
  await page.waitForFunction(key=>JSON.parse(localStorage.getItem(key)).coins===2,{},KEY);
  assert.equal((await state()).coins,2);
  // Two real pages contend for the same three coins using Web Locks.
  const second=await browser.newPage();await second.goto(base+'/docs/town/',{waitUntil:'domcontentloaded'});
  await page.evaluate(async()=>{const m=await import('/docs/town/scripts/gacha-state.js');const d=new Date();d.setDate(d.getDate()+1);await m.transactGacha({type:'visit'},{date:d});});
  const draw=tab=>tab.evaluate(async()=>{const m=await import('/docs/town/scripts/gacha-state.js');try{return (await m.transactGacha({type:'draw'})).state.coins;}catch{return 'insufficient';}});
  const concurrent=await Promise.all([draw(page),draw(second)]);
  assert.equal(concurrent.filter(value=>value==='insufficient').length,1);assert.equal((await state()).coins,0);
  await second.close();
  await page.evaluate(async()=>{const m=await import('/docs/town/scripts/gacha-state.js');for(let offset=2;offset<=4;offset++){const date=new Date();date.setDate(date.getDate()+offset);await m.transactGacha({type:'visit'},{date});}});
  // Mobile map is a disclosure and closes after selecting a facility.
  await page.setViewport({width:390,height:844,isMobile:true,hasTouch:true});await town();
  await page.click('#map-open');assert.equal(await page.$eval('#map-open',b=>b.getAttribute('aria-expanded')),'true');
  await page.screenshot({path:path.join(require('os').tmpdir(),'town-gacha-mobile-map.png')});
  await page.click('#nav button:nth-child(3)');assert.equal(await page.$eval('#map-open',b=>b.getAttribute('aria-expanded')),'false');
  await page.waitForFunction(()=>Math.abs(window.workbooksTownDebug.state().position-24)<.01);
  await openGacha();assert.equal(await page.$eval('#gacha',d=>d.open),true);
  await page.click('.gacha-draw');await page.waitForSelector('.gacha-skip:not([hidden])',{visible:true});await page.click('.gacha-skip');
  await page.waitForFunction(()=>document.querySelector('.gacha-stage').dataset.phase==='result');
  await page.screenshot({path:path.join(require('os').tmpdir(),'town-gacha-mobile-model.png')});
  assert.equal((await state()).history.length,3);await closeDialogs();
  // Closing after the atomic save completes the presentation without spending again.
  await page.evaluate(async()=>{const m=await import('/docs/town/scripts/gacha-state.js');for(let offset=5;offset<=7;offset++){const date=new Date();date.setDate(date.getDate()+offset);await m.transactGacha({type:'visit'},{date});}});
  await openGacha();await page.click('.gacha-draw');
  await page.waitForFunction(key=>JSON.parse(localStorage.getItem(key)).history.length===4,{},KEY);await closeDialogs();
  assert.equal((await state()).coins,0);assert.equal((await state()).history.length,4);
  // Idle guide moves independently, talks, and cancels on input without moving the camera.
  await page.setViewport({width:1440,height:900});await town();
  await page.evaluate(()=>{window.workbooksTownDebug.goTo(0);});
  await page.waitForFunction(()=>Math.abs(window.workbooksTownDebug.state().position)<.01);
  await page.evaluate(()=>window.workbooksTownDebug.setIdleDelay(2000));
  await page.waitForFunction(()=>window.workbooksTownDebug.state().idle.spokenAt!==null,{timeout:15000});
  assert.equal(await page.evaluate(()=>window.workbooksTownDebug.state().position),0);
  assert(await page.$eval('#guide-speech',node=>!node.hidden));
  await page.keyboard.press('Shift');
  assert.equal(await page.evaluate(()=>window.workbooksTownDebug.state().idle.target),null);
  assert(await page.$eval('#guide-speech',node=>node.hidden));
  await openGacha();
  await new Promise(resolve=>setTimeout(resolve,2250));assert.equal(await page.evaluate(()=>window.workbooksTownDebug.state().idle.target),null);
  await closeDialogs();
  // Private visual fixtures exercise every catalog model and a duplicate reveal.
  await page.evaluate(async key=>{await navigator.locks.request(key,()=>{const state=JSON.parse(localStorage.getItem(key));for(const id of ['construction','mob-a','guide','kei-truck','yellow-bus','dog'])state.owned[id]=Math.max(1,state.owned[id]||0);state.coins=90;localStorage.setItem(key,JSON.stringify(state));});dispatchEvent(new StorageEvent('storage',{key}));},KEY);
  await openGacha();await page.waitForFunction(()=>document.querySelector('#gacha-coin-count').textContent==='90');
  assert(await page.$eval('.gacha-balance',node=>!node.textContent.includes('コイン')&&!!node.querySelector('svg')));
  await page.click('[data-tab="collection"]');
  assert.equal(await page.$('.collection-filters'),null);
  assert(await page.$$eval('.collection-card',cards=>{
    const firstLocked=cards.findIndex(card=>card.classList.contains('is-locked'));
    const ownedDog=cards.findIndex(card=>card.dataset.prizeId==='dog'&&!card.classList.contains('is-locked'));
    return ownedDog>=0&&ownedDog<firstLocked&&cards.slice(firstLocked).every(card=>card.classList.contains('is-locked'));
  }));
  const catalogIds=await page.evaluate(async()=>{const {PRIZES}=await import('/27_town/src/scripts/prize-catalog.js');const key='workbooks-town:gacha-v1';await navigator.locks.request(key,()=>{const state=JSON.parse(localStorage.getItem(key));for(const prize of PRIZES)state.owned[prize.id]=Math.max(1,state.owned[prize.id]||0);localStorage.setItem(key,JSON.stringify(state));});dispatchEvent(new StorageEvent('storage',{key}));return PRIZES.map(prize=>prize.id);});
  await page.waitForFunction(()=>document.querySelectorAll('.collection-card:not(.is-locked)').length===30);
  for(const id of catalogIds){
    await page.click(`[data-prize-id="${id}"] button[aria-pressed]`);
    await page.waitForFunction(id=>{const scene=window.workbooksTownDebug.state().gacha.scene;return scene.phase==='collection'&&scene.previewId===id&&scene.hasModel;},{},id);
  }
  assert.equal(await page.evaluate(()=>window.workbooksTownDebug.state().gacha.placed.length),18);
  const catalogRotation=await page.evaluate(()=>window.workbooksTownDebug.state().gacha.scene.rotation);
  await page.waitForFunction(rotation=>window.workbooksTownDebug.state().gacha.scene.rotation>rotation+.15,{},catalogRotation);
  await page.screenshot({path:path.join(require('os').tmpdir(),'town-gacha-collection-desktop.png')});
  await page.click('[data-tab="history"]');await page.screenshot({path:path.join(require('os').tmpdir(),'town-gacha-history-desktop.png')});
  const historyCounts=await page.evaluate(key=>{const entries=JSON.parse(localStorage.getItem(key)).history;return {first:entries.filter(entry=>entry.first).length,duplicate:entries.filter(entry=>!entry.first).length};},KEY);
  for(const filter of ['first','duplicate']){await page.click(`[data-history-filter=${filter}]`);assert.equal(await page.$$eval('.history-entry',rows=>rows.length),historyCounts[filter]);}
  await page.click('[data-history-filter=all]');await page.click('.history-model-link');await page.waitForSelector('.collection-grid');
  await page.setViewport({width:390,height:844,isMobile:true,hasTouch:true});
  await town();await openGacha();await page.click('[data-tab="collection"]');
  await page.click('[data-prize-id="guide"] button[aria-pressed]');
  await page.waitForFunction(()=>window.workbooksTownDebug.state().gacha.scene.previewId==='guide');
  assert(await page.$eval('.collection-selected',node=>getComputedStyle(node).display==='block'&&node.getBoundingClientRect().height<230));
  await page.screenshot({path:path.join(require('os').tmpdir(),'town-gacha-collection-mobile.png')});
  await page.setViewport({width:1440,height:900});await town();await openGacha();
  await page.evaluate(()=>{window.savedGachaRandom=Math.random;Math.random=()=>0;});
  await page.click('.gacha-draw');
  await page.waitForFunction(()=>window.workbooksTownDebug.state().gacha.scene.phase==='result');
  assert.equal(await page.evaluate(()=>window.workbooksTownDebug.state().gacha.scene.first),false);
  assert(await page.$eval('.gacha-new-badge',node=>node.hidden));
  assert.equal(await page.$eval('.gacha-scene-caption',node=>node.textContent),'これ、持っているやつだ…。');
  await page.waitForSelector('.gacha-owned-stamp');
  assert(await page.$eval('.gacha-owned-stamp',node=>node.textContent==='取得済み'&&node.offsetLeft>node.previousElementSibling.offsetLeft&&getComputedStyle(node).transform!=='none'));
  await page.evaluate(()=>{Math.random=window.savedGachaRandom;delete window.savedGachaRandom;});
  await closeDialogs();
  // No 3D: all the gacha screens and catalog remain usable.
  no3d=true;
  const client=await page.target().createCDPSession();await client.send('Network.setBypassServiceWorker',{bypass:true});await page.setCacheEnabled(false);
  await page.evaluateOnNewDocument(()=>{const original=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(type,...args){return type.startsWith('webgl')||type==='experimental-webgl'?null:original.call(this,type,...args);};});
  await town(false);assert(await page.$eval('body',b=>b.classList.contains('town-unavailable')));
  await openGacha();await page.click('[data-tab="collection"]');assert.equal(await page.$$eval('.gacha-card',nodes=>nodes.length),30);
  await page.click('[data-tab="history"]');assert.equal(await page.$$eval('.gacha-content li',nodes=>nodes.length),5);
  await closeDialogs();await page.click('#all');assert(await page.$eval('#catalog',d=>d.open));
  assert.deepEqual(errors,[]);
  console.log('PASS: 40%/60% rewards in completed drills, overlaid coin/speech, first/duplicate reveal, spinning models, owned models before locked cards, all 30 models, six vehicle slots, desktop/mobile/fallback, atomic persistence.');
}
run().catch(error=>{console.error(error);process.exitCode=1;}).finally(async()=>{await browser?.close();server.close();});
