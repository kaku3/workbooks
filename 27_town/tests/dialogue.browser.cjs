const {resolveFile,isServable}=require('./support/paths.cjs');
const fs=require('fs'),http=require('http'),path=require('path'),os=require('os'),assert=require('node:assert/strict'),puppeteer=require('puppeteer');
const root=path.resolve(__dirname,'../../docs');
const mime={'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8','.css':'text/css','.json':'application/json','.png':'image/png','.ico':'image/x-icon'};
let failDialogue=false;
const server=http.createServer((request,response)=>{
  const url=new URL(request.url,'http://localhost'),file=resolveFile(root,decodeURIComponent(url.pathname).replace(/^\/workbooks\//,''));
  if(!isServable(file)){response.writeHead(403).end();return;}
  if(failDialogue&&file.endsWith('dialogue.json')){response.writeHead(503).end();return;}
  try{const target=fs.statSync(file).isDirectory()?path.join(file,'index.html'):file;
    response.setHeader('Content-Type',mime[path.extname(target)]||'application/octet-stream');fs.createReadStream(target).pipe(response);
  }catch{response.writeHead(404).end();}
});
(async()=>{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));let browser;
  try{
    browser=await puppeteer.launch({executablePath:process.env.TOWN_BROWSER||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,pipe:true,
      args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
    const page=await browser.newPage(),errors=[];page.on('pageerror',error=>errors.push(String(error)));
    const base=`http://127.0.0.1:${server.address().port}/workbooks/town/index.html`;
    const state=()=>page.evaluate(()=>window.workbooksTownDebug.state());
    async function open(at='2026-12-06T10:00'){
      await page.goto(base+'?debug=1&at='+at,{waitUntil:'domcontentloaded'});
      await page.waitForFunction(()=>window.workbooksTownDebug?.state().speech.loaded&&window.workbooksTownDebug.metrics.readyMs>0);
      await page.addStyleTag({content:'#town-time-controls,#town-metrics{visibility:hidden!important}'});
    }
    async function settle(){await page.waitForFunction(()=>Math.abs(window.workbooksTownDebug.state().position-12)<.01&&window.workbooksTownDebug.state().guide.speed===0&&!document.querySelector('#guide-talk').hidden,{timeout:20000});}
    for(const viewport of [{width:1440,height:900},{width:390,height:844,isMobile:true,hasTouch:true}]){
      await page.setViewport(viewport);await open();
      assert.equal((await state()).speech.visit,'first');
      assert.equal((await state()).speech.visible,true);
      assert((await state()).speech.text.length>0);
      assert.equal(await page.evaluate(()=>localStorage.getItem('workbooks-town:visit-v1')),null);
      assert.equal(await page.$eval('#guide-speech',node=>getComputedStyle(node).pointerEvents),'none');
      assert.equal(await page.$eval('#guide-talk',node=>node.getAttribute('aria-expanded')),'true');
      assert.equal(await page.$$eval('#guide-talk .talk-dot',nodes=>nodes.length),3);
      assert(await page.$eval('#guide-talk',node=>!!node.getAttribute('aria-label')));
      await page.screenshot({path:path.join(os.tmpdir(),`town-greeting-${viewport.width}.png`)});
      await page.click('[data-destination="WORKSHOP"]');
      await page.waitForFunction(()=>!window.workbooksTownDebug.state().speech.visible);await settle();
      await page.click('#guide-talk');assert.equal((await state()).speech.visible,true);
      const previous=(await state()).speech.line;
      await page.click('#guide-talk');assert.notEqual((await state()).speech.line,previous);
      const bounds=await page.$eval('#guide-speech',node=>{const rect=node.getBoundingClientRect();return {left:rect.left,right:rect.right,top:rect.top,bottom:rect.bottom};});
      assert(bounds.left>=0&&bounds.right<=viewport.width&&bounds.top>=0&&bounds.bottom<=viewport.height);
      await page.click('#all');await page.waitForFunction(()=>!window.workbooksTownDebug.state().speech.visible);
      await page.keyboard.press('Escape');
      await page.click('#guide-talk');await page.waitForFunction(()=>!window.workbooksTownDebug.state().speech.visible,{timeout:9000});
      assert.equal(await page.$eval('#guide-talk',node=>node.getAttribute('aria-expanded')),'false');
      const point=await page.evaluate(()=>window.workbooksTownDebug.projectGuide());await page.mouse.click(point.x,point.y);
      assert.equal((await state()).speech.visible,true);
      console.log('PASS:',viewport.width,'greeting, movement dismissal, repeat click, dialog, timeout, viewport bounds');
    }
    // Select an event line deterministically from the actual current weighted pool.
    await page.evaluate(()=>window.workbooksTownDebug.setTime('2026-12-06T10:00'));
    await page.waitForFunction(()=>window.workbooksTownDebug.state().calendar.decorations.active.length===2);
    await page.evaluate(async()=>{
      Math.random=()=>0;document.querySelector('#guide-talk').click();
      const {matchingLines,validateDialogue}=await import('./scripts/dialogue.js');
      const lines=validateDialogue(await fetch('./data/dialogue.json').then(response=>response.json()));
      const context={date:new Date('2026-12-06T10:00'),period:'day',visit:'first',events:['winter-lights','sunday-market'],news:false};
      const candidates=matchingLines(lines,context).filter(line=>line.id!==window.workbooksTownDebug.state().speech.line);
      const target=candidates.findIndex(line=>line.id==='market');
      const prefix=candidates.slice(0,target).reduce((sum,line)=>sum+line.weight,0),total=candidates.reduce((sum,line)=>sum+line.weight,0);
      Math.random=()=>(prefix+.5)/total;
    });
    await page.click('#guide-talk');assert.equal((await state()).speech.line,'market');
    await page.evaluate(()=>window.workbooksTownDebug.setTime('2026-12-06T12:00'));
    assert.equal((await state()).speech.visible,false);
    console.log('PASS: event conversation disappears immediately when its schedule ends');
    failDialogue=true;await open();assert((await state()).speech.line.startsWith('fallback-'));
    await page.click('#guide-talk');assert.equal((await state()).speech.visible,true);failDialogue=false;
    await page.evaluateOnNewDocument(()=>{Object.defineProperty(window,'localStorage',{get(){throw new Error('blocked');}});
      const original=matchMedia.bind(window);window.matchMedia=query=>{const value=original(query);if(query.includes('prefers-reduced-motion: reduce'))Object.defineProperty(value,'matches',{value:true});return value;};});
    await open();await page.click('#guide-talk');assert.equal((await state()).speech.visible,true);
    assert.equal((await state()).guide.speed,0);
    console.log('PASS: failed dialogue fetch, denied storage and reduced motion');
    const real=await browser.newPage();
    await real.goto(base,{waitUntil:'domcontentloaded'});
    await real.waitForFunction(()=>document.querySelector('#guide-talk'));
    const saved=await real.evaluate(()=>JSON.parse(localStorage.getItem('workbooks-town:visit-v1')));
    assert.equal(saved.version,1);assert(Math.abs(Date.now()-Date.parse(saved.lastVisit))<30000);
    await real.close();assert.deepEqual(errors,[]);
    console.log('PASS: production saves actual device visit only; no JavaScript errors');
  }finally{if(browser)await browser.close();server.closeAllConnections();server.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
