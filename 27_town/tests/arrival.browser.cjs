const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const http=require('node:http');
const puppeteer=require('puppeteer');
const {isServable}=require('./support/paths.cjs');
const root=path.resolve(__dirname,'../..');
const server=http.createServer((req,res)=>{
  const file=path.resolve(root,decodeURIComponent(new URL(req.url,'http://localhost').pathname).replace(/^\//,''));
  if(!isServable(file)){res.writeHead(403).end();return;}
  try{const target=fs.statSync(file).isDirectory()?path.join(file,'index.html'):file;
    res.setHeader('Content-Type',({'.html':'text/html; charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png'})[path.extname(target)]||'application/octet-stream');const size=fs.statSync(target).size,range=/^bytes=(\d+)-(\d*)$/.exec(req.headers.range||'');
    res.setHeader('Accept-Ranges','bytes');
    if(range){const start=Number(range[1]),end=range[2]?Math.min(size-1,Number(range[2])):size-1;res.statusCode=206;res.setHeader('Content-Range',`bytes ${start}-${end}/${size}`);res.setHeader('Content-Length',end-start+1);fs.createReadStream(target,{start,end}).pipe(res);}
    else{res.setHeader('Content-Length',size);fs.createReadStream(target).pipe(res);}
  }catch{res.writeHead(404).end();}
});


let browser;
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 try{
 browser=await puppeteer.launch({executablePath:process.env.TOWN_BROWSER||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,pipe:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(String(e)));
 const url=`http://127.0.0.1:${server.address().port}/27_town/src/index.html?debug=1&at=2026-12-13T12:00`;
 await page.evaluateOnNewDocument(()=>{if(!localStorage.getItem('workbooks-town:sound-v1'))localStorage.setItem('workbooks-town:sound-v1',JSON.stringify({enabled:false,bgm:.2,se:.4,ambient:.15}));});
 await page.setViewport({width:1280,height:900});await page.goto(url,{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.workbooksTownDebug?.state().arrival.started);
 await page.evaluate(()=>{
  window.arrivalFrames=[];window.arrivalSteps=[];
  const audio=window.workbooksTownAudioDebug,original=audio.effect;
  audio.effect=(name,options)=>{
   if(options?.group==='guide-steps')window.arrivalSteps.push({name,motion:window.workbooksTownDebug.state().guide.motion});
   return original(name,options);
  };
  function sample(){const state=window.workbooksTownDebug.state();window.arrivalFrames.push({active:state.arrival.active,motion:state.guide.motion});if(state.arrival.active)requestAnimationFrame(sample);}
  requestAnimationFrame(sample);
 });
 await page.waitForFunction(()=>window.workbooksTownDebug.state().arrival.title&&window.workbooksTownDebug.state().arrival.elapsed>2.2);
 let current=await page.evaluate(()=>window.workbooksTownDebug.state());
 assert.equal(current.doors[0],null,'station has an open passage, without a door');
 assert.equal(current.arrival.trainX,4.65);assert.equal(current.arrival.active,true);
 assert.equal(await page.$eval('#town-arrival h1',e=>e.textContent),'WORKBOOKS TOWN');
 assert.equal(await page.$eval('.arrival-title p',e=>e.textContent),'読む、整理する、組み立てて、伝える。');assert.equal(await page.$('#arrival-entry p'),null);assert.equal(await page.$('#town-arrival>button'),null);
 await page.screenshot({path:path.resolve(root,'artifacts/town-arrival.png')});
 await page.waitForFunction(()=>!window.workbooksTownDebug.state().arrival.active);
 assert(await page.evaluate(()=>window.arrivalFrames.some(frame=>frame.active&&frame.motion==='exit')),'guide visibly exits during arrival');
 assert(await page.evaluate(()=>window.arrivalSteps.some(step=>step.name.startsWith('footstep_')&&step.motion==='exit')),'arrival cues footsteps as the guide exits');
 assert.equal(await page.$('#town-arrival'),null);
 current=await page.evaluate(()=>window.workbooksTownDebug.state());assert.equal(current.guide.visible,true);assert.equal(current.entry,null);
 assert(!current.speech.text.includes('???'));
 await page.reload({waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.workbooksTownDebug?.state().arrival.started);
 assert.equal((await page.evaluate(()=>window.workbooksTownDebug.state())).arrival.active,true,'ordinary reload replays arrival despite a saved view');
 assert.equal(await page.$eval('#catalog',e=>e.open),false);
 await page.waitForSelector('#gacha[open]');
 assert.equal(await page.$('#town-arrival'),null,'gacha opens only after arrival');
 await page.reload({waitUntil:'domcontentloaded'});await page.waitForSelector('#town-arrival');
 await page.keyboard.press('Escape');assert.equal(await page.$('#town-arrival'),null,'welcome can be skipped by keyboard');
 await page.evaluate(()=>sessionStorage.clear());await page._client.send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
 await page.reload({waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.workbooksTownDebug?.metrics.readyMs>0);
 assert.equal((await page.evaluate(()=>window.workbooksTownDebug.state())).arrival.active,false,'reduced motion skips arrival');
 await page.waitForSelector('#gacha[open]');
 await page.evaluate(()=>document.querySelector('#gacha').close());
 await page.waitForFunction(()=>window.workbooksTownDebug.state().gacha.camera===null);
 await page.click('#settings-open');assert.equal(await page.$('#arrival-preview'),null);
 assert.deepEqual(errors,[]);console.log('PASS: open station passage, arrival on reload, revisit gacha, skip, reduced motion and removed replay button');
 }finally{await browser?.close();server.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
