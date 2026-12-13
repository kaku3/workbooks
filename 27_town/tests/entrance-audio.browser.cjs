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
 const page=await browser.newPage(),errors=[];page.on('pageerror',error=>errors.push(String(error)));
 await page.evaluateOnNewDocument(()=>{if(!localStorage.getItem('workbooks-town:sound-v1'))localStorage.setItem('workbooks-town:sound-v1',JSON.stringify({enabled:false,bgm:.2,se:.4,ambient:.15}));});
 await page.setViewport({width:1440,height:900});
 await page.goto(`http://127.0.0.1:${server.address().port}/27_town/src/index.html?debug=1&at=2026-12-13T12:00`,{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.workbooksTownDebug&&!document.body.classList.contains('town-loading'));
 await page.keyboard.press('Escape');
 await page.click('#settings-open');await page.click('#sound-test');
 await page.waitForFunction(()=>window.workbooksTownAudioDebug?.read().enabled);
 await page.evaluate(()=>window.workbooksTownAudioDebug.updateSettings({bgm:0,se:.6,ambient:0}));
 await page.click('#settings-close');
 await page.evaluate(()=>{
  const audio=window.workbooksTownAudioDebug,original=audio.effect;
  window.foley=[];window.foleyPlayed=[];window.foleySignal=0;window.guideSteps=[];
  audio.effect=(name,options)=>{
   const state=window.workbooksTownDebug.state(),result=original(name,options);
   if(options?.group==='guide-steps')result.then(played=>window.guideSteps.push({name,played,motion:state.guide.motion}));
   if(options?.group?.startsWith('entrance-')){
    window.foley.push({name,phase:state.entry?.phase,progress:state.guide.entryProgress});
    result.then(played=>window.foleyPlayed.push({name,played}));
   }
   return result;
  };
  function sample(){if(window.workbooksTownDebug.state().entry)window.foleySignal=Math.max(window.foleySignal,audio.signal());requestAnimationFrame(sample);}requestAnimationFrame(sample);
  window.workbooksTownDebug.goTo(7);
 });
 await page.waitForFunction(()=>{const state=window.workbooksTownDebug.state();return state.position>83.99&&state.guide.motion==='idle';});
 const street=await page.evaluate(()=>window.guideSteps);
 assert(street.length>=2&&street.every(step=>step.played&&['walk','dash'].includes(step.motion)));
 assert.deepEqual(street.slice(0,2).map(step=>step.name).sort(),['footstep_a','footstep_b']);
 await new Promise(resolve=>setTimeout(resolve,450));
 assert.equal(await page.evaluate(()=>window.guideSteps.length),street.length,'the guide stops making footsteps while idle');
 const selector='#fixedPlate [data-shop="BOOKS"] .bookshop-entry';
 await page.click(selector);await page.waitForSelector('#bookshop[open]');
 const sounds=await page.evaluate(()=>window.foley),played=await page.evaluate(()=>window.foleyPlayed);
 if(played.some(sound=>!sound.played))console.log('Doorway playback results:',played);
 assert.deepEqual(sounds.map(sound=>sound.name),['door_open','footstep_a','footstep_b','footstep_a','door_close']);
 assert(played.every(sound=>sound.played));assert.equal(played.length,5);assert(await page.evaluate(()=>window.foleySignal>.0001));
 assert(sounds.filter(sound=>sound.name.startsWith('footstep')).every(sound=>sound.phase==='zoom'&&sound.progress>0&&sound.progress<1));
 assert.equal(sounds.at(-1).phase,'fade');assert.equal(await page.evaluate(()=>window.workbooksTownDebug.state().doors[7]),0);
 await page.click('#bookshop-exit');
 await page.evaluate(()=>{window.workbooksTownAudioDebug.stopEffects();window.foley=[];window.foleyPlayed=[];});
 await page.click(selector);await page.waitForFunction(()=>window.workbooksTownDebug.state().guide.entryProgress>.1);
 await page.keyboard.press('Escape');assert.equal(await page.evaluate(()=>window.workbooksTownDebug.state().entry),null);
 const count=await page.evaluate(()=>window.foley.length);await new Promise(resolve=>setTimeout(resolve,650));
 assert.equal(await page.evaluate(()=>window.foley.length),count,'cancel leaves no footsteps queued');
 assert.equal(await page.evaluate(()=>window.foley.filter(sound=>sound.name==='door_close').length),1);
 await page.evaluate(()=>{window.workbooksTownAudioDebug.updateSettings({enabled:false});});
 await page.click(selector);await page.waitForSelector('#bookshop[open]');
 assert.equal(await page.evaluate(()=>window.workbooksTownAudioDebug.snapshot().effects),0);
 assert.deepEqual(errors,[]);console.log('PASS: guide footsteps while moving and quiet when idle, real doorway sounds, animation sync, cancellation and sound OFF');
 }finally{await browser?.close();server.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
