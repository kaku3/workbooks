const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const puppeteer=require('puppeteer');
const published=process.argv.includes('--public');
const root=path.resolve(__dirname,published?'../../docs/it-business-mail-typing':'../30_src');
const prefix='/workbooks/it-business-mail-typing/';
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.png':'image/png','.jpg':'image/jpeg','.mp3':'audio/mpeg','.mp4':'video/mp4'};
const server=http.createServer((req,res)=>{
 const url=new URL(req.url,'http://localhost');
 const file=path.resolve(root,decodeURIComponent(url.pathname.slice(prefix.length))||'index.html');
 if(!url.pathname.startsWith(prefix)||!file.startsWith(root+path.sep)){res.writeHead(404).end();return;}
 try{res.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');fs.createReadStream(file).on('error',()=>res.destroy()).pipe(res);}catch{res.writeHead(404).end();}
});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
 try{
  browser=await puppeteer.launch({executablePath:process.env.TOWN_BROWSER||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,pipe:true});
  const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(String(e)));
  page.on('dialog',dialog=>dialog.accept());
  const base=`http://127.0.0.1:${server.address().port}${prefix}`;
  await page.evaluateOnNewDocument(()=>{
   localStorage.setItem('guide_shown','1');
   if(!localStorage.getItem('typingGameHistory'))localStorage.setItem('typingGameHistory',JSON.stringify([1,2,3,4].map(questionId=>({questionId,time:95,accuracy:100,rank:'S',date:new Date().toISOString()}))));
   localStorage.setItem('typingGameUserInfo',JSON.stringify({company:'テスト会社',name:'テスト担当',customer_company:'お客様',customer_name:'ご担当者'}));
   localStorage.setItem('typingGameVolumeSettings',JSON.stringify({bgm:0,se:0}));
  });
  const screenshot=async name=>{const dir=path.resolve(__dirname,'../../artifacts/mail-renew');fs.mkdirSync(dir,{recursive:true});await page.screenshot({path:path.join(dir,name+'.png')});};
  for(const viewport of [{width:1440,height:900},{width:1366,height:768},{width:1280,height:720}]){
   await page.setViewport(viewport);await page.goto(base,{waitUntil:'domcontentloaded'});
   await page.waitForSelector('.question-select');
   await page.waitForFunction(()=>getComputedStyle(document.querySelector('#timecard-modal')).display!=='none');
   await page.click('.timecard-close');
   await page.waitForFunction(()=>!document.querySelector('.main-wrapper').inert);
   const layout=await page.evaluate(()=>({width:document.documentElement.scrollWidth,viewport:innerWidth,columns:[...document.querySelector('.main-wrapper').children].map(e=>e.getBoundingClientRect().width),videos:document.querySelectorAll('video').length}));
   assert.equal(layout.width,viewport.width);assert.equal(layout.videos,0);assert(layout.columns[2]>600);
   const first=await page.$eval('#received-subject-full',e=>e.textContent);
   await page.focus('.question-select');await page.keyboard.press('Tab');await page.keyboard.press('Enter');
   assert.notEqual(await page.$eval('#received-subject-full',e=>e.textContent),first);
   await page.click('#history-tab');assert.equal(await page.$eval('#rank-panel',e=>e.hidden),true);
   await page.focus('#history-tab');await page.keyboard.press('ArrowLeft');assert.equal(await page.$eval('#rank-tab',e=>e.getAttribute('aria-selected')),'true');
   if(viewport.width===1440){await page.click('.mail-meta');await screenshot('inbox');}
   await page.click('#reply-btn');await page.waitForFunction(()=>document.activeElement.id==='input-area');
   const compose=await page.evaluate(()=>{const ids=['input-area','send-btn','cancel-game-btn'];return ids.map(id=>{const r=document.getElementById(id).getBoundingClientRect();return{id,x:r.x,y:r.y,right:r.right,bottom:r.bottom,w:innerWidth,h:innerHeight};});});
   assert(compose.every(r=>r.x>=0&&r.y>=0&&r.right<=r.w&&r.bottom<=r.h));
   assert.equal(await page.$eval('#send-btn',e=>e.disabled),true);
   await page.evaluate(()=>{inputArea.value='誤入力';inputArea.dispatchEvent(new Event('input',{bubbles:true}));});
   assert(await page.$('.incorrect'));
   if(viewport.width===1440){await page.evaluate(()=>{inputArea.value='';inputArea.dispatchEvent(new Event('input',{bubbles:true}));});await screenshot('compose');}
   await page.click('#cancel-game-btn');await page.waitForFunction(()=>getComputedStyle(document.querySelector('#game-modal')).display==='none');
   assert.equal(await page.evaluate(()=>document.activeElement.id),'reply-btn');
   console.log(`PASS ${viewport.width}: keyboard selection, tabs, reply, error, cancel, layout`);
  }
  // Complete one exercise through the same input and Enter handlers used by IME.
  await page.click('#reply-btn');await page.waitForFunction(()=>document.activeElement.id==='input-area');
  const previousCount=await page.evaluate(()=>JSON.parse(localStorage.getItem('typingGameHistory')).length);
  await page.evaluate(()=>{
   for(let guard=0;guard<200&&!inputArea.disabled&&currentLineIndex<lines.length;guard++){
    inputArea.value=lines[currentLineIndex];inputArea.dispatchEvent(new Event('input',{bubbles:true}));
    inputArea.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',code:'Enter',bubbles:true,cancelable:true}));
   }
  });
  await page.waitForFunction(()=>!document.querySelector('#send-btn').disabled);
  await page.click('#send-btn');await page.waitForFunction(()=>getComputedStyle(document.querySelector('#result-modal')).display==='flex');
  await screenshot('result');
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('typingGameHistory')).length),previousCount+1);
  await page.click('#result-retry-btn');await page.waitForFunction(()=>document.activeElement.id==='input-area');
  await page.click('#cancel-game-btn');
  await page.click('#history-tab');assert.equal(await page.$eval('#history-graph',e=>getComputedStyle(e).display==='none'),false);
  await page.click('#settings-btn');await page.waitForSelector('#settings-modal.active');
  await page.$eval('#user-name',e=>{e.value='更新した担当者';});await page.click('#save-settings-btn');
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('typingGameUserInfo')).name),'更新した担当者');
  for(const [button,frame] of [['#career-btn','#career-iframe'],['#howto-btn','#howto-modal iframe'],['#training-a-btn','#training-modal iframe'],['#training-b-btn','#training-modal iframe']]){
   await page.click(button);await page.waitForSelector(frame,{visible:true});
   await page.waitForFunction(selector=>{const iframe=document.querySelector(selector);return iframe.contentDocument?.readyState==='complete'&&iframe.contentDocument.body?.textContent.trim().length>0;},{timeout:30000},frame);
   if(button==='#career-btn'){assert(await page.$eval(frame,f=>f.contentDocument.querySelectorAll('.title-card').length>0));await screenshot('career');await page.click('#career-modal-close');}
   else {
    await screenshot(button.slice(1));
    if(button.startsWith('#training')) {
      const game=await(await page.$(frame)).contentFrame();
      if(button==='#training-a-btn')await game.evaluate(()=>document.dispatchEvent(new KeyboardEvent('keydown',{key:' ',code:'Space',bubbles:true,cancelable:true})));
      else await game.click('.start-btn');
      await game.waitForSelector('#game-screen.active');
    }
    await page.click(frame.replace('iframe','.frame-close'));
   }
  }
  await page.setViewport({width:390,height:844});await page.reload({waitUntil:'domcontentloaded'});
  assert.equal(await page.$eval('#screen-blocker',e=>getComputedStyle(e).display),'flex');
  assert.equal(await page.$$eval('#screen-blocker video',e=>e.length),0);await screenshot('small-screen');
  const context=await browser.createIncognitoBrowserContext(),fresh=await context.newPage();
  fresh.on('pageerror',e=>errors.push(String(e)));await fresh.setViewport({width:1440,height:900});
  await fresh.goto(base,{waitUntil:'domcontentloaded'});await fresh.waitForSelector('#guide-modal .frame-close');
  await fresh.click('#guide-modal .frame-close');await fresh.waitForSelector('#settings-modal.active');
  await fresh.type('#user-name','初回担当');await fresh.click('#save-settings-btn');
  await fresh.waitForFunction(()=>getComputedStyle(document.querySelector('#timecard-modal')).display==='flex');
  await fresh.click('.timecard-close');await fresh.click('#settings-btn');
  await fresh.$eval('#user-name',e=>{e.value='再設定';});await fresh.$eval('#bgm-volume',e=>{e.value='0';});await fresh.click('#save-settings-btn');
  assert.equal(await fresh.evaluate(()=>JSON.parse(localStorage.getItem('typingGameVolumeSettings')).bgm),0);
  assert.equal(await fresh.evaluate(()=>JSON.parse(localStorage.getItem('typingGameUserInfo')).name),'再設定');
  assert.equal(await fresh.$$eval('.question-select',items=>items.length),1);
  await context.close();
  assert.deepEqual(errors,[]);
  console.log('PASS: complete, save history, retry, settings persistence, career, guide, both trainings, small screen');
  console.log(`PASS ${published?'published':'source'}: no JavaScript errors`);
 }finally{if(browser)await browser.close();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
