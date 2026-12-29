const assert = require('node:assert/strict');
const {readFileSync,statSync,createReadStream} = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const puppeteer = require('puppeteer');

const root = path.resolve(__dirname,'../..');
const three = readFileSync(path.join(root,'docs/game-center/common/three.module.min.js'));
const {JOBS,AXES} = require('../src/data/workbooks-town-jobs-2026-v3.json');
const types = {'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json',
  '.webmanifest':'application/manifest+json','.png':'image/png','.svg':'image/svg+xml','.webp':'image/webp'};
const server = http.createServer((req,res) => {
  try {
    const pathname = decodeURIComponent(new URL(req.url,'http://localhost').pathname);
    if (pathname === '/storage-tab') { res.setHeader('Content-Type','text/html'); res.end('<title>Storage tab</title>'); return; }
    let file = path.resolve(root,pathname.replace(/^\/workbooks\//,'docs/').replace(/^\//,''));
    if (!file.startsWith(root+path.sep)) throw Error('Invalid path');
    if (statSync(file).isDirectory()) file = path.join(file,'index.html');
    res.setHeader('Content-Type',(types[path.extname(file)]||'application/octet-stream')+'; charset=utf-8');
    createReadStream(file).pipe(res);
  } catch { res.writeHead(404).end(); }
});

const sunday = Date.parse('2026-12-20T00:00:00+09:00');
const key = 'workbooks-town:job-collection-v1';
const read = (page,selector) => page.$eval(selector,node=>node.textContent);
const dialog = (page,id,open=true) => page.waitForFunction((id,open)=>document.getElementById(id).open===open,{},id,open);
const waitForCardSlide = page => page.waitForFunction(()=>!document.getElementById('job-detail').hasAttribute('data-sliding'));
const save = page => page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);

async function prepare(page,{width,source,failData=false,cloudSave}) {
  await page.setViewport({width,height:width===320?640:900,isMobile:width===320,hasTouch:width===320});
  await page.evaluateOnNewDocument(now => {
    window.cardNow = now;
    Date.now = () => window.cardNow;
    localStorage.setItem('workbooks-town:sound-v1',JSON.stringify({enabled:false,bgm:0,se:0,ambient:0}));
  },sunday);
  await page.setRequestInterception(true);
  let fail = failData;
  page.on('request',req=>{
    const url=req.url();
    if (url.endsWith('/scripts/cloud-config.js')) return req.respond({contentType:'application/javascript',body:`export const CLOUD_API_ORIGIN = ${cloudSave ? 'location.origin' : "''"};`});
    if (cloudSave && url.endsWith('/api/v1/me/save')) return cloudSave(req);
    if (!source && url.includes('/scripts/engine.js')) return req.abort();
    if (url.includes('workbooks-town-jobs-2026-v3.json') && fail) { fail=false; return req.respond({status:503}); }
    if (url.includes('cdn.jsdelivr.net/npm/three@0.160.0')) return req.respond({status:200,contentType:'application/javascript',headers:{'access-control-allow-origin':'*'},body:three});
    if (url.includes('gc.zgo.at')) return req.abort();
    return req.continue();
  });
  const base = `http://127.0.0.1:${server.address().port}`;
  const route = source ? '/27_town/src/index.html?from=design-layer-drill&debug=1&debugCoins=0&quality=low' : '/workbooks/town/?from=design-layer-drill';
  const errors = [];
  page.on('pageerror',error=>errors.push(error.message));
  page.on('console',message=>{if(message.type()==='error')errors.push(message.text());});
  await page.goto(base+route,{waitUntil:'domcontentloaded'});
  try { await page.waitForFunction(()=>!document.body.classList.contains('town-loading')); }
  catch(error) { throw new Error(errors.join('\n'),{cause:error}); }
  if (source) {
    await page.waitForFunction(()=>window.workbooksTownDebug?.metrics.readyMs>0);
    await page.waitForFunction(()=>!document.body.classList.contains('is-entering'));
  }
}

async function run() {
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  let browser;
  try {
    browser = await puppeteer.launch({executablePath:process.env.TOWN_BROWSER||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
      headless:true,pipe:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
    const desktop = await browser.newPage();
    await prepare(desktop,{width:1440,source:true});
    await desktop.evaluate(()=>window.workbooksTownDebug.goTo(4));
    await desktop.waitForFunction(()=>Math.abs(window.workbooksTownDebug.state().position-48)<.01);
    await desktop.waitForSelector('#guide-job-notice[data-anchored]',{visible:true});
    assert.equal(await desktop.$eval('#guide-job-notice p',node=>node.innerText),'公園にカードが\n置かれたみたいです');
    await desktop.click('#nav [data-destination="BOOKS"]');
    await desktop.waitForFunction(()=>{
      const notice = document.querySelector('#guide-job-notice');
      return !notice.hidden && notice.hasAttribute('data-travelling') && getComputedStyle(notice).visibility === 'hidden';
    });
    await desktop.waitForFunction(()=>Math.abs(window.workbooksTownDebug.state().position-84)<.01);
    await desktop.waitForSelector('#guide-job-notice:not([data-travelling])',{visible:true});
    assert.equal(await desktop.$eval('#guide-job-notice p',node=>node.innerText),'公園にカードが\n置かれたみたいです');
    await desktop.click('#job-park-map-marker');
    await desktop.waitForFunction(()=>Math.abs(window.workbooksTownDebug.state().position-48)<.01);
    await desktop.waitForSelector('#guide-job-notice[data-anchored]:not([data-travelling])',{visible:true});
    await desktop.keyboard.press('Escape');
    await new Promise(resolve=>setTimeout(resolve,6700));
    assert.equal(await desktop.$eval('#guide-job-notice',node=>node.hidden),false);
    await desktop.click('#guide-job-notice button');
    await desktop.waitForSelector('#guide-job-notice',{hidden:true});
    assert(await desktop.evaluate(()=>window.workbooksTownDebug.state().lowPower));
    const project = kind => desktop.evaluate(kind=>window.workbooksTownDebug.projectJobCard(kind),kind);
    const card = await project('pickup');
    assert.equal(await desktop.evaluate(({x,y})=>document.elementFromPoint(x,y).tagName,card),'CANVAS');
    await desktop.mouse.move(card.x,card.y);
    await desktop.mouse.down();
    await desktop.mouse.move(card.x,card.y-18,{steps:4});
    await desktop.mouse.up();
    assert.equal(await save(desktop),null);
    await desktop.mouse.click(card.x,card.y);
    await dialog(desktop,'job-detail');
    assert.equal(await read(desktop,'#job-card-announcement'),'あたらしいカードだ');
    assert(await desktop.$eval('#job-detail',node=>node.hasAttribute('data-first')&&getComputedStyle(node,'::backdrop').backgroundColor==='rgba(0, 0, 0, 0.733)'));
    assert.equal(await desktop.$eval('.job-card-motion',node=>getComputedStyle(node).animationName),'job-card-reveal');
    assert(await desktop.$eval('#job-card-announcement',node=>node.getBoundingClientRect().top>=document.querySelector('.job-card-stage').getBoundingClientRect().bottom));
    const crate = await project('bonus');
    await desktop.keyboard.press('Escape');
    await dialog(desktop,'job-detail',false);
    assert.equal(await desktop.$eval('#job-card-announcement',node=>node.hidden),true);
    await desktop.mouse.click(crate.x,crate.y);
    await dialog(desktop,'job-detail');
    const desktopSave = await save(desktop);
    assert.equal(desktopSave.lastPickupAtMs,sunday);
    assert.equal(desktopSave.lastBonusDateJst,'2026-12-20');
    assert.match(await read(desktop,'#job-front .job-stars'),/^★{1,2}$/);
    assert.equal(await project('bonus'),null);
    await desktop.keyboard.press('Escape'); await dialog(desktop,'job-detail',false);
    await desktop.click('#park-menu-open'); await dialog(desktop,'park-board');
    await desktop.click('#job-park-bookshop'); await dialog(desktop,'park-board',false);
    await desktop.waitForFunction(()=>Math.abs(window.workbooksTownDebug.state().position-84)<.01);
    assert.equal(await desktop.$eval('#job-atlas',node=>node.open),false);
    console.log('PASS 3D: park hint, drag protection, both card pickups and walk from park to bookshop');
    await desktop.close();

    const context = await browser.createIncognitoBrowserContext();
    const mobile = await context.newPage();
    await prepare(mobile,{width:320,source:false,failData:true});
    await mobile.click('#all'); await mobile.click('#catalog-park-open');
    await dialog(mobile,'park-board');
    assert.equal((await read(mobile,'#job-pickup')).trim(),'カードを拾う');
    assert.equal((await read(mobile,'#job-park-bookshop')).trim(),'うんちく書房で図鑑を見る');
    assert.equal(await mobile.$$eval('.job-park-action .job-park-icon svg',icons=>icons.length),2);
    await mobile.waitForSelector('#job-park-retry',{visible:true});
    await mobile.click('#job-park-retry');
    await mobile.waitForSelector('#job-bonus:not([hidden])',{visible:true});
    assert.match(await read(mobile,'#job-bonus-rules'),/いまは★2まで/);
    await mobile.evaluate(()=>{Math.random=()=>0;});
    await mobile.click('#job-bonus'); await dialog(mobile,'job-detail');
    assert.match(await read(mobile,'#job-front .job-stars'),/^★{1,2}$/);
    const controls = await mobile.evaluate(()=>{
      const center = node => {
        const {left,top,width,height} = node.getBoundingClientRect();
        return {x:left+width/2,y:top+height/2};
      };
      const close = document.querySelector('#job-detail-close');
      const stage = document.querySelector('.job-card-stage').getBoundingClientRect();
      const flip = document.querySelector('#job-flip').getBoundingClientRect();
      return {close:center(close),mark:center(close.firstElementChild),header:center(close.parentElement),
        flipInset:stage.right-flip.right, flipTop:flip.top-stage.top};
    });
    assert.deepEqual(controls.close,controls.mark);
    assert.equal(controls.close.y,controls.header.y);
    assert.equal(controls.flipInset,8);
    assert.equal(controls.flipTop,8);
    await mobile.click('#job-flip');
    assert.equal(await mobile.$eval('#job-front',node=>node.inert),true);
    assert.equal(await mobile.$eval('#job-back',node=>node.inert),false);
    assert.equal(await mobile.$$eval('#job-back tbody tr',rows=>rows.length),5);
    assert.equal(await mobile.$eval('#job-flip',node=>node.getAttribute('aria-label')),'表を見る');
    await mobile.click('#job-flip');
    assert.equal(await mobile.$eval('#job-front',node=>node.inert),false);
    assert(await mobile.$eval('#job-detail',node=>node.getBoundingClientRect().right<=320));
    await mobile.click('#job-detail-close'); await dialog(mobile,'job-detail',false);
    assert.equal(await read(mobile,'#job-bonus-label'),'本日分はいただきました');
    assert.equal(await mobile.$eval('#guide-job-notice',node=>node.hidden),false);
    await mobile.click('#job-pickup'); await dialog(mobile,'job-detail');
    await mobile.keyboard.press('Escape'); await dialog(mobile,'job-detail',false);
    assert.match(await read(mobile,'#job-park-status'),/06:00/);
    await mobile.click('#job-park-bookshop'); await dialog(mobile,'park-board',false);
    await dialog(mobile,'catalog');
    assert.equal(await mobile.$eval('[data-destination="BOOKS"]',node=>node.getAttribute('aria-current')),'location');
    assert.equal(await mobile.$eval('#job-atlas',node=>node.open),false);
    await mobile.click('#catalogClose'); await dialog(mobile,'catalog',false);
    assert.equal(await mobile.$eval('#guide-job-notice',node=>node.hidden),true);
    await mobile.click('#all'); await dialog(mobile,'catalog');
    await mobile.click('#catalogItems .bookshop-entry'); await dialog(mobile,'bookshop');
    assert.equal(await mobile.$eval('#bookshopGrid',node=>node.firstElementChild.id),'job-shop-atlas');
    assert(await mobile.$eval('#job-shop-atlas .mini-cover',node=>node.offsetHeight>node.offsetWidth));
    assert.equal(await read(mobile,'#job-shelf-count'),'(2/54)');
    assert.equal(await mobile.$$eval('#job-shop-atlas .job-cover-cards i',cards=>cards.length),3);
    await mobile.click('#job-shop-atlas'); await dialog(mobile,'job-atlas');
    assert.match(await read(mobile,'#job-found'),/2 \/ 54種/);
    assert.equal(await mobile.$$eval('#job-grid li.is-unseen',tiles=>tiles.length),52);
    assert(await mobile.$$eval('#job-grid .job-tile',tiles=>tiles.every(tile=>tile.offsetHeight>tile.offsetWidth)));
    assert.equal(await mobile.$$eval('.job-probabilities li',items=>items.length),54);
    await mobile.click('#job-grid button'); await dialog(mobile,'job-detail');
    assert(await mobile.evaluate(()=>{
      const [previous,card,next] = ['job-prev','job-card-turn','job-next'].map(id=>document.getElementById(id).getBoundingClientRect());
      return card.left <= previous.left && next.right <= card.right && previous.right < next.left && previous.top === next.top;
    }));
    assert(await mobile.$eval('#job-next',button=>{
      button.click();
      const [animation] = document.querySelector('.job-card-motion').getAnimations();
      const frames = animation?.effect.getKeyframes();
      return frames?.some(frame=>frame.transform==='translateX(-24px)' && frame.filter==='blur(5px)');
    }));
    await waitForCardSlide(mobile);
    assert.equal(await mobile.$eval('#job-next',node=>node.disabled),true);
    await mobile.keyboard.press('Escape'); await dialog(mobile,'job-detail',false);

    const longJob = JOBS.reduce((longest,job)=>job.name.length>longest.name.length?job:longest);
    const syncTab = await context.newPage();
    await syncTab.goto(new URL('/storage-tab',mobile.url()).href);
    await syncTab.evaluate((key,id)=>{
      const state = JSON.parse(localStorage.getItem(key));
      state.countsById[id] = 3;
      localStorage.setItem(key,JSON.stringify(state));
    },key,longJob.id);
    await mobile.waitForFunction(id=>document.querySelector(`#job-grid [data-job-id="${id}"]`)?.textContent.includes('所持 3枚'),{},longJob.id);
    await syncTab.close();
    const {countsById} = await save(mobile);
    const owned = JOBS.filter(job=>job.id in countsById);
    assert.equal(await read(mobile,'#job-shelf-count'),`(${owned.length}/${JOBS.length})`);
    for (const sort of ['salary','tenure','age','hours','hours-short','workers']) {
      await mobile.select('#job-sort',sort);
      const axis = sort==='hours-short'?'hours':sort;
      const expected = [...owned].sort((a,b)=>(b.v[axis]-a.v[axis])*(sort==='hours-short'?-1:1)||a.no-b.no);
      assert.deepEqual(await mobile.$$eval('#job-grid button',buttons=>buttons.map(button=>button.dataset.jobId)),expected.map(job=>job.id));
      const {label,unit} = AXES.find(entry=>entry.key===axis);
      assert.deepEqual(await mobile.$$eval('#job-grid .job-tile-metric small',nodes=>nodes.map(node=>node.textContent)),expected.map(()=>label));
      assert.deepEqual(await mobile.$$eval('#job-grid .job-sort-value',nodes=>nodes.map(node=>node.textContent)),expected.map(job=>`${job.v[axis]}${unit}`));
    }
    await mobile.select('#job-sort','copies');
    assert.equal(await mobile.$eval('#job-grid button',button=>button.dataset.jobId),longJob.id);
    assert(await mobile.$$eval('#job-grid .job-tile strong',names=>names.every(name=>{
      const lineHeight=parseFloat(getComputedStyle(name).lineHeight);
      return Math.abs(name.getBoundingClientRect().height-2*lineHeight)<1;
    })));
    await mobile.click('#job-grid button'); await dialog(mobile,'job-detail');
    assert.equal(await read(mobile,'#job-front h3'),longJob.name);
    assert.equal(await read(mobile,'#job-front h3 + .job-official-name'),`(${longJob.officialName})`);
    assert(await mobile.$$eval('.job-card-side',sides=>sides.every(side=>side.clientWidth===side.scrollWidth)));
    assert(await mobile.$eval('#job-front',side=>side.clientHeight===side.scrollHeight));
    const nextName = await mobile.$$eval('#job-grid button strong',titles=>titles[1].textContent);
    assert.equal((await read(mobile,'#job-next')).trim(),'');
    assert.equal(await mobile.$eval('#job-next',node=>node.getAttribute('aria-label')),'次のカード');
    assert.equal(await mobile.$eval('#job-next svg',node=>getComputedStyle(node).animationName),'job-arrow-drift');
    assert(await mobile.$('#job-front h3 wbr'));
    assert(await mobile.evaluate(async()=>{
      const {jobNameElement} = await import('./scripts/job-card.js');
      const name = jobNameElement('p','ソフトウェアエンジニア');
      name.style.width = '6em';
      document.querySelector('#job-front article').prepend(name);
      const lines = [...name.childNodes].filter(node=>node.nodeType===Node.TEXT_NODE).map(node=>{
        const range = document.createRange();
        range.selectNodeContents(node);
        return [...range.getClientRects()];
      });
      name.remove();
      return lines.length===2 && lines.every(rects=>rects.length===1) && lines[0][0].top<lines[1][0].top;
    }));
    const client = await mobile.target().createCDPSession();
    const swipeCard = async (selector, delta) => {
      const {x,y} = await mobile.$eval(selector,(card,delta)=>{
        const bounds = card.getBoundingClientRect();
        return {x:Math.round(bounds.left+bounds.width*(delta < 0 ? .75 : .25)),y:Math.round(bounds.top+bounds.height*.25)};
      },delta);
      await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
      await client.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+delta,y}]});
      await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      await waitForCardSlide(mobile);
    };
    await swipeCard('#job-front',-96);
    assert.equal(await read(mobile,'#job-front h3'),nextName);
    assert.equal(await mobile.$eval('#job-front',node=>node.inert),false);
    await mobile.keyboard.press('ArrowLeft');
    await waitForCardSlide(mobile);
    assert.equal(await read(mobile,'#job-front h3'),longJob.name);
    await mobile.keyboard.press('ArrowRight');
    await waitForCardSlide(mobile);
    assert.equal(await read(mobile,'#job-front h3'),nextName);
    await mobile.keyboard.press('ArrowLeft');
    await waitForCardSlide(mobile);
    assert.equal(await read(mobile,'#job-front h3'),longJob.name);
    await mobile.click('#job-flip');
    await mobile.waitForFunction(()=>!document.querySelector('#job-card-turn').getAnimations().length);
    await swipeCard('#job-back',-96);
    assert.equal(await read(mobile,'#job-back h3'),nextName);
    assert.equal(await mobile.$eval('#job-back',node=>node.inert),false);
    assert.equal(await mobile.$eval('#job-flip',node=>node.getAttribute('aria-label')),'表を見る');
    await mobile.click('#job-prev');
    await waitForCardSlide(mobile);
    assert.equal(await read(mobile,'#job-back h3'),longJob.name);
    assert.equal(await mobile.$eval('#job-back',node=>node.inert),false);
    await mobile.keyboard.press('ArrowRight');
    await waitForCardSlide(mobile);
    assert.equal(await read(mobile,'#job-back h3'),nextName);
    assert.equal(await mobile.$eval('#job-back',node=>node.inert),false);
    await client.send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
    await swipeCard('#job-back',96);
    assert.equal(await read(mobile,'#job-back h3'),longJob.name);
    assert.equal(await mobile.$eval('#job-back',node=>node.inert),false);
    await mobile.click('#job-flip');
    await client.send('Emulation.setEmulatedMedia',{features:[]});
    await client.detach();
    await mobile.setViewport({width:320,height:360,isMobile:true,hasTouch:true});
    await mobile.click('#job-flip');
    assert(await mobile.$eval('#job-back',node=>node.scrollWidth===node.clientWidth && node.scrollHeight>node.clientHeight));
    await mobile.keyboard.press('Escape'); await dialog(mobile,'job-detail',false);
    await mobile.keyboard.press('Escape'); await dialog(mobile,'job-atlas',false);
    assert.equal(await mobile.evaluate(()=>document.activeElement.id),'job-shop-atlas');
    await mobile.click('#bookshop-exit');
    await mobile.evaluate(()=>{window.cardNow+=24*60*60*1000; window.dispatchEvent(new Event('focus'));});
    await mobile.waitForSelector('#guide-job-notice',{visible:true});
    await mobile.click('#guide-job-notice button');
    await mobile.click('#park-menu-open'); await dialog(mobile,'park-board');
    assert(await mobile.$eval('#job-sunday',node=>node.hidden));
    assert.equal(await mobile.$eval('#job-pickup',node=>node.getAttribute('aria-disabled')),'false');
    await mobile.evaluate((key,ids)=>{
      const state=JSON.parse(localStorage.getItem(key));
      state.countsById=Object.fromEntries(ids.map(id=>[id,1]));
      state.completedAtMs=Date.now();
      localStorage.setItem(key,JSON.stringify(state));
      window.dispatchEvent(new Event('focus'));
    },key,JOBS.map(job=>job.id));
    await mobile.click('#job-pickup'); await dialog(mobile,'job-detail');
    assert.equal(await read(mobile,'#job-card-announcement'),'これ、持ってるやつだ……');
    assert(await mobile.$eval('#job-card-announcement',node=>{
      const bubble=node.getBoundingClientRect(),stage=document.querySelector('.job-card-stage').getBoundingClientRect();
      return bubble.top>=stage.bottom&&bubble.bottom<=innerHeight&&!node.closest('dialog').hasAttribute('data-first');
    }));
    const acquiredName=await read(mobile,'#job-front h3');
    const shortcut=await mobile.$eval('.job-neighbor:enabled',button=>button.getAttribute('aria-keyshortcuts'));
    await mobile.keyboard.press(shortcut);
    await waitForCardSlide(mobile);
    assert.notEqual(await read(mobile,'#job-front h3'),acquiredName);
    assert.equal(await mobile.$eval('#job-detail',node=>node.hasAttribute('data-acquired')),false);
    await mobile.click('#job-flip');
    await mobile.waitForFunction(()=>!document.querySelector('#job-card-turn').getAnimations().length);
    const relatedJob = await mobile.$eval('#job-back [data-related-job]',button=>{
      button.click();
      return button.dataset.relatedJob;
    });
    assert.equal(await read(mobile,'#job-back h3'),JOBS.find(job=>job.id===relatedJob).name);
    assert.equal(await mobile.$eval('#job-back',node=>node.inert),false);
    await context.close();
    console.log('PASS 320px: 2D access, card sides, sorting, job notice, bookshop, focus and cross-tab updates');

    const cloudContext = await browser.createIncognitoBrowserContext();
    const cloudPage = await cloudContext.newPage();
    await cloudPage.goto(`http://127.0.0.1:${server.address().port}/storage-tab`);
    await cloudPage.evaluate(() => new Promise((resolve,reject) => {
      const request = indexedDB.open('workbooks-town-cloud-v1',1);
      request.onerror = () => reject(request.error);
      request.onupgradeneeded = () => request.result.createObjectStore('data');
      request.onsuccess = () => {
        const tx = request.result.transaction('data','readwrite');
        tx.objectStore('data').put({id:'player',token:'session'},'session');
        tx.oncomplete = () => { request.result.close(); resolve(); };
        tx.onabort = () => reject(tx.error);
      };
    }));
    const requested = Promise.withResolvers();
    const release = Promise.withResolvers();
    await prepare(cloudPage,{width:320,source:false,cloudSave:async request => {
      requested.resolve();
      await release.promise;
      await request.respond({contentType:'application/json',body:JSON.stringify({revision:1,cards:{
        schemaVersion:1,countsById:{},lastPickupAtMs:sunday,lastBonusDateJst:'2026-12-20',completedAtMs:null,
      }})});
    }});
    await requested.promise;
    const noticeHidden = await cloudPage.$eval('#guide-job-notice',node=>node.hidden);
    release.resolve();
    assert.equal(noticeHidden,true);
    await cloudPage.waitForFunction(()=>document.getElementById('job-park-status').textContent.includes('06:00'));
    assert.equal(await cloudPage.$eval('#guide-job-notice',node=>node.hidden),true);
    await cloudContext.close();
    console.log('PASS cloud: no card notice while the save is loading or while both cards are unavailable');
  } finally {
    if (browser) await browser.close();
    server.close();
  }
}
run().catch(error=>{console.error(error);process.exitCode=1;});
