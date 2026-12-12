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
 const page=await browser.newPage(),errors=[],requests=[];
 page.on('pageerror',e=>errors.push(String(e)));page.on('request',req=>{if(/\.(ogg|mp3|wav)$/.test(req.url()))requests.push(req.url());});
 const base=`http://127.0.0.1:${server.address().port}`;
 await page.evaluateOnNewDocument(()=>{if(!localStorage.getItem('workbooks-town:sound-v1'))localStorage.setItem('workbooks-town:sound-v1',JSON.stringify({enabled:false,bgm:.2,se:.4,ambient:.15}));});
 await page.setViewport({width:1200,height:900});
 await page.goto(base+'/27_town/src/index.html?debug=1&at=2026-12-12T12:00',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.workbooksTownAudioDebug&&!document.body.classList.contains('town-loading'));
 await page.waitForFunction(()=>!document.body.classList.contains('is-arriving'));
 await page.evaluate(()=>document.querySelectorAll('dialog[open]').forEach(d=>d.close()));
 const state=()=>page.evaluate(()=>window.workbooksTownAudioDebug.snapshot());
 assert.equal((await state()).settings.enabled,false);assert.equal(requests.length,0,'OFF must not load sound assets');
 await page.click('#settings-open');
 assert.equal(await page.$eval('.sound-settings legend',e=>e.textContent),'サウンド');
 assert.equal(await page.$eval('#sound-enabled',e=>e.textContent),'サウンド：オフ');
 assert.equal(await page.$eval('#sound-bgm-label',e=>e.textContent),'BGM音量');
 assert.equal(await page.$eval('#sound-se-label',e=>e.textContent),'効果音音量');
 await page.click('#sound-test');
 await page.waitForFunction(()=>document.querySelector('#sound-test-result').textContent.startsWith('確認音を再生しました'));
 await page.waitForFunction(()=>window.workbooksTownAudioDebug.snapshot().tracks.some(t=>t.name==='day'&&!t.paused&&t.time>0));
 assert.equal((await state()).settings.enabled,true);console.log('PASS: saved OFF silence and real BGM playback');
 await page.waitForFunction(()=>window.workbooksTownAudioDebug.signal()>.0001);
 assert.equal((await state()).context,'running');
 assert.equal(await page.$eval('#sound-enabled',e=>e.textContent),'サウンド：オン');
 console.log('PASS: Japanese labels and nonzero audio output through Web Audio');
 await page.evaluate(()=>{window.workbooksTownAudioDebug.updateSettings({bgm:.3,se:.5});window.sounds=[];const audio=window.workbooksTownAudioDebug,original=audio.effect;audio.effect=(name,options)=>{window.sounds.push(name);return original(name,options);};});
 await page.click('#settings-close');await page.click('#town-coins');await page.waitForSelector('#gacha[open]');
 await page.waitForFunction(()=>window.workbooksTownAudioDebug.snapshot().screen==='gacha');
 await page.click('.gacha-draw');await page.waitForSelector('.gacha-open-capsule:not([hidden])');
 assert.deepEqual(await page.evaluate(()=>window.sounds),['coin_insert','gacha_turn','capsule_drop']);
 await page.click('.gacha-open-capsule');await page.waitForFunction(()=>window.sounds.includes('item_get'));
 const sounds=await page.evaluate(()=>window.sounds);assert.deepEqual(sounds,['coin_insert','gacha_turn','capsule_drop','capsule_open','item_get']);
 await page.waitForSelector('.gacha-draw:not([disabled])');
 await page.evaluate(()=>{window.sounds=[];Math.random=()=>.999;});
 await page.click('.gacha-draw');await page.waitForSelector('.gacha-open-capsule:not([hidden])');
 assert(!(await page.evaluate(()=>window.sounds)).includes('rare_get'));
 await page.click('.gacha-open-capsule');await page.waitForFunction(()=>window.sounds.includes('rare_get'));
 assert.deepEqual(await page.evaluate(()=>window.sounds),['coin_insert','gacha_turn','capsule_drop','capsule_open','rare_get']);
 await page.waitForSelector('.gacha-draw:not([disabled])');
 await page.click('.gacha-head button');
 await page.waitForFunction(()=>window.workbooksTownAudioDebug.snapshot().screen==='street');
 await page.waitForFunction(()=>window.workbooksTownDebug.state().gacha.camera===null);
 const before=(await state()).tracks.find(t=>t.name==='day').time;
 await page.evaluate(()=>window.workbooksTownDebug.goTo(2));
 await new Promise(r=>setTimeout(r,700));assert((await state()).tracks.find(t=>t.name==='day').time>=before,'movement preserves playback');
 await page.evaluate(()=>window.workbooksTownAudioDebug.setPeriod('night'));
 await page.waitForFunction(()=>window.workbooksTownAudioDebug.snapshot().tracks.some(t=>t.name==='night'&&!t.paused));
 await new Promise(r=>setTimeout(r,1000));
 const fading=(await state()).tracks.find(t=>t.name==='night');assert(fading.level>0&&fading.level<fading.target*.6,'crossfade spans five seconds');
 await page.evaluate(()=>{document.querySelector('#bookshop').showModal();});
 await page.waitForFunction(()=>window.workbooksTownAudioDebug.snapshot().screen==='shop');assert.equal((await state()).tracks.find(t=>t.name==='night').target,.18);
 await page.evaluate(()=>document.querySelector('#bookshop').close());await page.waitForFunction(()=>window.workbooksTownAudioDebug.snapshot().screen==='street');
 const shopSounds=await page.evaluate(()=>window.sounds);assert(shopSounds.includes('shop_enter')&&shopSounds.includes('shop_exit'));
 await page.evaluate(()=>window.workbooksTownAudioDebug.setPeriod('deep'));
 await page.waitForFunction(()=>window.workbooksTownAudioDebug.snapshot().tracks.some(t=>t.name==='midnight'&&t.time>0));
 await page.waitForFunction(()=>Number.isFinite(window.workbooksTownAudioDebug.snapshot().tracks.find(t=>t.name==='midnight')?.duration));
 await page.evaluate(()=>window.workbooksTownAudioDebug.previewMidnightEnd());
 await page.waitForFunction(()=>window.workbooksTownAudioDebug.snapshot().silenceUntil>Date.now());
 const gap=(await state()).silenceUntil-Date.now();assert(gap>29000&&gap<=90000);
 await page.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'));});
 assert((await state()).tracks.every(t=>t.paused),'hidden tab pauses all music');
 await page.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,value:false});document.dispatchEvent(new Event('visibilitychange'));window.workbooksTownAudioDebug.setPeriod('day');});
 await page.waitForFunction(()=>window.workbooksTownAudioDebug.snapshot().tracks.some(t=>t.name==='day'&&!t.paused));
 await page.evaluate(()=>{window.workbooksTownAudioDebug.pause();});assert((await state()).tracks.every(t=>t.paused));
 await page.reload({waitUntil:'domcontentloaded'});await page.waitForFunction(()=>!!window.workbooksTownAudioDebug);
 assert.equal((await state()).settings.bgm,.3);assert.equal((await state()).settings.se,.5);
 await page.waitForFunction(()=>{const arrival=window.workbooksTownDebug?.state().arrival;return arrival&&(arrival.started||arrival.waitingForSound);});
 if(await page.evaluate(()=>window.workbooksTownDebug.state().arrival.waitingForSound))await page.click('#arrival-enter');
 await page.waitForSelector('#gacha[open]');
 await page.evaluate(()=>document.querySelectorAll('dialog[open]').forEach(d=>d.close()));
 await page.waitForFunction(()=>window.workbooksTownDebug.state().gacha.camera===null);
 await page.click('#settings-open');await page.click('#sound-enabled');assert.equal((await state()).settings.enabled,false);assert((await state()).tracks.every(t=>t.paused));
 await page.setViewport({width:390,height:844});await page.click('#sound-enabled');assert.equal((await state()).settings.enabled,true);assert(await page.$eval('.sound-settings',e=>e.getBoundingClientRect().right<=innerWidth));
 // A missing sound must report failure and allow a deliberate retry.
 await page.setCacheEnabled(false);await page.setRequestInterception(true);let missing=true;
 page.on('request',request=>missing&&request.url().endsWith('/coin_get.wav')?request.respond({status:404,body:''}):request.continue());
 await page.click('#sound-test');
 await page.waitForFunction(()=>document.querySelector('#sound-test-result').textContent.startsWith('確認音を再生できませんでした'));
 assert.equal(await page.$eval('#sound-test',e=>e.disabled),false);
 missing=false;await page.click('#sound-test');
 await page.waitForFunction(()=>document.querySelector('#sound-test-result').textContent.startsWith('確認音を再生しました'));
 assert.deepEqual(errors,[]);console.log('PASS: saved OFF silence/lazy loading, real BGM decoding/playback, synced gacha SE, exclusive rare sound, screen transitions, playback continuity, pause, persisted settings and gesture gating.');
 }finally{await browser?.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
