const assert=require('node:assert/strict'),os=require('node:os'),path=require('node:path'),puppeteer=require('puppeteer');
const {createServer}=require('../../27_town/tools/serve.cjs');
const historyKey='junban-drill-history-v1',careerKey='junban-drill-career-v1';
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function sortCards(frame,selector){
  await frame.evaluate(selector=>{
    const list=document.querySelector(selector);
    for(let target=0;target<list.children.length;target++){
      let position=[...list.children].findIndex(card=>Number(card.dataset.sentence)===target);
      while(position>target){list.children[position].querySelector('[data-move="-1"]').click();position--;}
    }
  },selector);
}
(async()=>{
 const server=createServer({development:false});await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));let browser;
 try{
  browser=await puppeteer.launch({executablePath:process.env.TOWN_BROWSER||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,pipe:true});
  const base=`http://127.0.0.1:${server.address().port}/workbooks/jyunban-drill/`;
  for(const width of [320,390,1280]){
   const context=await browser.createIncognitoBrowserContext(),page=await context.newPage(),errors=[];
   page.on('pageerror',error=>errors.push(String(error)));await page.setViewport({width,height:900});
   await page._client.send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
   await page.setRequestInterception(true);page.on('request',request=>new URL(request.url()).hostname==='127.0.0.1'?request.continue():request.abort());
   await page.goto(base,{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>document.querySelector('#howtoDialog').open&&!document.querySelector('#howtoFrame').hidden);
   const initial=await page.evaluate(()=>JSON.stringify(localStorage)),frame=await(await page.$('#howtoFrame')).contentFrame();
   await page.screenshot({path:path.join(os.tmpdir(),`junban-intro-${width}.png`)});
   assert.equal(await frame.$eval('[data-intro-demo]',node=>node.dataset.state),'before');
   await frame.click('[data-demo-toggle]');assert.deepEqual(await frame.$$eval('.mini-order [data-order]',nodes=>nodes.map(node=>Number(node.dataset.order))),[0,1,2,3]);
   await page.keyboard.press('Enter');assert.deepEqual(await frame.$$eval('.mini-order [data-order]',nodes=>nodes.map(node=>Number(node.dataset.order))),[2,0,3,1]);
   assert.equal(await page.$eval('#howtoDialog',node=>getComputedStyle(node).display),'flex');
   assert(await page.$eval('#howtoFrame',node=>node.clientHeight>300));
   assert.equal(await frame.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
   await frame.click('#example-answer');assert.match(await frame.$eval('#example-feedback',node=>node.textContent),/不正解/);
   await frame.click('#example-retry');await sortCards(frame,'#tutorial-list');await frame.click('#example-answer');assert.match(await frame.$eval('#example-feedback',node=>node.textContent),/正解！/);
   await frame.click('#example-retry');await frame.click('#example-show');assert.match(await frame.$eval('#example-feedback',node=>node.textContent),/解答例/);
   assert.equal(await page.evaluate(()=>JSON.stringify(localStorage)),initial,'tutorial never changes progress');
   await page.screenshot({path:path.join(os.tmpdir(),`junban-howto-${width}.png`)});
   await page.keyboard.press('Escape');await page.waitForFunction(()=>!document.querySelector('#howtoDialog').open);
   await page.reload({waitUntil:'domcontentloaded'});await page.waitForFunction(()=>typeof document.querySelector('#menuOpen').onclick==='function');
   await page.waitForSelector('#inlineRecords #recordsPanel');assert.equal(await page.$eval('#howtoDialog',node=>node.open),false);
   await page.screenshot({path:path.join(os.tmpdir(),`junban-start-${width}.png`)});
   await page.click('#start5-button');await page.waitForSelector('#quiz-view:not([hidden])');
   const order=await page.$$eval('#sentence-list .sentence-card',nodes=>nodes.map(node=>node.dataset.sentence));
   await page.click('#sentence-list .sentence-card:nth-child(2) [data-move="-1"]');await page.click('#reset-order');
   assert.deepEqual(await page.$$eval('#sentence-list .sentence-card',nodes=>nodes.map(node=>node.dataset.sentence)),order,'reset restores the starting shuffle');
   await page.click('#menuOpen');await page.click('#menuHowto');await page.waitForFunction(()=>!document.querySelector('#howtoFrame').hidden);
   const timer=await page.$eval('#timer',node=>node.textContent);await page.evaluate(()=>{const now=Date.now;Date.now=()=>now()+120000;});await wait(300);
   assert.equal(await page.$eval('#timer',node=>node.textContent),timer);
   await page.click('[data-close="howtoDialog"]');assert.deepEqual(await page.$$eval('#sentence-list .sentence-card',nodes=>nodes.map(node=>node.dataset.sentence)),order);
   await page.click('#hint-button');await page.evaluate(()=>document.querySelector('#hint-button').click());
   assert.equal(await page.evaluate(key=>JSON.parse(localStorage.getItem(key)).points,careerKey),-1,'hint charged once');
   for(let i=0;i<5;i++){
    await sortCards(page,'#sentence-list');if(i===1)await page.click('#sentence-list .sentence-card:nth-child(2) [data-move="-1"]');
    await page.click('#submit-answer');await page.evaluate(()=>document.querySelector('#submit-answer').click());
    assert.equal(await page.$eval('#feedback .outcome-copy b',node=>{const r=node.getBoundingClientRect();return document.activeElement===node&&r.top>=0&&r.bottom<=innerHeight;}),true,'the result heading is visible and focused immediately');
    const counter=await page.$eval('#question-counter',node=>node.textContent);if(i===0)await wait(950);
    assert.equal(await page.$eval('#question-counter',node=>node.textContent),counter,'no automatic advancement');
    assert.equal(await page.$$eval('#sentence-list .move-button:not(:disabled)',nodes=>nodes.length),0,'submitted answers cannot move');
    assert.equal(await page.$$eval('#feedback .order-solution li',nodes=>nodes.length),4);
    if(i===1)await page.screenshot({path:path.join(os.tmpdir(),`junban-wrong-${width}.png`)});
    await page.click('#next-question');
   }
   const record=await page.evaluate(key=>JSON.parse(localStorage.getItem(key))[0],historyKey);
   assert.equal(record.correct,4);assert.equal(record.answers.length,5);assert.equal(record.type,'practice');assert(record.duration<35);assert(record.answers.every(answer=>answer.duration<10));
   assert.equal(await page.evaluate(key=>JSON.parse(localStorage.getItem(key)).points,careerKey),7);
   assert.equal(await page.$eval('#inlineRecords',node=>node.hidden),false);
   await page.screenshot({path:path.join(os.tmpdir(),`junban-result-${width}.png`)});
   await page.click('#menuOpen');await page.click('#menuRecords');await page.screenshot({path:path.join(os.tmpdir(),`junban-records-${width}.png`)});
   assert.equal(await page.$eval('#recordsDialog',node=>node.scrollWidth<=node.clientWidth+1),true);
   await page.click('#recordsDialog .calendar-day.is-attended');await page.waitForFunction(()=>document.querySelector('#daily-record-modal').open);
   await page.screenshot({path:path.join(os.tmpdir(),`junban-day-${width}.png`)});
   await page.keyboard.press('Escape');await page.keyboard.press('Escape');
   assert.equal(await page.$$eval('#inlineRecords #recordsPanel',nodes=>nodes.length),1);
   await page.click('#result-daily-button');await sortCards(page,'#sentence-list');await page.click('#submit-answer');await page.click('#next-question');
   assert.equal(await page.evaluate(key=>JSON.parse(localStorage.getItem(key)).points,careerKey),12);
   assert.match(await page.$eval('#recent-accuracy',node=>node.textContent),/80/);
   assert.equal(await page.$$eval('#history-chart circle[fill="#476b54"]',nodes=>nodes.length),1,'daily results do not affect the chart');
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
   assert.deepEqual(errors,[]);console.log(`PASS ${width}: tutorial, modals, ordering, timing, rewards, daily/calendar separation`);await context.close();
  }
  const context=await browser.createIncognitoBrowserContext(),page=await context.newPage();let blockGuide=false;
  await page.setRequestInterception(true);page.on('request',request=>(new URL(request.url()).hostname!=='127.0.0.1'||(blockGuide&&request.url().includes('howto.html')))?request.abort():request.continue());
  await page.goto(base+'howto.html',{waitUntil:'domcontentloaded'});await page.waitForSelector('#tutorial-list .sentence-card');
  assert.equal(await page.$eval('.standalone-only',node=>getComputedStyle(node).display),'flex');
  await page.focus('#tutorial-list .sentence-card');await page.keyboard.down('Alt');await page.keyboard.press('ArrowDown');await page.keyboard.up('Alt');
  assert.deepEqual(await page.$$eval('#tutorial-list .sentence-card',nodes=>nodes.map(node=>Number(node.dataset.sentence))),[0,2,3,1]);
  await page.evaluate(()=>{const list=document.querySelector('#tutorial-list'),transfer=new DataTransfer();list.children[0].dispatchEvent(new DragEvent('dragstart',{bubbles:true,dataTransfer:transfer}));list.children[3].dispatchEvent(new DragEvent('drop',{bubbles:true,dataTransfer:transfer}));});
  assert.deepEqual(await page.$$eval('#tutorial-list .sentence-card',nodes=>nodes.map(node=>Number(node.dataset.sentence))),[2,3,1,0]);
  await page.click('[data-howto-action="start"]');await page.waitForFunction(()=>typeof document.querySelector('#menuOpen').onclick==='function');
  const legacy=[{date:'2026-11-20T00:00:00.000Z',category:'説明の順番',count:5,correct:3,accuracy:60,duration:75,answers:[]},{date:'2026-11-19T00:00:00.000Z',category:'文章の順番',count:10,correct:8,accuracy:80,duration:90,answers:[]}];
  const daily=Array.from({length:12},()=>({date:'2026-12-01T00:00:00.000Z',count:1,correct:1,accuracy:100,duration:5,answers:[]}));
  await page.evaluate(({historyKey,careerKey,records})=>{localStorage.setItem(historyKey,JSON.stringify(records));localStorage.setItem(careerKey,JSON.stringify({version:1,points:50,correctCount:24,milestones:[],processedEvents:[],dailyCompletedDates:[],hasPlayed:true}));},{historyKey,careerKey,records:[...daily,...legacy]});
  await page.reload({waitUntil:'domcontentloaded'});await page.waitForFunction(()=>typeof document.querySelector('#menuOpen').onclick==='function');
  assert.match(await page.$eval('#recent-accuracy',node=>node.textContent),/70/);
  assert.equal(await page.$$eval('#history-chart circle[fill="#476b54"]',nodes=>nodes.length),2,'filter daily entries before taking the recent ten');
  assert.deepEqual(await page.evaluate(key=>JSON.parse(localStorage.getItem(key)).slice(-2),historyKey),legacy);
  await page.click('#start10-button');await sortCards(page,'#sentence-list');await page.click('#submit-answer');await page.evaluate(()=>document.querySelector('#submit-answer').click());
  assert.equal(await page.evaluate(key=>JSON.parse(localStorage.getItem(key)).points,careerKey),82,'milestone rewarded exactly once');
  blockGuide=true;await page.click('#menuOpen');await page.click('#menuHowto');
  await page.waitForFunction(()=>document.querySelector('#howtoStatus').textContent.includes('読み込めません'),{timeout:12000});
  blockGuide=false;await page.click('#howtoRetry');await page.waitForFunction(()=>!document.querySelector('#howtoFrame').hidden);
  await page.click('[data-close="howtoDialog"]');assert.equal(await page.$eval('#feedback',node=>node.hidden),false,'answer feedback preserved while reading guide');
  const townRecord=await page.evaluate(async()=>{const {collectProgress}=await import('../town/scripts/progress-adapters.js');return collectProgress([{href:'jyunban-drill/'}],localStorage)[0];});
  assert.equal(townRecord.metrics.find(metric=>metric.label==='累計ポイント').value,82);
  await page.click('#menuOpen');page.once('dialog',dialog=>dialog.accept());await page.click('#menuHome');
  assert.equal(await page.evaluate(key=>JSON.parse(localStorage.getItem(key)).points,careerKey),82,'leaving a session preserves already awarded points');
  assert.equal(await page.evaluate(key=>JSON.parse(localStorage.getItem(key)).length,historyKey),14);
  console.log('PASS: standalone guide, keyboard/drag, legacy history, milestone deduplication, guide retry, town progress');
  await context.close();
 }finally{if(browser)await browser.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);process.exitCode=1;});
