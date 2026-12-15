const assert=require('node:assert/strict'),path=require('node:path'),os=require('node:os');
const puppeteer=require('puppeteer');
const {createServer}=require('../tools/serve.cjs');
(async()=>{
 const server=createServer();await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));let browser;
 try{
  browser=await puppeteer.launch({executablePath:process.env.TOWN_BROWSER||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,pipe:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const page=await browser.newPage(),errors=[];let articleRequests=0;
  page.on('pageerror',error=>errors.push(String(error)));
  page.on('request',request=>{if(/\/data\/(?:note-m[a-f0-9]+|qiita-education)\.json$/.test(request.url()))articleRequests++;});
  await page._client.send('Network.setBypassServiceWorker',{bypass:true});
  await page._client.send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
  const base=`http://127.0.0.1:${server.address().port}/workbooks/town/?debug=1&from=design-layer-drill`;
  const atBooks=async()=>{
   await page.goto(base,{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.workbooksTownDebug?.metrics.readyMs>0&&!document.body.classList.contains('is-entering'));
   await page.addStyleTag({content:'#town-time-controls,#town-metrics{display:none!important}'});
   if(await page.$eval('#map-open',node=>getComputedStyle(node).display!=='none'&&node.getAttribute('aria-expanded')==='false'))await page.click('#map-open');
   await page.click('[data-destination="BOOKS"]');await page.waitForFunction(()=>Math.abs(window.workbooksTownDebug.state().position-84)<.01&&!document.querySelector('#fixedPlate').classList.contains('is-travelling'));
  };
  for(const width of [320,390,1440]){
   await page.setViewport({width,height:844});articleRequests=0;await atBooks();
   assert.equal(await page.$$eval('[data-shop="BOOKS"] .booktile',nodes=>nodes.length),0);
   assert.equal(await page.$$eval('[data-shop="BOOKS"] .bookshop-entry',nodes=>nodes.length),1);
   assert.equal(await page.$$eval('#catalogItems .bookshop-entry',nodes=>nodes.length),1);
   assert.equal(await page.$$eval('#catalogItems .booktile',nodes=>nodes.length),0);
   const exterior=await page.$eval('[data-shop="BOOKS"]',node=>({height:node.clientHeight,scroll:node.scrollHeight,width:node.clientWidth,scrollWidth:node.scrollWidth}));
   assert(exterior.scroll<=exterior.height+1);assert(exterior.scrollWidth<=exterior.width+1);
   const heights=await page.evaluate(()=>[document.querySelector('[data-shop="BOOKS"] .bookshop-entry'),document.querySelector('[data-shop="OFFICE"] .real-thumb')].map(node=>node.getBoundingClientRect().height));
   assert(Math.abs(heights[0]-heights[1])<2,'entrance button height matches the other thumbnails');
   await page.screenshot({path:path.join(os.tmpdir(),`town-bookshop-entrance-${width}.png`)});
   await page.click('[data-shop="BOOKS"] .bookshop-entry');await page.waitForFunction(()=>document.querySelector('#bookshop').open);
   assert.equal(articleRequests,0,'entering the shop does not fetch article catalogs');
   const expected=await page.evaluate(()=>window.workbooksContent.readings.map(book=>book.id));
   assert.equal(await page.$eval('#bookshopGrid',node=>node.firstElementChild.id),'job-shop-atlas');
   assert.deepEqual(await page.$$eval('.bookshop-card[data-book-id]',nodes=>nodes.map(node=>node.dataset.bookId)),expected);
   assert.deepEqual(await page.$$eval('.bookshop-card[data-book-id]',nodes=>nodes.map(node=>node.getAttribute('aria-label'))),await page.evaluate(()=>window.workbooksContent.readings.map(book=>book.title)));
   const titleOverflow=await page.$$eval('.bookshop-label strong span,.mini-cover b>span',nodes=>nodes.filter(node=>node.scrollWidth>node.clientWidth+1).map(node=>node.textContent));
   assert.deepEqual(titleOverflow,[],'title phrases must fit without clipping or single-character wrapping');
   assert.equal(await page.$eval('#bookshopGrid',node=>node.scrollWidth<=node.clientWidth+1),true);
   const rectangles=await page.$$eval('.bookshop-card',nodes=>nodes.map(node=>{const r=node.getBoundingClientRect();return {x:r.x,y:r.y,right:r.right,bottom:r.bottom};}));
   for(let a=0;a<rectangles.length;a++)for(let b=a+1;b<rectangles.length;b++){
    const x=rectangles[a],y=rectangles[b];assert(!(x.x<y.right&&y.x<x.right&&x.y<y.bottom&&y.y<x.bottom),'book cards must not overlap');
   }
   assert.equal(await page.$eval('#bookshopGrid',node=>getComputedStyle(node).gridTemplateColumns.split(' ').length),width<=600?2:3);
   await page.screenshot({path:path.join(os.tmpdir(),`town-bookshop-interior-${width}.png`)});
   const scroll=await page.$eval('#bookshopGrid',node=>{node.scrollTop=node.scrollHeight;return node.scrollTop;});
   await page.click('.bookshop-card:last-child');await page.waitForSelector('.qiita-map');
   assert.equal(await page.$eval('#bookshop',node=>node.open),false);assert.equal(articleRequests,1);
   await page.click('#book-menu');await page.keyboard.press('Escape');assert.equal(await page.$eval('#book',node=>node.open),true);
   await page.keyboard.press('Escape');await page.waitForFunction(()=>document.querySelector('#bookshop').open);
   assert.equal(await page.evaluate(()=>document.activeElement.dataset.bookId),expected.at(-1));
   assert(Math.abs(await page.$eval('#bookshopGrid',node=>node.scrollTop)-scroll)<2,'return to same shelf position');
   await page.click('#bookshop-exit');assert.equal(await page.$eval('#bookshop',node=>node.open),false);
   assert.equal(await page.$$eval('dialog[open]',nodes=>nodes.length),0);
   console.log(`PASS ${width}: entrance only outside, ${expected.length} nonoverlapping books inside, lazy data, drawer/book/shop return path`);
  }
  await page._client.send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'no-preference'}]});
  await atBooks();
  await page.evaluate(()=>{window.bookshopEntryTrace=[];const sample=()=>{const entry=window.workbooksTownDebug.state().entry;if(entry)window.bookshopEntryTrace.push({index:entry.index,phase:entry.phase});if(!document.querySelector('#bookshop').open)requestAnimationFrame(sample);};requestAnimationFrame(sample);});
  await page.click('[data-shop="BOOKS"] .bookshop-entry');await page.waitForFunction(()=>document.querySelector('#bookshop').open,{timeout:45000});
  const trace=await page.evaluate(()=>window.bookshopEntryTrace);
  assert(trace.some(frame=>frame.index===7&&frame.phase==='zoom'));assert(trace.some(frame=>frame.phase==='fade'));
  assert.equal(await page.$eval('#book',node=>node.open),false);
  assert.equal(await page.evaluate(()=>window.workbooksTownDebug.state().entry),null);
  await page.click('.bookshop-card[data-book-id]');
  assert.equal(await page.$eval('#shut',node=>node.getAttribute('aria-label')),'本棚へ戻る');
  await page.waitForSelector('.book-opening');
  await page.waitForSelector('.book-opening',{hidden:true});
  await page.click('#shut');await page.waitForFunction(()=>document.querySelector('#bookshop').open);
  console.log('PASS: normal-motion entrance zoom opens the shelf before any book');assert.deepEqual(errors,[]);
 }finally{if(browser)await browser.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);process.exitCode=1;});
