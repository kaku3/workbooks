const assert=require('node:assert/strict'),path=require('node:path'),os=require('node:os');
const puppeteer=require('puppeteer');
const {createServer}=require('../tools/serve.cjs');
const catalog=require('../src/data/qiita-education.json');

(async()=>{
  const server=createServer(),published=createServer({development:false});
  await Promise.all([server,published].map(app=>new Promise(resolve=>app.listen(0,'127.0.0.1',resolve))));
  let browser;
  try {
    browser=await puppeteer.launch({executablePath:process.env.TOWN_BROWSER||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,pipe:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
    const page=await browser.newPage(),errors=[];
    await page._client.send('Network.setBypassServiceWorker',{bypass:true});
    await page._client.send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
    page.on('pageerror',error=>errors.push(String(error)));
    let failCatalog=false,catalogRequests=0;
    await page.setRequestInterception(true);
    page.on('request',request=>{
      if(request.url().endsWith('/data/qiita-education.json')){catalogRequests++;if(failCatalog){request.respond({status:503,body:'unavailable'});return;}}
      request.continue();
    });
    const base=`http://127.0.0.1:${server.address().port}/workbooks/`;
    const openBook=async()=>{await page.waitForFunction(()=>!document.body.classList.contains('town-loading'));await page.click('#all');await page.click('#catalogItems button.product');await page.waitForFunction(()=>document.querySelector('#book').open);};
    const query=async text=>page.$eval('#qiita-query',(node,text)=>{node.value=text;node.dispatchEvent(new Event('input',{bubbles:true}));},text);
    const ids=()=>page.$$eval('.qiita-card',nodes=>nodes.map(node=>node.dataset.articleId));
    const openMenu=async()=>{await page.click('#book-menu');await page.waitForFunction(()=>!document.querySelector('#book-tools').hidden);};
    const screenshot=name=>page.screenshot({path:path.join(os.tmpdir(),name)});
    for(const width of process.argv.includes('--lifecycle')?[]:[320,390,1440]) {
      await page.setViewport({width,height:844});catalogRequests=0;
      await page.goto(base+'town/?debug=1',{waitUntil:'domcontentloaded'});
      assert.equal(catalogRequests,0,'no guide data in initial load');
      await openBook();await page.waitForSelector('.qiita-map');assert.equal(catalogRequests,1);
      assert.equal(await page.$$eval('#book .readerbar',nodes=>nodes.length),0,'no header or footer bars');
      assert.equal(await page.$$eval('.qiita-map-stop',nodes=>nodes.length),4);
      assert.equal(await page.$$eval('[role=tab]',nodes=>nodes.length),4);
      assert.equal(await page.$eval('#book-tools',node=>node.hidden),true);
      assert.equal(await page.$eval('#volume',node=>node.getBoundingClientRect().height/document.querySelector('#book').getBoundingClientRect().height>.98),true);
      const visible=await page.$$eval('.qiita-map-stop',nodes=>nodes.every(node=>node.getBoundingClientRect().bottom<=document.querySelector('#volume').getBoundingClientRect().bottom));assert(visible,'all four map choices fit without scrolling');
      assert.equal(await page.$eval('#volume',node=>node.textContent.includes('どこから読もう')),false);
      await screenshot(`town-qiita-map-${width}.png`);
      await openMenu();
      assert.equal(await page.$eval('#shut',node=>node.inert),true,'exit is not focusable while drawer is open');
      assert.equal(await page.evaluate(()=>{const exit=document.querySelector('#shut').getBoundingClientRect();return document.elementFromPoint(exit.x+exit.width/2,exit.y+exit.height/2)?.closest('#shut')===null;}),true,'drawer covers the exit hit target');
      assert.equal(await page.$$eval('#book-tools select',nodes=>nodes.length),0);
      assert.equal(await page.$$eval('.qiita-filter-tag',nodes=>nodes.length),8);
      await page.click('#book-menu');assert.equal(await page.$eval('#book-tools',node=>node.hidden),true,'hamburger closes the drawer by pointer');
      assert.equal(await page.$eval('#shut',node=>node.inert),false);
      for(let route=0;route<3;route++) {
        await page.click(`#qiita-tab-${route+1}`);
        assert.deepEqual(await ids(),catalog.routes[route].ids,'recommended order is preserved');
        assert.equal(await page.$$eval('.qiita-route-steps>li',nodes=>nodes.length),catalog.routes[route].ids.length);
      }
      await screenshot(`town-qiita-route-${width}.png`);
      await page.focus('#qiita-tab-3');await page.keyboard.press('Home');
      assert.equal(await page.$eval('#qiita-tab-0',node=>node.getAttribute('aria-selected')),'true');
      assert.equal(await page.$eval('#folio',node=>node.textContent),'1 / 5');
      await page.click('.qiita-map-stop');const allIds=new Set();
      for(let chapter=0;chapter<4;chapter++) {
        for(const id of await ids())allIds.add(id);
        assert.equal(await page.$eval('#volume',node=>node.scrollWidth<=node.clientWidth+1),true);
        if(chapter<3)await page.click('#flip');
      }
      assert.equal(allIds.size,13);assert.equal(await page.$eval('#flip',node=>node.disabled),true);
      await openMenu();await query('　ＡＩ レビュー　');
      await page.click('[data-filter="audience"][data-value="教える人"]');await page.click('[data-filter="topic"][data-value="育成・対話"]');
      assert.deepEqual(await ids(),['1d681bc16d7c09c55cab']);
      await page.focus('#qiita-query');await page.keyboard.press('End');await page.keyboard.press('ArrowLeft');
      assert.equal(await page.$eval('#qiita-query',node=>document.activeElement===node),true);
      assert.equal(await page.$eval('#folio',node=>node.textContent),'検索結果');
      await screenshot(`town-qiita-menu-${width}.png`);
      await page.click('.qiita-show-results');assert.equal(await page.$eval('#book-tools',node=>node.hidden),true);
      assert.equal(await page.$eval('#volume',node=>node.inert),false);
      await screenshot(`town-qiita-results-${width}.png`);
      await openMenu();assert.equal(await page.$eval('#qiita-query',node=>node.value),'　ＡＩ レビュー　');
      await query('存在しないキーワード');assert.equal((await ids()).length,0);assert(await page.$('.qiita-empty'));
      await page.click('.qiita-clear');assert.equal((await ids()).length,13);
      assert.equal(await page.$$eval('.qiita-filter-tag[aria-pressed="true"]',nodes=>nodes.every(node=>node.dataset.value==='')),true);
      assert.equal(await page.$eval('#qiita-query',node=>document.activeElement===node),true);
      await page.focus('#book-menu');await page.keyboard.press('Escape');
      assert.equal(await page.$eval('#book-tools',node=>node.hidden),true);assert.equal(await page.$eval('#book',node=>node.open),true);
      await page.click('#shut');await openBook();await page.waitForSelector('.qiita-map');
      await openMenu();assert.equal(await page.$eval('#qiita-query',node=>node.value),'');
      await page.click('.qiita-menu-links button');assert.equal(await page.$eval('#book-tools',node=>node.hidden),true);assert(await page.$('.qiita-map'));
      await page.click('#shut');catalogRequests=0;await page.goto(base,{waitUntil:'domcontentloaded'});
      await page.waitForSelector('[data-reading-page="about"] details');
      assert.equal(await page.$$eval('[data-reading-page="about"] a',nodes=>nodes.length),13);assert.equal(catalogRequests,0);
      console.log(`PASS ${width}: full-height reader, four map destinations, recommended tabs, menu search/filter, keyboard, static home index`);
    }
    failCatalog=true;await page.goto(base+'town/?debug=1',{waitUntil:'domcontentloaded'});await openBook();
    await page.waitForFunction(()=>document.querySelector('#volume').textContent.includes('もう一度お試し'));
    failCatalog=false;await page.click('#volume .qiita-button');await page.waitForSelector('.qiita-map');
    await page.click('#shut');await page.click('#all');await page.click('#catalogItems button.product:nth-last-child(2)');
    await page.waitForFunction(()=>document.querySelector('#book').open);await page.click('#flip');assert.equal(await page.$('.qiita-tabs'),null);await page.click('#shut');
    console.log('PASS: failed catalog, retry, remaining books');
    const production=await browser.newPage();production.on('pageerror',error=>errors.push(String(error)));
    await production._client.send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
    const publicBase=`http://127.0.0.1:${published.address().port}/workbooks/town/`;
    await production.goto(publicBase,{waitUntil:'domcontentloaded'});
    await production.waitForFunction(()=>!!navigator.serviceWorker.controller,{timeout:60000});
    await production.waitForFunction(()=>!document.body.classList.contains('town-loading'));
    const cached=()=>production.evaluate(async()=>{const cache=await caches.open((await caches.keys()).find(key=>key.startsWith('workbooks-town-')));return(await cache.keys()).map(request=>request.url);});
    assert(!(await cached()).some(url=>url.endsWith('qiita-education.json')));
    const openPublished=async()=>{await production.waitForFunction(()=>!document.body.classList.contains('town-loading'));await production.click('#all');await production.click('#catalogItems button.product');await production.waitForSelector('.qiita-map');};
    await openPublished();
    await production.waitForFunction(async()=>{const cache=await caches.open((await caches.keys()).find(key=>key.startsWith('workbooks-town-')));return !!(await cache.match(new URL('data/qiita-education.json',location.href).href));});
    await production.setOfflineMode(true);await production.reload({waitUntil:'domcontentloaded'});await openPublished();
    console.log('PASS: production on-demand cache, offline map');assert.deepEqual(errors,[]);
  } finally {if(browser)await browser.close();await Promise.all([server,published].map(app=>new Promise(resolve=>app.close(resolve))));}
})().catch(error=>{console.error(error);process.exitCode=1;});
