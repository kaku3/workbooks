const {resolveFile,isServable}=require('./support/paths.cjs');
const fs=require('fs'),http=require('http'),path=require('path'),os=require('os'),assert=require('node:assert/strict'),puppeteer=require('puppeteer');
const root=path.resolve(__dirname,'../../docs');
const mime={'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8','.css':'text/css','.json':'application/json','.png':'image/png','.ico':'image/x-icon'};
const server=http.createServer((request,response)=>{
  const file=resolveFile(root,new URL(request.url,'http://localhost').pathname.replace(/^\/workbooks\//,''));
  if(!isServable(file)){response.writeHead(403).end();return;}
  try{const target=fs.statSync(file).isDirectory()?path.join(file,'index.html'):file;response.setHeader('Content-Type',mime[path.extname(target)]||'application/octet-stream');fs.createReadStream(target).pipe(response);}catch{response.writeHead(404).end();}
});
(async()=>{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));let browser;
  try{
    browser=await puppeteer.launch({executablePath:process.env.TOWN_BROWSER||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,pipe:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
    const page=await browser.newPage(),errors=[];page.on('pageerror',error=>errors.push(String(error)));
    const base=`http://127.0.0.1:${server.address().port}/workbooks/town/index.html?debug=1&at=2027-01-04T11:59`;
    const state=()=>page.evaluate(()=>window.workbooksTownDebug.state());
    async function preview(date){await page.evaluate(date=>window.workbooksTownDebug.setTime(date),date);
      await page.waitForFunction(date=>window.workbooksTownDebug.state().time.date===new Date(date).toISOString(),{},date);
      await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))));}
    for(const width of [1440,390]){
      await page.setViewport({width,height:900});await page.goto(base,{waitUntil:'domcontentloaded'});
      await page.waitForFunction(()=>window.workbooksTownDebug?.metrics.readyMs>0);
      await page.addStyleTag({content:'#town-time-controls,#town-metrics{visibility:hidden!important}'});
      assert.equal((await state()).population.buses,1);
      const bus=(await state()).traffic.vehicles.find(vehicle=>vehicle.type==='bus');assert.equal(bus.halfLength,2.35);
      await page.waitForFunction(x=>Math.abs(window.workbooksTownDebug.state().traffic.vehicles.find(vehicle=>vehicle.type==='bus').x-x)>.05,{},bus.x);
      await page.screenshot({path:path.join(os.tmpdir(),`town-bus-${width}.png`)});
      await page.click('[data-destination="CAFE"]');await page.waitForFunction(()=>Math.abs(window.workbooksTownDebug.state().position-24)<.01);
      assert.equal((await state()).streetLife.terrace.people,2);
      await page.waitForFunction(()=>window.workbooksTownDebug.state().streetLife.terrace.lifts.some(lift=>lift>.1));
      await page.screenshot({path:path.join(os.tmpdir(),`town-coffee-cat-${width}.png`)});
      const cat=(await state()).streetLife.cat;
      await page.waitForFunction(z=>Math.abs(window.workbooksTownDebug.state().streetLife.cat.z-z)>.01,{},cat.z);
      assert((await state()).streetLife.cat.z>=-4.4&&(await state()).streetLife.cat.z<=2.351);
      await preview('2027-01-04T19:00');assert.equal((await state()).streetLife.terrace.people,0);
      await preview('2027-01-04T11:59');assert.equal((await state()).streetLife.terrace.people,2);
      await page.click('[data-destination="PARK"]');await page.waitForFunction(()=>Math.abs(window.workbooksTownDebug.state().position-48)<.01);
      assert((await state()).parks.every(park=>park.lunch===0&&park.seated===2));
      await preview('2027-01-04T12:00');assert((await state()).parks.every(park=>park.lunch===2&&park.seated===2));
      assert.equal((await state()).guide.wardrobe,'winter');assert.equal((await state()).guide.scarf,true);
      await page.screenshot({path:path.join(os.tmpdir(),`town-park-lunch-${width}.png`)});
      await preview('2027-01-04T14:00');assert((await state()).parks.every(park=>park.lunch===0));
      await preview('2027-01-04T22:00');assert((await state()).parks.every(park=>park.seated===0&&park.lunch===0&&!park.walking));
      await page.screenshot({path:path.join(os.tmpdir(),`town-park-quiet-${width}.png`)});
      for(const [date,season] of [['2027-04-05T12:00','spring'],['2027-07-05T12:00','summer'],['2027-10-05T12:00','autumn']]){
        await preview(date);assert.equal((await state()).guide.wardrobe,season);assert.equal((await state()).guide.scarf,false);
      }
      const materials=(await state()).guide.outfitMaterials;
      for(let i=0;i<3;i++){await preview('2027-07-05T12:00');await preview('2027-10-05T22:00');}
      assert.deepEqual((await state()).guide.outfitMaterials,materials);
      await page.click('[data-destination="BOOKS"]');await page.waitForFunction(()=>Math.abs(window.workbooksTownDebug.state().position-84)<.01);
      await page.screenshot({path:path.join(os.tmpdir(),`town-right-crossing-${width}.png`)});
      assert.equal((await state()).lighting.lights,2);
      console.log('PASS:',width,'lunch, quiet hours, seasonal wardrobe, reused materials and unchanged lights');
      console.log('PASS:',width,'moving bus, coffee drinkers, alley cat patrol and terrace schedule');
    }
    const reduced=await browser.newPage();reduced.on('pageerror',error=>errors.push(String(error)));
    await reduced.evaluateOnNewDocument(()=>{const original=matchMedia.bind(window);window.matchMedia=query=>{const value=original(query);if(query.includes('prefers-reduced-motion: reduce'))Object.defineProperty(value,'matches',{value:true});return value;};});
    await reduced.goto(base,{waitUntil:'domcontentloaded'});await reduced.waitForFunction(()=>window.workbooksTownDebug?.metrics.readyMs>0);
    await reduced.evaluate(()=>window.workbooksTownDebug.setTime('2027-07-05T12:00'));
    await reduced.waitForFunction(()=>window.workbooksTownDebug.state().parks.every(park=>park.lunch===2));
    assert.equal(await reduced.evaluate(()=>window.workbooksTownDebug.state().guide.wardrobe),'summer');
    const frozen=await reduced.evaluate(()=>window.workbooksTownDebug.state().streetLife);
    await reduced.evaluate(()=>window.workbooksTownDebug.setTime('2027-07-05T12:01'));
    await reduced.waitForFunction(()=>window.workbooksTownDebug.state().time.date===new Date('2027-07-05T12:01').toISOString());
    assert.deepEqual(await reduced.evaluate(()=>window.workbooksTownDebug.state().streetLife),frozen);
    const device=await browser.newPage();device.on('pageerror',error=>errors.push(String(error)));
    await device.evaluateOnNewDocument(()=>{
      const OriginalDate=Date;window.lifeTestDate='2027-07-05T11:59:00';
      window.Date=class extends OriginalDate{constructor(...args){super(...(args.length?args:[window.lifeTestDate]));}static now(){return new OriginalDate(window.lifeTestDate).getTime();}};
    });
    await device.goto(base.split('&at=')[0],{waitUntil:'domcontentloaded'});await device.waitForFunction(()=>window.workbooksTownDebug?.metrics.readyMs>0);
    await device.click('[data-destination="PARK"]');await device.waitForFunction(()=>Math.abs(window.workbooksTownDebug.state().position-48)<.01);
    await device.evaluate(()=>{window.lifeTestDate='2027-07-05T12:00:00';});
    await device.waitForFunction(()=>window.workbooksTownDebug.state().parks.find(park=>park.id==='town-square').requested.lunch);
    assert.equal(await device.evaluate(()=>window.workbooksTownDebug.state().parks.find(park=>park.id==='town-square').lunch),0);
    await device.click('[data-destination="BOOKS"]');
    await device.waitForFunction(()=>window.workbooksTownDebug.state().parks.find(park=>park.id==='town-square').lunch===2);
    await device.close();
    assert.deepEqual(errors,[]);console.log('PASS: reduced-motion life preview, no JavaScript errors');
    console.log('PASS: real-clock population changes wait until the park leaves the camera');
  }finally{if(browser)await browser.close();server.closeAllConnections();server.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
