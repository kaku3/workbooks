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


(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 try{
 for(const allowed of process.argv.includes('--allowed-only')?[true]:[false,true]){
  const browser=await puppeteer.launch({executablePath:process.env.TOWN_BROWSER||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,pipe:true,ignoreDefaultArgs:['--autoplay-policy=no-user-gesture-required'],args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-features=PreloadMediaEngagementData,MediaEngagementBypassAutoplayPolicies',`--autoplay-policy=${allowed?'no-user-gesture-required':'document-user-activation-required'}`]});
  try{
   const page=await browser.newPage(),errors=[];page.on('pageerror',error=>errors.push(String(error)));
   await page.bringToFront();
   await page.evaluateOnNewDocument(()=>localStorage.setItem('workbooks-town:sound-v1',JSON.stringify({enabled:true,bgm:.3,se:.4,ambient:.5})));
   if(!allowed)await page.evaluateOnNewDocument(()=>{let gesture=false;document.addEventListener('pointerdown',event=>{if(event.isTrusted)gesture=true;},true);const Native=window.AudioContext;window.AudioContext=class extends Native{constructor(...args){super(...args);super.suspend();}resume(){return gesture?super.resume():new Promise(()=>{});}};});
   await page.setViewport({width:1280,height:900});
   await page.goto(`http://127.0.0.1:${server.address().port}/27_town/src/index.html?debug=1&at=2026-12-13T12:00`,{waitUntil:'domcontentloaded'});
   await page.waitForFunction(()=>{const arrival=window.workbooksTownDebug?.state().arrival;return arrival&&(arrival.started||arrival.waitingForSound);});
   const initial=await page.evaluate(()=>window.workbooksTownDebug.state().arrival);
   if(!allowed){assert.equal(initial.waitingForSound,true);assert.equal(initial.elapsed,0);}
   else assert.equal(initial.started,true,'allowed autoplay starts the scene immediately');
   await page.evaluate(()=>{window.entryAudioFrames=[];function sample(){const scene=window.workbooksTownDebug.state(),audio=window.workbooksTownAudioDebug.snapshot();window.entryAudioFrames.push({elapsed:scene.arrival.elapsed,musicReady:audio.musicReady,train:audio.tracks.some(t=>t.name==='train'&&!t.paused&&t.time>0),music:audio.tracks.some(t=>t.name==='day'&&t.target>0)});if(scene.arrival.active)requestAnimationFrame(sample);}requestAnimationFrame(sample);});
   if(initial.waitingForSound)await page.click('#arrival-enter');
   await page.waitForFunction(()=>window.workbooksTownAudioDebug.snapshot().tracks.some(t=>t.name==='train'&&!t.paused&&t.time>0));
   await page.waitForFunction(()=>window.workbooksTownAudioDebug.signal()>.0001);
   await page.waitForFunction(()=>{const scene=window.workbooksTownDebug.state(),audio=window.workbooksTownAudioDebug.snapshot();return scene.arrival.arrived&&audio.tracks.some(t=>t.name==='day'&&!t.paused&&t.time>0);});
   await page.waitForFunction(()=>!window.workbooksTownDebug.state().arrival.active);
   const frames=await page.evaluate(()=>window.entryAudioFrames);
   assert(frames.some(f=>f.elapsed<2.2&&f.train),'train recording plays during approach');
   assert(frames.filter(f=>f.elapsed<2.2).every(f=>!f.musicReady&&!f.music),'music waits until the train stops');
   assert(frames.some(f=>f.elapsed>=2.2&&f.musicReady&&f.music),'town BGM starts at station arrival');
   assert.equal(await page.$eval('#gacha',e=>e.open),false,'music starts without opening or turning gacha');
   assert.deepEqual(errors,[]);console.log(`PASS: ${allowed?'allowed autoplay':'gesture required'}: train audio in entrance, music at station arrival, no gacha interaction`);
  }finally{await browser.close();}
 }
 }finally{server.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
