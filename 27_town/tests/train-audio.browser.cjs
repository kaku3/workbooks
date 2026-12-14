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
 const page=await browser.newPage(),errors=[],requests=[];page.on('pageerror',e=>errors.push(String(e)));
 page.on('request',request=>{if(request.url().endsWith('/train_roll.wav'))requests.push(request.url());});
 await page.evaluateOnNewDocument(()=>{if(!localStorage.getItem('workbooks-town:sound-v1'))localStorage.setItem('workbooks-town:sound-v1',JSON.stringify({enabled:false,bgm:.2,se:.4,ambient:.15}));});
 await page.setViewport({width:1280,height:900});
 const url=`http://127.0.0.1:${server.address().port}/27_town/src/index.html?debug=1&at=2026-12-13T12:00`;
 await page.goto(url,{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.workbooksTownDebug&&!document.body.classList.contains('town-loading'));
 await page.waitForSelector('#arrival-entry:not([hidden])');
 await page.$eval('#arrival-entry',entry=>Promise.all(entry.getAnimations().map(animation=>animation.finished)));
 await page.click('#arrival-enter');
 await page.waitForFunction(()=>!window.workbooksTownDebug.state().arrival.active);
 await page.waitForFunction(()=>document.querySelector('#guide-welcome[open] button:enabled'));
 await page.click('#guide-welcome button');
 assert.equal(requests.length,0,'sound OFF does not fetch the train audio');
 await page.click('#settings-open');assert.equal(await page.$('#arrival-preview'),null);assert(await page.$('#sound-ambient'));
 await page.click('#sound-test');await page.waitForFunction(()=>window.workbooksTownAudioDebug?.read().enabled);
 await page.evaluate(()=>window.workbooksTownAudioDebug.updateSettings({bgm:0,se:0,ambient:.5}));
 await page.reload({waitUntil:'domcontentloaded'});await page.waitForFunction(()=>{const arrival=window.workbooksTownDebug?.state().arrival;return arrival&&(arrival.started||arrival.waitingForSound);});
 if(await page.evaluate(()=>window.workbooksTownDebug.state().arrival.waitingForSound)){
   await page.$eval('#arrival-entry',entry=>Promise.all(entry.getAnimations().map(animation=>animation.finished)));
   await page.click('#arrival-enter');
 }
 await page.mouse.click(10,880);
 assert.equal(await page.evaluate(()=>window.workbooksTownDebug.state().arrival.active),true,'a tap unlocks sound without skipping arrival');
 await page.waitForFunction(()=>window.workbooksTownAudioDebug.snapshot().tracks.some(t=>t.name==='train'&&!t.paused&&t.time>0));
 await page.waitForFunction(()=>window.workbooksTownAudioDebug.signal()>.0001);
 await page.waitForFunction(()=>{const state=window.workbooksTownDebug.state(),track=window.workbooksTownAudioDebug.snapshot().tracks.find(t=>t.name==='train');return state.arrival.active&&state.arrival.elapsed>2.8&&track?.target===0&&track.paused;});
 assert.equal(await page.evaluate(()=>window.workbooksTownDebug.state().doors[0]),null);
 await page.waitForSelector('#gacha[open]');await page.evaluate(()=>document.querySelector('#gacha').close());
 await page.waitForFunction(()=>window.workbooksTownDebug.state().gacha.camera===null);
 await page.waitForFunction(()=>window.workbooksTownAudioDebug.snapshot().tracks.some(t=>t.name==='train'&&t.target>0&&!t.paused));
 await page.evaluate(()=>window.workbooksTownDebug.goTo(7));
 await page.waitForFunction(()=>window.workbooksTownDebug.state().position>83.9);
 await page.waitForFunction(()=>window.workbooksTownAudioDebug.snapshot().tracks.find(t=>t.name==='train')?.paused);
 await page.evaluate(()=>window.workbooksTownDebug.goTo(0));
 await page.waitForFunction(()=>window.workbooksTownAudioDebug.snapshot().tracks.some(t=>t.name==='train'&&t.target>0&&!t.paused));
 await page.evaluate(()=>window.workbooksTownAudioDebug.updateSettings({enabled:false}));
 assert((await page.evaluate(()=>window.workbooksTownAudioDebug.snapshot())).tracks.every(t=>t.paused));
 assert(requests.length>0);assert.deepEqual(errors,[]);
 console.log('PASS: open station, no replay control, ambient slider, lazy train recording, real audio signal, stop silence, departure, distance falloff and sound OFF');
 }finally{await browser?.close();server.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
