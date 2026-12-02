const {resolveFile,isServable}=require('./support/paths.cjs');
const fs=require('fs'),http=require('http'),path=require('path'),os=require('os'),assert=require('node:assert/strict'),puppeteer=require('puppeteer');
const root=path.resolve(__dirname,'../../docs');
const source=JSON.parse(fs.readFileSync(resolveFile(root,'town/data/events.json'),'utf8'));
const mime={'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8','.css':'text/css','.json':'application/json','.png':'image/png','.ico':'image/x-icon'};
let responseMode='normal',delayWinter=false;
const server=http.createServer((request,response)=>{
  const url=new URL(request.url,'http://localhost'),file=resolveFile(root,decodeURIComponent(url.pathname).replace(/^\/workbooks\//,''));
  if(!isServable(file)){response.writeHead(403).end();return;}
  if(file.endsWith('events.json')){
    if(responseMode==='error'){response.writeHead(503).end();return;}
    if(responseMode==='invalid'){response.setHeader('Content-Type','application/json');response.end('{bad');return;}
    if(responseMode==='news'){
      response.setHeader('Content-Type','application/json');response.end(JSON.stringify({...source,updates:[
        {id:'fixture-past',title:'Published fixture',description:'Test only',date:'2026-12-01',kind:'release',workbook:'design-layer-drill'},
        {id:'fixture-future',title:'Future fixture',description:'Test only',date:'2026-12-03',kind:'update',workbook:'unknown'}]}));return;
    }
  }
  try{const target=fs.statSync(file).isDirectory()?path.join(file,'index.html'):file;
    const send=()=>{response.setHeader('Content-Type',mime[path.extname(target)]||'application/octet-stream');fs.createReadStream(target).pipe(response);};
    if(delayWinter&&file.endsWith('winter-tree.js'))setTimeout(send,1800);else send();
  }catch{response.writeHead(404).end();}
});
(async()=>{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));let browser;
  try{
    browser=await puppeteer.launch({executablePath:process.env.TOWN_BROWSER||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,pipe:true,
      args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
    const page=await browser.newPage(),errors=[],imports=[];
    page.on('pageerror',error=>errors.push(String(error)));page.on('request',request=>{if(request.url().includes('/event-models/'))imports.push(request.url());});
    const base=`http://127.0.0.1:${server.address().port}/workbooks/town/index.html?debug=1&at=`;
    const state=()=>page.evaluate(()=>window.workbooksTownDebug.state());
    async function open(date){await page.goto(base+date,{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.workbooksTownDebug?.metrics.readyMs>0&&window.workbooksTownDebug.state().calendar.status==='ready');}
    async function preview(date,expected){await page.evaluate(date=>window.workbooksTownDebug.setTime(date),date);
      await page.waitForFunction(expected=>{const decor=window.workbooksTownDebug.state().calendar.decorations;return decor.pending.length===0&&JSON.stringify(decor.active.map(id=>id.split(':')[0]).sort())===JSON.stringify(expected);},{timeout:15000},expected.slice().sort());
      await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))));}
    await page.setViewport({width:1440,height:900});
    await open('2026-07-01T12:00');assert.equal(imports.length,0);
    assert.deepEqual((await state()).calendar.active,[]);
    await preview('2026-12-01T20:30',['winter-lights']);
    await page.click('[data-destination="PARK"]');
    await page.waitForFunction(()=>Math.abs(window.workbooksTownDebug.state().position-48)<.01);
    await page.click('#park-board-open');await page.waitForSelector('#park-board[open]');
    assert((await page.$eval('#calendar-active',node=>node.textContent)).includes('冬の灯り'));
    assert.equal(await page.$$('#calendar-grid .calendar-day').then(nodes=>nodes.length),31);
    await page.click('#calendar-next');assert((await page.$eval('#calendar-month',node=>node.textContent)).includes('2027年1月'));
    await page.click('#calendar-prev');await page.click('[data-date="2026-12-06"]');
    assert((await page.$eval('#calendar-selection',node=>node.textContent)).includes('日曜の小さな市'));
    await page.keyboard.press('ArrowRight');assert.equal(await page.evaluate(()=>document.activeElement.dataset.date),'2026-12-07');
    assert(Math.abs((await state()).position-48)<.01);
    await page.click('#calendar-today');assert.equal(await page.evaluate(()=>document.activeElement.dataset.date),'2026-12-01');
    assert((await page.$eval('#calendar-updates',node=>node.textContent)).includes('現在、教材のお知らせはありません'));
    await page.screenshot({path:path.join(os.tmpdir(),'town-calendar-desktop.png')});
    await page.click('#park-board-close');
    await preview('2026-12-06T09:00',['winter-lights','sunday-market']);
    await preview('2026-12-06T12:00',['winter-lights']);
    await preview('2027-01-03T15:00',['new-year']);
    await preview('2027-04-04T10:00',['spring-blossoms','sunday-market']);
    await page.screenshot({path:path.join(os.tmpdir(),'town-spring-market.png')});
    await preview('2027-04-21T15:00',[]);
    await preview('2027-11-15T15:00',['autumn-colors']);
    await page.screenshot({path:path.join(os.tmpdir(),'town-autumn.png')});
    await preview('2027-01-08T15:00',[]);
    const before=(await state()).calendar.decorations;
    const resourcesBefore=(await state()).resources;
    for(let i=0;i<3;i++){await preview('2026-12-01T20:30',['winter-lights']);await preview('2027-01-08T15:00',[]);}
    const after=(await state()).calendar.decorations;
    assert.equal(after.built-before.built,3);assert.equal(after.disposed-before.disposed,3);
    assert.equal(after.built,after.disposed);
    assert.deepEqual((await state()).resources,resourcesBefore);
    console.log('PASS: local dates, annual/weekly decorations, calendar keyboard and resource disposal');
    await page.setViewport({width:390,height:844,isMobile:true,hasTouch:true});
    await page.waitForFunction(()=>window.workbooksTownDebug?.metrics.readyMs>0);
    await page.click('[data-destination="PARK"]');
    await page.waitForFunction(()=>Math.abs(window.workbooksTownDebug.state().position-48)<.01&&!document.querySelector('#park-tools').hidden);
    await preview('2026-12-01T20:30',['winter-lights']);await page.click('#park-board-open');
    assert.equal(await page.$eval('#park-board',node=>node.scrollWidth<=node.clientWidth+1),true);
    assert.equal(await page.$eval('#calendar-grid',node=>node.getBoundingClientRect().width<=innerWidth),true);
    await page.screenshot({path:path.join(os.tmpdir(),'town-calendar-mobile.png')});
    await page.keyboard.press('Escape');assert.equal(await page.$eval('#park-board',node=>node.open),false);
    assert.equal(await page.evaluate(()=>document.activeElement.id),'park-board-open');
    console.log('PASS: mobile calendar width, native dialog dismissal and focus return');
    responseMode='news';await page.evaluate(()=>window.workbooksTownDebug.reloadCalendar());await page.click('#park-board-open');
    assert((await page.$eval('#calendar-updates',node=>node.textContent)).includes('教材の更新予定'));
    const links=await page.$$eval('#calendar-updates a',nodes=>nodes.map(node=>node.href));
    assert.equal(links.length,1);assert(links[0].endsWith('/workbooks/design-layer-drill/'));
    responseMode='error';await page.evaluate(()=>window.workbooksTownDebug.reloadCalendar());
    assert((await page.$eval('#calendar-status',node=>node.textContent)).includes('読み込めませんでした'));
    assert.equal(await page.$eval('#calendar-retry',node=>node.hidden),false);
    responseMode='invalid';await page.click('#calendar-retry');await page.waitForFunction(()=>window.workbooksTownDebug.state().calendar.status==='error');
    responseMode='normal';await page.click('#calendar-retry');await page.waitForFunction(()=>window.workbooksTownDebug.state().calendar.status==='ready');
    await page.click('#park-catalog-open');assert.equal(await page.$eval('#catalog',node=>node.open),true);
    console.log('PASS: dated workbook news, deep-path links, failed/invalid data and retry');
    // Pending imports must never mount a model after its date has ended.
    delayWinter=true;const race=await browser.newPage();
    await race.goto(base+'2026-12-01T20:30',{waitUntil:'domcontentloaded'});
    await race.waitForFunction(()=>window.workbooksTownDebug?.state().calendar.decorations.pending.length===1);
    await race.evaluate(()=>window.workbooksTownDebug.setTime('2027-01-03T15:00'));
    await race.waitForFunction(()=>window.workbooksTownDebug.state().calendar.decorations.active[0]==='new-year:new-year');
    await new Promise(resolve=>setTimeout(resolve,2100));
    const raceState=await race.evaluate(()=>window.workbooksTownDebug.state().calendar.decorations);
    assert.deepEqual(raceState.active,['new-year:new-year']);assert.equal(raceState.built,1);await race.close();delayWinter=false;
    console.log('PASS: stale asynchronous models are cancelled before allocation');
    const broken=await browser.newPage();broken.on('pageerror',error=>errors.push(String(error)));
    await broken.setRequestInterception(true);broken.on('request',request=>request.url().endsWith('/event-models/new-year.js')?request.abort():request.continue());
    await broken.goto(base+'2027-01-03T15:00',{waitUntil:'domcontentloaded'});
    await broken.waitForFunction(()=>window.workbooksTownDebug?.state().calendar.decorations.failed.length===1);
    assert((await broken.$eval('#calendar-status',node=>node.textContent)).includes('飾りを読み込めませんでした'));
    assert((await broken.$eval('#calendar-active',node=>node.textContent)).includes('まちのお正月'));await broken.close();
    const fallback=await browser.newPage();fallback.on('pageerror',error=>errors.push(String(error)));
    await fallback.evaluateOnNewDocument(()=>{const original=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(type,...args){
      return type.includes('webgl')?null:original.call(this,type,...args);};});
    await fallback.goto(base+'2026-12-01T20:30',{waitUntil:'domcontentloaded'});
    await fallback.waitForFunction(()=>document.body.classList.contains('town-unavailable'));
    await fallback.click('#park-board-open');await fallback.waitForFunction(()=>document.querySelector('#calendar-active').textContent.includes('冬の灯り'));
    assert.equal(await fallback.$eval('#park-board',node=>node.open),true);await fallback.close();
    console.log('PASS: failed model keeps calendar usable; calendar works without WebGL');
    await page.evaluateOnNewDocument(()=>{const original=matchMedia.bind(window);window.matchMedia=query=>{const result=original(query);
      if(query.includes('prefers-reduced-motion: reduce'))Object.defineProperty(result,'matches',{value:true});return result;};});
    await open('2026-07-01T12:00');await preview('2026-12-01T20:30',['winter-lights']);
    assert.equal((await state()).lighting.lights,2);
    assert.deepEqual(errors,[]);console.log('PASS: reduced motion, unchanged light count, no JavaScript errors');
  }finally{if(browser)await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);process.exitCode=1;});
