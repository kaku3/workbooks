const {chooseBook}=require('./support/bookshop.cjs');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const puppeteer=require('puppeteer');
const {createServer}=require('../tools/serve.cjs');
const index=require('../src/data/note-magazines.json');
const catalogs=index.map(item=>require('../src/data/note-'+item.id+'.json'));

(async()=>{
  const server=createServer(),published=createServer({development:false});
  await Promise.all([server,published].map(app=>new Promise(resolve=>app.listen(0,'127.0.0.1',resolve))));
  let browser;
  try {
    browser=await puppeteer.launch({executablePath:process.env.TOWN_BROWSER||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,pipe:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
    const page=await browser.newPage(),errors=[],requests=[];
    page.on('pageerror',error=>errors.push(String(error)));
    await page._client.send('Network.setBypassServiceWorker',{bypass:true});
    await page._client.send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
    let heldRequest=null,hold=false,failId=null;
    await page.setRequestInterception(true);
    page.on('request',request=>{
      if(/\/data\/note-m[a-f0-9]+\.json$/.test(request.url())){
        requests.push(request.url());
        if(failId&&request.url().endsWith(`note-${failId}.json`)){request.respond({status:503,body:'unavailable'});return;}
        if(hold&&request.url().endsWith(`note-${index[0].id}.json`)){heldRequest=request;return;}
      }
      request.continue();
    });
    const base=`http://127.0.0.1:${server.address().port}/workbooks/`;
    const open=async(i,wait=true)=>{
      await page.waitForFunction(()=>!document.body.classList.contains('town-loading'));
      await chooseBook(page,i+1);
      await page.waitForFunction(()=>document.querySelector('#book').open);
      if(wait)await page.waitForSelector('.qiita-map');
    };
    const ids=()=>page.$$eval('.qiita-card',nodes=>nodes.map(node=>node.dataset.articleId));
    for(const width of [320,390,1440]) {
      await page.setViewport({width,height:844});requests.length=0;
      await page.goto(base+'town/?debug=1',{waitUntil:'domcontentloaded'});
      assert.equal(requests.length,0,'no note data loaded initially');
      assert.equal(await page.evaluate(()=>window.workbooksContent.readings.length),7);
      for(let i=0;i<catalogs.length;i++) {
        const catalog=catalogs[i],before=requests.length;
        await open(i);assert.equal(requests.length,before+1,'only the selected magazine is loaded');
        assert.equal(await page.$eval('#book',node=>node.getAttribute('aria-label')),catalog.title);
        assert.equal(await page.$eval('.qiita-home-panel h2',node=>node.textContent),catalog.mapTitle);
        assert.equal(await page.$$eval('.qiita-map-stop',nodes=>nodes.length),catalog.chapters.length);
        assert.equal(await page.$$eval('.qiita-tabs button',nodes=>nodes.length),catalog.routes.length+1);
        assert.equal(await page.$eval('#volume',node=>node.scrollWidth<=node.clientWidth+1),true);
        if(i===0)await page.screenshot({path:path.join(os.tmpdir(),`town-note-map-${width}.png`)});
        await page.click('#qiita-tab-1');assert.deepEqual(await ids(),catalog.routes[0].ids);
        await page.click('#qiita-tab-0');await page.click('.qiita-map-stop');
        const visited=new Set();
        for(let chapter=0;chapter<catalog.chapters.length;chapter++) {
          for(const id of await ids())visited.add(id);
          const links=await page.$$eval('.qiita-card>a',nodes=>nodes.map(node=>({href:node.href,text:node.textContent,target:node.target})));
          assert(links.every(link=>/^https:\/\/note\.com\/[^/]+\/n\/n[a-f0-9]{12}$/.test(link.href)&&link.text.includes('noteで読む')&&link.target==='_blank'));
          if(chapter<catalog.chapters.length-1)await page.click('#flip');
        }
        assert.deepEqual([...visited].sort(),catalog.articles.map(article=>article.id).sort());
        await page.click('#book-menu');
        assert.equal(await page.$eval('#qiita-query',node=>node.value),'','search state is not shared across books');
        const article=catalog.articles[0];
        await page.$eval('#qiita-query',(node,title)=>{node.value=title;node.dispatchEvent(new Event('input',{bubbles:true}));},article.title);
        await page.click(`[data-filter="topic"][data-value="${article.topics[0]}"]`);
        await page.click(`[data-filter="feature"][data-value="${article.features[0]}"]`);
        assert.deepEqual(await ids(),[article.id]);
        assert.equal(await page.$eval('#shut',node=>node.inert),true);
        if(i===3)await page.screenshot({path:path.join(os.tmpdir(),`town-note-menu-${width}.png`)});
        await page.click('.qiita-show-results');assert.equal(await page.$eval('#book-tools',node=>node.hidden),true);
        await page.click('#shut');
      }
      await page.goto(base,{waitUntil:'domcontentloaded'});
      for(const id of ['story-main','story-side','usage','closing'])assert(await page.$eval(`[data-reading-page="${id}"]`,node=>node.textContent.trim().length>10));
      console.log(`PASS ${width}: all six note books, every article, recommended tabs, themes/types, isolated search, normal home page`);
    }
    // Resolving an old request must not replace the newly selected magazine or its drawer.
    hold=true;await page.goto(base+'town/?debug=1',{waitUntil:'domcontentloaded'});await open(0,false);
    await page.waitForFunction(()=>document.querySelector('#volume').textContent.includes('読み込んでいます'));
    await page.click('#shut');await open(1);hold=false;
    assert(heldRequest);const pendingResponse=page.waitForResponse(response=>response.url().endsWith(`note-${index[0].id}.json`));await heldRequest.continue();await pendingResponse;
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    assert.equal(await page.$eval('#book',node=>node.getAttribute('aria-label')),catalogs[1].title);
    assert.equal(await page.$eval('.qiita-home-panel h2',node=>node.textContent),catalogs[1].mapTitle);
    await page.click('#book-menu');assert.equal(await page.$eval('#book-tools',node=>node.dataset.bookId),'note-'+index[1].id);await page.click('#book-menu');await page.click('#shut');
    failId=index[3].id;await page.goto(base+'town/?debug=1',{waitUntil:'domcontentloaded'});await open(3,false);
    await page.waitForFunction(()=>document.querySelector('#volume').textContent.includes('もう一度お試し'));
    failId=null;await page.click('#volume .qiita-button');await page.waitForSelector('.qiita-map');await page.click('#shut');
    console.log('PASS: late response isolation and failed-note retry');
    const production=await browser.newPage();production.on('pageerror',error=>errors.push(String(error)));
    await production._client.send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
    const publicBase=`http://127.0.0.1:${published.address().port}/workbooks/town/`;
    await production.goto(publicBase,{waitUntil:'domcontentloaded'});await production.waitForFunction(()=>!!navigator.serviceWorker.controller,{timeout:60000});
    const keys=()=>production.evaluate(async()=>{const c=await caches.open((await caches.keys()).find(k=>k.startsWith('workbooks-town-')));return(await c.keys()).map(r=>r.url);});
    assert(!(await keys()).some(url=>/\/data\/note-/.test(url)));
    const openPublished=async()=>{await production.waitForFunction(()=>!document.body.classList.contains('town-loading'));await chooseBook(production,1);await production.waitForSelector('.qiita-map');};
    await openPublished();
    await production.waitForFunction(async id=>{const c=await caches.open((await caches.keys()).find(k=>k.startsWith('workbooks-town-')));return !!(await c.match(new URL(`data/note-${id}.json`,location.href).href));},{},index[0].id);
    assert.equal((await keys()).filter(url=>/\/data\/note-m[a-f0-9]+\.json$/.test(url)).length,1);
    await production.setOfflineMode(true);await production.reload({waitUntil:'domcontentloaded'});await openPublished();
    assert.equal(await production.$eval('.qiita-home-panel h2',node=>node.textContent),catalogs[0].mapTitle);
    console.log('PASS: production note data is loaded on demand and reopens offline');assert.deepEqual(errors,[]);
  } finally {if(browser)await browser.close();await Promise.all([server,published].map(app=>new Promise(resolve=>app.close(resolve))));}
})().catch(error=>{console.error(error);process.exitCode=1;});
