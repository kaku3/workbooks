const assert=require('node:assert/strict'),path=require('node:path'),os=require('node:os');
const puppeteer=require('puppeteer');
const {createServer}=require('../tools/serve.cjs');

(async()=>{
  const server=createServer(),published=createServer({development:false});
  await Promise.all([server,published].map(app=>new Promise(resolve=>app.listen(0,'127.0.0.1',resolve))));
  let browser;
  try {
    browser=await puppeteer.launch({executablePath:process.env.TOWN_BROWSER||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
      headless:true,pipe:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
    const page=await browser.newPage(),errors=[];
    page.on('pageerror',error=>errors.push(String(error)));
    await page._client.send('Network.setBypassServiceWorker',{bypass:true});
    await page.evaluateOnNewDocument(()=>{
      window.returnTrace=[];
      function sample(){
        const state=window.workbooksTownDebug?.state();
        if(state&&window.workbooksTownDebug.metrics.readyMs>0)window.returnTrace.push({entry:state.entry,zoom:state.zoom,guide:state.guide,position:state.position});
        requestAnimationFrame(sample);
      }
      requestAnimationFrame(sample);
    });
    const base=`http://127.0.0.1:${server.address().port}/workbooks/`;
    for(const width of [1440,390]) {
      await page.setViewport({width,height:844});
      for(const id of ['jyunban-drill','design-layer-drill','organize-drill']) {
        const html=await(await fetch(base+id+'/')).text();
        assert(html.includes(`/workbooks/town/?from=${id}`));
        await page.goto(base+`town/?debug=1&from=${id}`,{waitUntil:'domcontentloaded'});
        await page.waitForFunction(()=>window.workbooksTownDebug?.state().entry?.phase==='exit');
        if(id==='jyunban-drill')await page.screenshot({path:path.join(os.tmpdir(),`town-return-close-${width}.png`)});
        await page.waitForFunction(()=>window.workbooksTownDebug?.metrics.readyMs>0&&!window.workbooksTownDebug.state().entry);
        const trace=await page.evaluate(()=>window.returnTrace),exit=trace.filter(s=>s.entry?.phase==='exit');
        assert(exit.length>5);assert(exit.every(s=>s.entry.index===1&&s.position===12));
        assert(exit[0].zoom>2);assert(exit.at(-1).zoom<1.05);
        assert(exit.some(s=>s.guide.motion==='exit'&&s.guide.entryProgress>0&&s.guide.entryProgress<1));
        const closing=exit.find(s=>s.entry.door<.99);
        assert(closing.guide.entryProgress>=.4,'close after clearing porch');
        const state=await page.evaluate(()=>window.workbooksTownDebug.state());
        assert.equal(state.doors[1],0);assert.equal(state.zoom,1);assert(state.guide.visible);
        assert.equal(await page.evaluate(()=>new URL(location.href).searchParams.has('from')),false);
        assert.equal(await page.$eval('body',b=>b.classList.contains('is-entering')),false);
        if(id==='jyunban-drill')await page.screenshot({path:path.join(os.tmpdir(),`town-return-wide-${width}.png`)});
        console.log(`PASS ${width} ${id}: close camera, walk outside, close door, wide camera`);
      }
    }
    await page.goto(base+'town/?debug=1&from=unknown',{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>window.workbooksTownDebug?.metrics.readyMs>0);
    assert.equal(await page.evaluate(()=>window.workbooksTownDebug.state().position),0);
    await page._client.send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
    await page.goto(base+'town/?debug=1&from=organize-drill',{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>window.workbooksTownDebug?.metrics.readyMs>0);
    assert.equal(await page.evaluate(()=>window.workbooksTownDebug.state().position),12);
    assert.equal(await page.evaluate(()=>window.workbooksTownDebug.state().entry),null);
    console.log('PASS: unknown origin and reduced motion');

    const publicPage=await browser.newPage();publicPage.on('pageerror',error=>errors.push(String(error)));
    const url=`http://127.0.0.1:${published.address().port}/workbooks/town/`;
    await publicPage.goto(url,{waitUntil:'domcontentloaded'});
    await publicPage.waitForFunction(()=>!!navigator.serviceWorker.controller,{timeout:60000});
    const manifest=await publicPage.evaluate(async()=>await(await fetch(document.querySelector('link[rel=manifest]').href)).json());
    assert.equal(manifest.display,'standalone');assert.equal(manifest.start_url,'./');
    for(const size of [192,512]) {
      const icon=manifest.icons.find(icon=>icon.sizes===`${size}x${size}`);assert(icon);
      const actual=await publicPage.evaluate(src=>new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>resolve([img.naturalWidth,img.naturalHeight]);img.onerror=reject;img.src=src;}),icon.src);
      assert.deepEqual(actual,[size,size]);
    }
    const installability=await publicPage._client.send('Page.getInstallabilityErrors');
    assert.deepEqual(installability.installabilityErrors,[]);
    const cacheKeys=await publicPage.evaluate(async()=>{const keys=await caches.keys();const cache=await caches.open(keys.find(k=>k.startsWith('workbooks-town-')));return(await cache.keys()).map(r=>r.url);});
    assert(cacheKeys.some(url=>url.includes('scripts/engine.js')));
    assert(cacheKeys.some(url=>url.includes('three.module.js')));
    await publicPage.setOfflineMode(true);
    await publicPage.reload({waitUntil:'domcontentloaded'});
    await publicPage.waitForFunction(()=>document.querySelector('#town-status').hidden);
    assert.equal(await publicPage.$('body.town-unavailable'),null);
    await publicPage.click('#all');assert.equal(await publicPage.$eval('#catalog',d=>d.open),true);
    assert.deepEqual(errors,[]);
    console.log('PASS: production manifest, PNG sizes, Chromium installability, service worker, offline 3D and catalog');
  } finally {
    if(browser)await browser.close();
    await Promise.all([server,published].map(app=>new Promise(resolve=>app.close(resolve))));
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
