// Capture the actual code-native town scene as a 1200x630 social card.
const fs=require('node:fs/promises'),path=require('node:path'),assert=require('node:assert/strict'),puppeteer=require('puppeteer');
const {createServer}=require('./serve.cjs');
(async()=>{
 const server=createServer();await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));let browser;
 try{
  browser=await puppeteer.launch({executablePath:process.env.TOWN_BROWSER||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,pipe:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const page=await browser.newPage(),errors=[];page.on('pageerror',error=>errors.push(String(error)));
  // Inspect visible actors only in this capture session; production code is untouched.
  const engine=await fs.readFile(path.resolve(__dirname,'../src/scripts/engine.js'),'utf8');
  const captureEngine=engine.replace('const traffic = createTraffic(T, scene, resources, town);',`const traffic = createTraffic(T, scene, resources, town);
  window.__ogpActors=()=>traffic.actors.filter(actor=>{
    const point=actor.g.position.clone().project(camera);
    return actor.g.visible&&point.x>-.92&&point.x<.92&&point.y<.25&&point.y>-.92;
  }).reduce((counts,actor)=>{counts[actor.kind==='person'?'people':'vehicles']++;return counts;},{people:0,vehicles:0});`);
  await page.setRequestInterception(true);
  page.on('request',request=>request.url().split('?')[0].endsWith('/scripts/engine.js')?request.respond({status:200,contentType:'application/javascript',body:captureEngine}):request.continue());
  await page.setViewport({width:1200,height:630,deviceScaleFactor:1});
  await page._client.send('Emulation.setTimezoneOverride',{timezoneId:'Asia/Tokyo'});
  await page._client.send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
  await page.goto(`http://127.0.0.1:${server.address().port}/workbooks/town/?debug=1&at=2026-12-05T12:00:00%2B09:00`,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.workbooksTownDebug?.metrics.readyMs>0&&!document.body.classList.contains('town-loading'));
  // Between cafe and lab: the entrance instruction board is outside the frame.
  await page.evaluate(()=>window.workbooksTownDebug.goTo(2.5));
  await page.waitForFunction(()=>Math.abs(window.workbooksTownDebug.state().position-30)<.01);
  await page.addStyleTag({content:`body>*:not(canvas):not(#ogp-art){display:none!important}#ogp-art{position:fixed;inset:0;z-index:50;pointer-events:none;background:linear-gradient(180deg,#fbf8f0 0%,#fbf8f0f5 19%,#fbf8f0b0 31%,transparent 54%,transparent 87%,#fbf8f0b0 100%);color:#23334d;font-family:system-ui,sans-serif}#ogp-art .kicker{position:absolute;left:48px;top:30px;font-size:18px;letter-spacing:.12em;color:#4d6c5a}#ogp-art h1{position:absolute;left:44px;top:59px;margin:0;font-size:72px;font-weight:800;line-height:1.2;letter-spacing:.055em}#ogp-art p{position:absolute;left:48px;top:153px;margin:0;font-size:25px;font-weight:500;letter-spacing:.025em}#ogp-art small{position:absolute;left:48px;bottom:25px;padding:9px 16px;border:1px solid #b7c7b6;border-radius:999px;background:#fbf8f0ed;font-size:15px;letter-spacing:.04em;color:#355441}`});
  await page.evaluate(()=>{const overlay=document.createElement('div');overlay.id='ogp-art';overlay.innerHTML='<span class="kicker">エンジニアのためのお仕事問題集</span><h1>WORKBOOKS TOWN</h1><p style="white-space:nowrap">いつもと違う電車に乗ったら　見知らぬ街についた</p><small>kaku3.github.io/workbooks/town/</small>';document.body.append(overlay);});
  await page.evaluate(()=>document.fonts.ready);await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  const target=path.resolve(__dirname,'../src/assets/ogp.png');await fs.mkdir(path.dirname(target),{recursive:true});
  await page._client.send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'no-preference'}]});
  // Wait for real traffic, keeping the liveliest moment instead of the initial frame.
  let bestScore=-1,bestPopulation;
  for(let sample=0;sample<40;sample++){
    const population=await page.evaluate(()=>window.__ogpActors());
    const score=population.vehicles*4+population.people;
    if(score>bestScore){bestScore=score;bestPopulation=population;await page.screenshot({path:target});}
    if(population.vehicles>=3&&population.people>=4)break;
    await new Promise(resolve=>setTimeout(resolve,500));
  }
  assert.deepEqual(errors,[]);
  const bytes=await fs.readFile(target);assert.equal(bytes.readUInt32BE(16),1200);assert.equal(bytes.readUInt32BE(20),630);
  console.log(`Created ${target} (1200x630, ${bestPopulation.vehicles} vehicles / ${bestPopulation.people} people in frame). Run node 27_town/build.mjs to publish.`);
 }finally{if(browser)await browser.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);process.exitCode=1;});
