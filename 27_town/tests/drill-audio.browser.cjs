const assert=require('node:assert/strict'),puppeteer=require('puppeteer');
const {createServer}=require('../tools/serve.cjs');
(async()=>{
 const server=createServer({development:false});await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
 try{
  browser=await puppeteer.launch({executablePath:process.env.TOWN_BROWSER||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,pipe:true});
  const page=await browser.newPage(),errors=[],requests=[];let missing=null;page.on('pageerror',e=>errors.push(String(e)));
  const base=`http://127.0.0.1:${server.address().port}/workbooks/`;
  await page.setRequestInterception(true);page.on('request',r=>{if(r.url().includes('/sounds/'))requests.push(r.url());if(missing&&r.url().includes(missing))return r.respond({status:404,body:''});r.url().startsWith(base)?r.continue():r.abort();});
  await page.evaluateOnNewDocument(()=>{
   if(location.origin==='null')return;
   localStorage.setItem('workbooks-town:sound-v1',JSON.stringify({enabled:false,bgm:.2,se:.4,ambient:.15}));
   for(const id of ['design-layer-drill','jyunban-drill','organize-drill','shiten-drill','zukai-drill']){localStorage.setItem(`workbooks-howto-${id}-v1`,'seen');sessionStorage.setItem(`workbooks-howto-${id}-v1`,'seen');}
   window.audioMeters=[];const create=AudioContext.prototype.createAnalyser;AudioContext.prototype.createAnalyser=function(){const meter=create.call(this);window.audioMeters.push(meter);return meter;};
  });
  await page.setViewport({width:1440,height:1000});
  const snap=()=>page.evaluate(()=>workbookSoundDebug.snapshot());
  async function playing(){await page.waitForFunction(()=>workbookSoundDebug.snapshot().engine.tracks.some(t=>t.kind!=='ambient'&&!t.paused&&t.level>0));}
  async function signal(){await page.waitForFunction(()=>audioMeters.some(m=>{const d=new Float32Array(m.fftSize);m.getFloatTimeDomainData(d);return d.some(v=>Math.abs(v)>.00001);}));}
  const lessons={
   'design-layer-drill':async()=>{
    await page.$eval('#start5',n=>n.click());
    for(let i=0;i<5;i++)await page.evaluate(()=>{place(current.answer);document.querySelector('#next').click();});
   },
   'jyunban-drill':async()=>{
    await page.click('#start5-button');
    for(let i=0;i<5;i++)await page.evaluate(()=>{const list=document.querySelector('#sentence-list');for(let n=0;n<list.children.length;n++){let index=[...list.children].findIndex(c=>Number(c.dataset.sentence)===n);while(index>n){list.children[index].querySelector('[data-move="-1"]').click();index--;}}document.querySelector('#submit-answer').click();document.querySelector('#next-question').click();});
   },
   'organize-drill':async()=>{
    await page.evaluate(()=>startSession(3));
    for(let i=0;i<3;i++)await page.evaluate(()=>{for(const id of [...placed.keys()])removeNode(id);current.items.filter(n=>n.kind==='required').forEach(n=>addNode(n.id,current.layout[n.id]));connections=current.connections.map(([from,to])=>({from,to}));document.querySelector('#submitButton').click();document.querySelector('#nextButton').click();});
   },
   'shiten-drill':async()=>{
    await page.click('#shortPractice');for(let i=0;i<5;i++)await page.evaluate(()=>{document.querySelector(`#clSentences [data-index="${DRILL_CLASSIFY[clCurrent].wrong}"]`).click();document.querySelector('#clNextPreview').click();});
   },
   'zukai-drill':async()=>{
    await page.click('#start-first-btn');
    await page.waitForSelector('#findings-input');
    await page.evaluate(()=>{for(const id of ['findings-input','copy-input']){const input=document.getElementById(id);input.value='Review and explanation';input.dispatchEvent(new Event('input',{bubbles:true}));}document.querySelector('[data-answer-role="review"]').click();document.querySelector('#reveal-answer').click();});
   },
  };
  for(const [id,lesson] of Object.entries(lessons)){
   requests.length=0;
   await page.goto(base+id+'/?debug=1',{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.workbookSoundDebug);
   await page.evaluate(()=>document.querySelectorAll('dialog[open]').forEach(d=>d.close()));
   assert.equal(requests.length,0,id+' OFF does not download sounds');
   const initial=(await snap()).current;
   await page.evaluate(async()=>{const {audioManager:m}=await import('../town/scripts/audio/audio-manager.js');window.effectCalls=[];window.effectResults=[];const original=m.effect;m.effect=async(name,options)=>{effectCalls.push(name);const result=await original(name,options);effectResults.push({name,result});return result;};m.updateSettings({enabled:true});});
   await page.click('body');await playing();await signal();
   assert.equal((await snap()).current,initial,'unlock does not redraw playlist');
   await lesson();
   await page.waitForFunction(initial=>workbookSoundDebug.snapshot().current!==initial,{},initial);await playing();
   const result=await snap();assert.equal(result.completed.length,1,id+' one new completion');
   assert(result.current.startsWith(id==='shiten-drill'||id==='zukai-drill'?'cafe_':'atelier_'));
   assert(result.engine.tracks.length<=2);assert(await page.evaluate(()=>effectCalls.includes('answer_correct')||effectCalls.includes('answer_accepted')),id+' semantic answer sound');
   await page.waitForFunction(()=>effectResults.some(e=>['answer_correct','answer_accepted'].includes(e.name)&&e.result));
   await page.evaluate(()=>{workbookSoundDebug.completeSession();workbookSoundDebug.completeSession();});assert.equal((await snap()).current,result.current,'redisplaying result does not change song');
   const count=result.current;
   await page.evaluate(()=>workbookSoundDebug.startSession());assert.equal((await snap()).current,count,'retry continues result song');
   await page.evaluate(async()=>{(await import('../town/scripts/audio/audio-manager.js')).audioManager.updateSettings({enabled:false});});
   await page.waitForFunction(()=>workbookSoundDebug.snapshot().engine.tracks.every(t=>t.paused));
   console.log('PASS:',id,'real BGM signal, answer SE, result transition, replay, mute, lazy assets');
   await page.goto('about:blank',{waitUntil:'networkidle0'});
  }
  await page.goto(base+'design-layer-drill/?debug=1',{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.workbookSoundDebug);
  missing=(await snap()).current+'.';
  await page.evaluate(async()=>{(await import('../town/scripts/audio/audio-manager.js')).audioManager.updateSettings({enabled:true});});await page.click('body');
  await playing();await page.waitForFunction(()=>workbookSoundDebug.snapshot().failed.length===1);
  assert.notEqual((await snap()).current+'.',missing,'a missing song advances to another playable song');
  missing=null;
  await page.evaluate(()=>{workbookSoundDebug.startSession({sessionId:'off-completion'});});
  const beforeOff=(await snap()).current;
  await page.evaluate(async()=>{(await import('../town/scripts/audio/audio-manager.js')).audioManager.updateSettings({enabled:false});workbookSoundDebug.completeSession();workbookSoundDebug.completeSession();});
  assert.notEqual((await snap()).current,beforeOff);assert.equal((await snap()).completed.filter(id=>id==='off-completion').length,1);
  assert((await snap()).engine.tracks.every(t=>t.paused));
  console.log('PASS: missing music fallback and exactly-once completion while muted');
  assert.deepEqual(errors,[]);await page.goto('about:blank',{waitUntil:'networkidle0'});page.removeAllListeners('request');await page.setRequestInterception(false);
 }finally{await browser?.close();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
