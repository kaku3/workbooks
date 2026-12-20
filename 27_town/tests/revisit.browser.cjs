const assert=require('node:assert/strict'),http=require('node:http'),path=require('node:path'),os=require('node:os');
const puppeteer=require('puppeteer');
const {createServer}=require('../tools/serve.cjs');

(async()=>{
  const app=createServer({development:!process.env.TOWN_PUBLIC});
  const server=http.createServer((req,res)=>{
    const url=new URL(req.url,'http://localhost');
    if(url.pathname==='/workbooks/revisit-seed.html'){res.setHeader('Content-Type','text/html');res.end('<!doctype html><title>Seed</title>');return;}
    if(url.pathname==='/workbooks/revisit-fixture.html'){
      const id=['jyunban-drill','design-layer-drill','report-drill'].includes(url.searchParams.get('id'))?url.searchParams.get('id'):'jyunban-drill';
      res.setHeader('Content-Type','text/html');res.end(`<!doctype html><title>Workbook fixture</title><h1>教材</h1><a id="town-link" href="/workbooks/town/?from=${id}">WORKBOOKS TOWN</a><script>localStorage.setItem('junban-drill-history-v1',JSON.stringify([{count:5,correct:4,date:new Date().toISOString()}]));</script>`);return;
    }
    app.emit('request',req,res);
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const base=`http://127.0.0.1:${server.address().port}/workbooks/`,town=base+'town/';
  let browser;
  try{
    browser=await puppeteer.launch({executablePath:process.env.TOWN_BROWSER||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,pipe:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
    const page=await browser.newPage(),errors=[];page.on('pageerror',error=>errors.push(String(error)));
    await page._client.send('Network.setBypassServiceWorker',{bypass:true});
    await page.evaluateOnNewDocument(()=>addEventListener('beforeinstallprompt',()=>{window.installAvailable=true;}));
    await page.setRequestInterception(true);
    // Core acceptance checks must work without a 3D renderer or external network.
    page.on('request',req=>req.url().includes('/scripts/engine.js')||req.url().includes('gc.zgo.at')?req.abort():req.continue());
    const ready=()=>page.waitForSelector('#catalog-groups .catalog-stop');
    const seed=async(mode='fresh')=>{
      await page.goto(base+'revisit-seed.html');
      await page.evaluate(mode=>{
        localStorage.clear();sessionStorage.clear();
        const yesterday=new Date();yesterday.setDate(yesterday.getDate()-1);
        if(mode==='legacy')localStorage.setItem('workbooks-town:visit-v1',JSON.stringify({version:1,lastVisit:yesterday.toISOString()}));
        if(mode==='returning')localStorage.setItem('workbooks-town:visit-day-v1',JSON.stringify({version:1,day:`${yesterday.getFullYear()}-${String(yesterday.getMonth()+1).padStart(2,'0')}-${String(yesterday.getDate()).padStart(2,'0')}`}));
      },mode);
    };
    const openTown=async(query='')=>{await page.goto(town+query,{waitUntil:'domcontentloaded'});await ready();};
    const dialogOpen=id=>page.$eval(id,d=>d.open);
    await seed();await openTown();
    assert.equal(await dialogOpen('#catalog'),false,'first visit starts in the street');
    await page.waitForSelector('body.town-unavailable');
    await page.click('#all');assert.equal(await dialogOpen('#catalog'),true);
    assert.equal(await page.$eval('#catalogClose',e=>e.getAttribute('aria-label')),'街に出る');
    assert.equal(await page.$eval('#catalogClose',e=>e.classList.contains('round-close')),true);
    assert.equal(await page.$eval('#catalog-recent',e=>e.hidden),true,'no empty history section');
    console.log('PASS: initial arrival, accessible catalog and fallback');

    await seed('legacy');await openTown();
    await page.waitForSelector('#gacha[open]');
    assert.equal(await dialogOpen('#catalog'),false,'revisit opens gacha rather than the catalog');
    await page.evaluate(()=>document.querySelector('#gacha').close());await page.reload({waitUntil:'domcontentloaded'});await ready();
    await page.waitForSelector('#gacha[open]');
    console.log('PASS: legacy visit migration and gacha on repeated same-day visits');

    // Loading hides the HUD until the 3D engine resolves or falls back.
    await seed('returning');
    const slow=await browser.newPage();
    await slow._client.send('Network.setBypassServiceWorker',{bypass:true});
    await slow.setRequestInterception(true);
    const pendingEngine=new Promise(resolve=>{
      slow.on('request',req=>{if(req.url().includes('/scripts/engine.js'))resolve(req);else req.continue();});
    });
    const loading=slow.goto(town,{waitUntil:'domcontentloaded'}).catch(()=>{});
    const engineRequest=await pendingEngine;
    assert.equal(await slow.$eval('body',e=>e.classList.contains('town-loading')),true);
    assert.deepEqual(await slow.$$eval('#all,#town-coins',nodes=>nodes.map(node=>getComputedStyle(node).visibility)),['hidden','hidden']);
    assert.equal(await slow.$('#catalog[open]'),null);
    await engineRequest.abort();
    await slow.waitForSelector('body.town-unavailable:not(.town-loading)');
    await slow.waitForSelector('#gacha[open]');await slow.$eval('#gacha',dialog=>dialog.close());
    await slow.click('#all');await slow.waitForSelector('#catalog[open] #catalog-search');
    await slow.type('#catalog-search','順番');
    const direct='#catalog-groups [data-workbook-id="jyunban-drill"]';
    await slow.$eval(direct,e=>{e.href='/workbooks/revisit-fixture.html?id=jyunban-drill';});
    await Promise.all([slow.waitForNavigation({waitUntil:'domcontentloaded'}),slow.click(direct)]);
    assert.ok(slow.url().includes('revisit-fixture.html'));
    await loading;await slow.close();
    console.log('PASS: loading hides the HUD and fallback restores direct workbook access');

    for(const width of [1440,390,320]){
      await page.setViewport({width,height:844});await seed('returning');
      await page.evaluate(()=>localStorage.setItem('workbooks-town:recent-v1',JSON.stringify({id:'jyunban-drill',openedAt:Date.now()-60000})));
      await openTown();await page.waitForSelector('#gacha[open]');await page.evaluate(()=>document.querySelector('#gacha').close());await page.click('#all');assert.equal(await dialogOpen('#catalog'),true);
      assert.equal(await page.$$eval('#catalog-recent-items [data-recent-id]',e=>e.length),1);
      assert.match(await page.$eval('#catalog-recent-items',e=>e.textContent),/前回開いた日時/);
      assert.doesNotMatch(await page.$eval('#catalog-recent-items',e=>e.textContent),/最終プレイ/);
      await page.type('#catalog-search','ドリル');
      assert.ok(await page.$$eval('#catalog-groups .catalog-stop:not([hidden])',e=>e.length)>0);
      assert.ok(await page.$$eval('#catalog-groups .product-card:not([hidden]) .product strong',e=>e.every(n=>n.textContent.includes('ドリル'))));
      const selector='#catalog-groups a[data-workbook-id="jyunban-drill"]';
      await page.$eval(selector,link=>{link.href='/workbooks/revisit-fixture.html?id=jyunban-drill';link.focus();});
      const before=await page.evaluate(()=>{const e=document.querySelector('#catalogItems');e.scrollTop=110;return {scroll:e.scrollTop,query:document.querySelector('#catalog-search').value};});
      await Promise.all([page.waitForNavigation({waitUntil:'domcontentloaded'}),page.$eval(selector,e=>e.click())]);
      const openedAt=await page.evaluate(()=>JSON.parse(localStorage.getItem('workbooks-town:recent-v1'))[0].openedAt);
      // The browser back path restores the departing view, including its original street position.
      await page.evaluate(()=>history.back());
      await page.waitForFunction(()=>location.pathname.endsWith('/town/'));await ready();
      await page.waitForFunction(()=>document.querySelector('#catalog').open);
      assert.equal(await page.$eval('#catalog-search',e=>e.value),before.query);
      assert.ok(Math.abs(await page.$eval('#catalogItems',e=>e.scrollTop)-before.scroll)<3,'browser back restores list scroll');
      assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('workbooks-town:recent-v1'))[0].openedAt),openedAt,'returning never records a new opening');
      assert.match(await page.$eval('#catalog-recent-items',e=>e.textContent),/最終プレイ/,'newly saved play records are collected on return');
      // WORKBOOKS links use the saved list even after the stored visit day is yesterday.
      await page.$eval(selector,link=>{link.href='/workbooks/revisit-fixture.html?id=jyunban-drill';});
      const scroll=await page.$eval('#catalogItems',e=>e.scrollTop);
      await Promise.all([page.waitForNavigation({waitUntil:'domcontentloaded'}),page.$eval(selector,e=>e.click())]);
      await page.evaluate(()=>{const d=new Date();d.setDate(d.getDate()-1);localStorage.setItem('workbooks-town:visit-day-v1',JSON.stringify({version:1,day:`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`}));});
      await Promise.all([page.waitForNavigation({waitUntil:'domcontentloaded'}),page.click('#town-link')]);await ready();
      assert.equal(await dialogOpen('#catalog'),true);
      assert.equal(await page.$eval('#catalog-search',e=>e.value),'ドリル');
      assert.ok(Math.abs(await page.$eval('#catalogItems',e=>e.scrollTop)-scroll)<3,'WORKBOOKS link restores the same scroll');
      assert.equal(await page.evaluate(()=>new URL(location.href).searchParams.has('from')),false);

      await page.click('#records-open');assert.equal(await dialogOpen('#records'),true);
      await page.click('#records-close');assert.equal(await dialogOpen('#catalog'),true);
      await page.$eval('#catalog-search',e=>{e.value='存在しない教材XYZ';e.dispatchEvent(new Event('input'));});
      assert.equal(await page.$$eval('#catalog-groups .catalog-stop:not([hidden])',e=>e.length),0);
      assert.equal(await page.$eval('#catalog-empty',e=>e.hidden),false);
      await page.$eval('#catalog-search',e=>{e.value='';e.dispatchEvent(new Event('input'));});
      await page.waitForFunction(()=>!document.querySelector('#catalog-park').hidden);
      await page.click('#catalog-park-open');assert.equal(await dialogOpen('#park-board'),true);
      const active=await page.$$eval('#calendar-active .calendar-entry h4',items=>items.map(e=>e.textContent));
      const selected=await page.$$eval('#calendar-selection .calendar-entry h4',items=>items.map(e=>e.textContent));
      assert(active.every(title=>!selected.includes(title)),'today active events appear only once');
      await page.click('#park-board-close');assert.equal(await dialogOpen('#catalog'),true);
      await page.screenshot({path:path.join(os.tmpdir(),`town-revisit-${width}.png`)});
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
      console.log(`PASS ${width}px: recent/search, both return paths, scroll, actual play dates and nested dialogs`);
    }
    await page.click('#catalogClose');await page.click('#settings-open');
    assert.equal(await page.$eval('#install',e=>e.hidden),!await page.evaluate(()=>!!window.installAvailable),'installation is shown only after beforeinstallprompt');
    await page.click('#quality');assert.equal(await page.$eval('#quality',e=>e.getAttribute('aria-checked')),'true');
    await page.click('#settings-close');await page.reload({waitUntil:'domcontentloaded'});await ready();
    assert.equal(await page.$eval('#quality',e=>e.getAttribute('aria-checked')),'true','power setting persists without WebGL');
    assert.deepEqual(errors,[]);
    console.log('PASS: mobile top-level directory, conditional installation, persistent quality and no script errors');
  }finally{if(browser)await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);process.exitCode=1;});
