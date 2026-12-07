const {resolveFile,isServable}=require('./support/paths.cjs');
const fs=require('fs'),http=require('http'),path=require('path'),assert=require('node:assert/strict'),puppeteer=require('puppeteer');
const root=path.resolve(__dirname,'../../docs');
const mime={'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8','.css':'text/css','.png':'image/png','.ico':'image/x-icon','.mp4':'video/mp4'};
const server=http.createServer((request,response)=>{
  const url=new URL(request.url,'http://localhost'),file=resolveFile(root,decodeURIComponent(url.pathname).replace(/^\/workbooks\//,''));
  if(!isServable(file)){response.writeHead(403).end();return;}
  try{const target=fs.statSync(file).isDirectory()?path.join(file,'index.html'):file;
    response.setHeader('Content-Type',mime[path.extname(target)]||'application/octet-stream');fs.createReadStream(target).pipe(response);
  }catch{response.writeHead(404).end();}
});
(async()=>{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));let browser;
  try{
    browser=await puppeteer.launch({executablePath:process.env.TOWN_BROWSER||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,pipe:true,
      args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
    const page=await browser.newPage(),errors=[];page.on('pageerror',error=>{errors.push(String(error));console.error(error);});
    const base=`http://127.0.0.1:${server.address().port}/workbooks/`;
    const state=()=>page.evaluate(()=>window.workbooksTownDebug.state());
    async function open(hour){
      await page.goto(base+'town/index.html?debug=1&at='+encodeURIComponent(`2026-12-01T${hour}`),{waitUntil:'domcontentloaded'});
      await page.waitForFunction(()=>window.workbooksTownDebug?.metrics.readyMs>0);
    }
    async function settle(position){await page.waitForFunction(position=>Math.abs(window.workbooksTownDebug.state().position-position)<.01&&
      !document.querySelector('#fixedPlate').classList.contains('is-travelling'),{timeout:20000},position);}
    await page.setViewport({width:1440,height:900});
    const samples=[];
    for(const [hour,period,label]of [['06:30','morning','朝'],['12:00','day','昼'],['17:30','evening','夕方'],['20:30','night','夜'],['03:00','deep','深夜']]){
      await open(hour);const current=await state();samples.push(current);
      assert.equal(current.lighting.id,period);assert.equal(current.time.source,'debug');
      assert.equal(await page.$eval('#town-time',time=>time.textContent),hour);
      assert.equal(await page.$eval('#town-period',period=>period.textContent),label);
      assert.equal(current.clocks.length,3);assert.equal(current.lighting.lights,2);
      const [hours,minutes]=hour.split(':').map(Number);
      for(const clock of current.clocks){
        assert.equal(clock.date,current.time.date);
        assert(Math.abs(clock.hour+(hours%12+minutes/60)*Math.PI/6)<1e-8);
        assert(Math.abs(clock.minute+minutes*Math.PI/30)<1e-8);
      }
      if(period==='night'||period==='deep'){
        assert(current.lighting.windowGlow>.8);assert(current.lighting.lampGlow>1.7);
        assert(current.traffic.lights.headlights>2);assert(current.traffic.lights.taillights>1);
        assert(current.traffic.lights.windows>.8);assert(current.traffic.lights.groundGlow>.2);
        assert(current.traffic.lights.glows>1);
      }
      else if(period==='day'){
        assert.equal(current.lighting.windowGlow,0);assert.equal(current.traffic.lights.headlights,0);
        assert.equal(current.traffic.lights.taillights,0);assert.equal(current.traffic.lights.windows,0);
        assert.equal(current.traffic.lights.glows,0);
      }
      console.log('PASS:',period,'clock faces, time label, lighting and bounded real-time lights');
    }
    assert(samples[4].population.cars<samples[1].population.cars);
    assert(samples[4].population.people<samples[1].population.people);
    assert(samples[3].guide.signGlow > samples[1].guide.signGlow + 1);
    assert(samples[4].guide.signGlow > samples[1].guide.signGlow + 1);

    // A runtime preview change interpolates rather than snapping the atmosphere.
    const transition=await page.evaluate(()=>{const before=window.workbooksTownDebug.state().lighting.night;
      const input=document.querySelector('#town-preview-time');input.value='2026-12-01T12:35';input.dispatchEvent(new Event('change'));
      return {before,after:window.workbooksTownDebug.state().lighting.night};});
    assert.equal(transition.before,transition.after);
    await page.waitForFunction(()=>window.workbooksTownDebug.state().lighting.night<.02);
    assert.equal(await page.$eval('#town-time',time=>time.textContent),'12:35');
    assert((await state()).clocks.every(clock=>Math.abs(clock.minute+35*Math.PI/30)<1e-8));
    assert.equal(await page.evaluate(()=>window.workbooksTownDebug.setTime('invalid')),false);

    for(const viewport of [{width:1440,height:900},{width:390,height:844,isMobile:true,hasTouch:true}]){
      await page.setViewport(viewport);await open('20:30');
      await page.click('[data-destination="STATION"]');await settle(0);
      assert((await state()).guide.instructionCorners.every(corner=>Math.abs(corner[0])<1&&Math.abs(corner[1])<1));
      await page.screenshot({path:path.join(require('os').tmpdir(),`workbooks-sign-night-${viewport.width}.png`)});
      assert.equal(await page.$$eval('[data-shop="PARK"] .product',products=>products.length),0);
      await page.click('[data-destination="PARK"]');await settle(48);
      assert.equal(await page.$eval('#fixedPlate',board=>getComputedStyle(board).visibility),'hidden');
      assert.equal(await page.$eval('#park-tools',tools=>tools.hidden),false);
      assert.equal(await page.$eval('#park-board',board=>board.open),false);
      // Preview controls are debug-only overlays; test the production canvas hit area.
      await page.addStyleTag({content:'#town-time-controls,#town-metrics{visibility:hidden!important}'});
      const point=await page.evaluate(()=>window.workbooksTownDebug.projectParkBoard());
      assert(point.x>0&&point.x<viewport.width&&point.y>0&&point.y<viewport.height);
      await page.mouse.click(point.x,point.y);
      assert.equal(await page.$eval('#park-board',board=>board.open),true);
      await page.click('#park-catalog-open');
      assert.equal(await page.$$eval('#catalogItems a.product',links=>links.length),11);
      await page.click('#catalogClose');
      await page.click('#park-board-open');await page.keyboard.press('Escape');
      assert.equal(await page.$eval('#park-board',board=>board.open),false);
      await page.addStyleTag({content:'#town-time-controls,#town-metrics{visibility:hidden!important}'});
      await page.screenshot({path:path.join(require('os').tmpdir(),`workbooks-park-night-${viewport.width}.png`)});
      await page.click('[data-destination="WORKSHOP"]');await settle(12);
      assert.equal(await page.$eval('#park-tools',tools=>tools.hidden),true);
      assert.equal(await page.$eval('#fixedPlate',board=>getComputedStyle(board).visibility),'visible');
      const board=await page.$eval('[data-shop="WORKSHOP"]',panel=>({background:getComputedStyle(panel).backgroundColor,
        text:getComputedStyle(panel.querySelector('h2')).color,overflow:panel.scrollWidth>panel.clientWidth+1}));
      assert(board.background.includes('0.92'));assert.equal(board.text,'rgb(36, 51, 77)');assert.equal(board.overflow,false);
      await page.click('#all');await page.click('#records-open');assert.equal(await page.$$eval('.record-card',cards=>cards.length),11);await page.click('#records-close');await page.click('#catalogClose');
      await page.screenshot({path:path.join(require('os').tmpdir(),`workbooks-workshop-night-${viewport.width}.png`)});
      console.log('PASS:',viewport.width,'park navigation, 3D bulletin board, keyboard access, workbook access and night readability');
    }

    // Production ignores the date query and does not expose preview controls.
    await page.goto(base+'town/index.html?at=2026-12-01T12:00',{waitUntil:'domcontentloaded'});
    await page.waitForSelector('#town-status[hidden]');
    assert.equal(await page.$('#town-time-controls'),null);
    assert.equal(await page.evaluate(()=>typeof window.workbooksTownDebug),'undefined');
    assert.equal(await page.$eval('#town-time',time=>time.textContent),await page.evaluate(()=>new Date().toLocaleTimeString('ja-JP',{hour:'2-digit',minute:'2-digit',hour12:false})));
    const reduced=await browser.newPage();
    await reduced.evaluateOnNewDocument(()=>{const original=matchMedia.bind(window);window.matchMedia=query=>{const result=original(query);
      if(query.includes('prefers-reduced-motion: reduce'))Object.defineProperty(result,'matches',{value:true});return result;};});
    await reduced.goto(base+'town/index.html?debug=1&at=2026-12-01T12:00',{waitUntil:'domcontentloaded'});
    await reduced.waitForFunction(()=>window.workbooksTownDebug?.metrics.readyMs>0);
    await reduced.evaluate(()=>window.workbooksTownDebug.setTime('2026-12-01T20:30'));
    await reduced.waitForFunction(()=>window.workbooksTownDebug.state().lighting.night===1);
    assert.equal(await reduced.$eval('#town-time',time=>time.textContent),'20:30');
    assert.deepEqual(errors,[]);
    console.log('PASS: runtime interpolation, production device time, debug isolation, and reduced-motion clock updates');
  }finally{if(browser)await browser.close();server.closeAllConnections();server.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
