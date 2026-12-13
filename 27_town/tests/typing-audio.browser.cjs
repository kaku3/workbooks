const assert=require('node:assert/strict'),puppeteer=require('puppeteer');
const {createServer}=require('../tools/serve.cjs');
(async()=>{
 const server=createServer({development:false});await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
 try{
  browser=await puppeteer.launch({executablePath:process.env.TOWN_BROWSER||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,pipe:true});
  const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(String(e)));
  const base=`http://127.0.0.1:${server.address().port}/workbooks/`;
  await page.setRequestInterception(true);page.on('request',r=>r.url().startsWith(base)?r.continue():r.abort());
  await page.evaluateOnNewDocument(()=>{localStorage.setItem('guide_shown','1');localStorage.setItem('typingGameVolumeSettings',JSON.stringify({bgm:17,se:29}));});
  await page.setViewport({width:1440,height:1000});await page.goto(base+'it-business-mail-typing/',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.soundManager?.workbookAudio&&Object.keys(soundManager.sounds).length>=15);
  const expected=['bgm-main','bgm-game','type01','type02','type03','type04','type05','se-ok','se-ng','result-s','result-a','result-b','result-c','result-d','result-e'].sort();
  assert.deepEqual(await page.evaluate(()=>Object.keys(soundManager.sounds).sort()),expected);
  const migrated=await page.evaluate(()=>JSON.parse(localStorage.getItem('workbooks-town:sound-v1')));assert.equal(migrated.bgm,.17);assert.equal(migrated.se,.29);
  await page.click('.timecard-close');await page.waitForFunction(()=>soundManager.bgm&&!soundManager.bgm.paused);
  assert.match(await page.evaluate(()=>soundManager.bgm.src),/bgm-main\.mp3$/);
  await page.click('#reply-btn');await page.waitForFunction(()=>document.activeElement.id==='input-area');await page.type('#input-area','a');
  await page.waitForFunction(()=>soundManager.bgm?.src.endsWith('bgm-game.mp3')&&!soundManager.bgm.paused);
  await page.evaluate(()=>soundManager.play('se-ok'));await page.waitForFunction(()=>!soundManager.sounds['se-ok'].audio.paused);
  await page.evaluate(async()=>{(await import('../town/scripts/audio/audio-manager.js')).audioManager.updateSettings({enabled:false});});
  assert(await page.evaluate(()=>Object.values(soundManager.sounds).every(s=>s.audio.paused)));
  await page.evaluate(()=>{soundManager.play('bgm-main');soundManager.play('result-s');soundManager.setBgmVolume(.35);});
  assert(await page.evaluate(()=>Object.values(soundManager.sounds).every(s=>s.audio.paused)));
  assert.equal(await page.evaluate(()=>loadVolumeSettings().bgm),35);
  await page.evaluate(async()=>{(await import('../town/scripts/audio/audio-manager.js')).audioManager.updateSettings({enabled:true});});
  await page.click('body');await page.waitForFunction(()=>soundManager.bgm?.src.endsWith('bgm-main.mp3')&&!soundManager.bgm.paused);
  for(const id of expected)assert(await page.evaluate(id=>soundManager.sounds[id].audio.src.endsWith('/sounds/'+id+'.mp3'),id));
  assert.deepEqual(errors,[]);
  console.log('PASS: all 15 original sound IDs/assets, main/game BGM, original correct SE, settings migration, shared mute/resume, volume persistence.');
  await page.goto('about:blank',{waitUntil:'networkidle0'});page.removeAllListeners('request');await page.setRequestInterception(false);
 }finally{await browser?.close();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
