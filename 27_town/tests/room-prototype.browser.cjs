const assert=require('node:assert/strict'),path=require('node:path'),os=require('node:os'),puppeteer=require('puppeteer');
const {createServer}=require('../tools/serve.cjs');
(async()=>{
 const server=createServer({development:false});await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
 try{
  browser=await puppeteer.launch({executablePath:process.env.TOWN_BROWSER||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,pipe:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(String(e)));
  const base=`http://127.0.0.1:${server.address().port}/workbooks/`;
  await page.setRequestInterception(true);page.on('request',r=>r.url().startsWith(base)||r.url().includes('three@')?r.continue():r.abort());
  await page.evaluateOnNewDocument(()=>{
   if(location.origin==='null')return;
   for(const id of ['design-layer-drill','shiten-drill'])localStorage.setItem(`workbooks-howto-${id}-v1`,'seen');
   localStorage.setItem('workbooks-town:sound-v1',JSON.stringify({enabled:false,bgm:.2,se:.4,ambient:.15}));
  });
  await page.setViewport({width:1440,height:1000});
  for(const [id,profile] of [['design-layer-drill','atelier'],['shiten-drill','cafe']]){
   await page.goto(base+id+'/?debug=1',{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.workbookRoomDebug,{timeout:60000});
   assert.equal(await page.evaluate(()=>workbookRoomDebug.snapshot().profile),profile);
   assert(await page.evaluate(()=>workbookRoomDebug.camera.isPerspectiveCamera));
   assert(await page.evaluate(()=>workbookRoomDebug.renderer.info.render.calls>0));
   await page.evaluate(()=>document.querySelectorAll('dialog[open]').forEach(d=>d.close()));
   await page.screenshot({path:path.join(os.tmpdir(),'room-'+profile+'-start.png')});
   if(profile==='atelier')await page.click('#start5');else await page.click('#shortPractice');
   const before=await page.evaluate(()=>workbookRoomDebug.snapshot().progress);
   if(profile==='atelier')await page.evaluate(()=>{place(current.answer);document.querySelector('#next').click();});
   else await page.evaluate(()=>{document.querySelector(`#clSentences [data-index="${DRILL_CLASSIFY[clCurrent].wrong}"]`).click();document.querySelector('#clNextPreview').click();});
   assert((await page.evaluate(()=>workbookRoomDebug.snapshot().progress))>before);
   await page.screenshot({path:path.join(os.tmpdir(),'room-'+profile+'-question.png')});
   // The compact quiz can fit a 1000px viewport; use a scrollable PC height.
   await page.setViewport({width:1440,height:720});
   await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
   await page.waitForFunction(()=>workbookRoomDebug.snapshot().scrollView<.01);
   const cameraBefore=await page.evaluate(()=>workbookRoomDebug.snapshot());
   await page.evaluate(()=>window.scrollTo({top:300,behavior:'instant'}));
   await page.waitForFunction(before=>{const state=workbookRoomDebug.snapshot();return state.scrollTarget>0&&Math.abs(state.cameraRotation[1]-before.cameraRotation[1])>.001;},{},cameraBefore);
   assert.deepEqual(await page.evaluate(()=>workbookRoomDebug.snapshot().cameraPosition),cameraBefore.cameraPosition,'scroll changes gaze without moving the camera');
   await page.setViewport({width:390,height:844});
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   await page.screenshot({path:path.join(os.tmpdir(),'room-'+profile+'-mobile.png')});
   await page.setViewport({width:1440,height:1000});
   console.log('PASS:',profile,'render, question progress, existing answer, mobile width');
  }
  await page._client.send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
  await page.reload({waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.workbookRoomDebug);
  assert(await page.evaluate(()=>workbookRoomDebug.snapshot().reduced));
  const reducedRotation=await page.evaluate(()=>workbookRoomDebug.snapshot().cameraRotation);
  await page.evaluate(()=>window.scrollTo({top:300,behavior:'instant'}));
  assert.deepEqual(await page.evaluate(()=>workbookRoomDebug.snapshot().cameraRotation),reducedRotation);
  await page.goto(base+'design-layer-drill/?room=off',{waitUntil:'domcontentloaded'});
  assert.equal(await page.$('.workbook-room'),null);
  assert.deepEqual(errors,[]);
  console.log('PASS: interior perspective, scroll-driven gaze, reduced motion and room=off comparison');
  await page.goto('about:blank');page.removeAllListeners('request');await page.setRequestInterception(false);
 }finally{await browser?.close();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
