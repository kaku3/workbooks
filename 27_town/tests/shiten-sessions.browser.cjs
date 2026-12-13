const assert=require('node:assert/strict'),path=require('node:path'),os=require('node:os'),puppeteer=require('puppeteer');
const {createServer}=require('../tools/serve.cjs');
(async()=>{
 const server=createServer({development:false});await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));let browser;
 try{
  browser=await puppeteer.launch({executablePath:process.env.TOWN_BROWSER||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,pipe:true});
  const page=await browser.newPage(),errors=[];page.on('pageerror',error=>errors.push(String(error)));
  await page.setRequestInterception(true);page.on('request',request=>new URL(request.url()).hostname==='127.0.0.1'?request.continue():request.abort());
  await page.evaluateOnNewDocument(()=>localStorage.setItem('workbooks-howto-shiten-drill-v1','seen'));
  await page._client.send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
  await page.setViewport({width:1440,height:1000});
  const url=`http://127.0.0.1:${server.address().port}/workbooks/shiten-drill/`;
  await page.goto(url,{waitUntil:'domcontentloaded'});await page.click('#shortPractice');
  assert.equal(await page.$eval('#clProgressDots',node=>node.textContent),'01/5');
  let correct=await page.evaluate(()=>DRILL_CLASSIFY[clCurrent].wrong);
  await page.click(`#clSentences [data-index="${(correct+1)%3}"]`);
  assert.equal(await page.$eval('.cl-sentence.correct .sentence-mark',node=>node.textContent),'システム');
  const badge=await page.$eval('.cl-sentence.correct .sentence-mark',node=>{const r=node.getBoundingClientRect();return {width:r.width,height:r.height,scrollWidth:node.scrollWidth};});
  await page.screenshot({path:path.join(os.tmpdir(),'shiten-answer-badge.png')});
  assert.equal(badge.width>=70&&badge.height>=28&&badge.scrollWidth<=badge.width+1,true,JSON.stringify(badge));
  const comparison=await page.evaluate(()=>{const a=document.querySelector('#clBefore').parentElement.getBoundingClientRect(),b=document.querySelector('#clAfter').parentElement.getBoundingClientRect();return {sameRow:Math.abs(a.top-b.top)<1,separate:b.left>a.right};});
  assert.deepEqual(comparison,{sameRow:true,separate:true});
  await page.screenshot({path:path.join(os.tmpdir(),'shiten-answer-comparison.png')});
  await page.click('#clNextPreview');assert.equal(await page.$eval('#clProgressDots',node=>node.textContent),'02/5');
  assert.equal(await page.$eval('#listSys2UsrTab',node=>node.disabled),true);
  await page.click('#listSys2UsrTab');assert.equal(await page.evaluate(()=>activeListTab),'classify','mouse cannot switch modes during a run');
  await page.focus('#listClassifyTab');await page.keyboard.press('ArrowRight');assert.equal(await page.evaluate(()=>activeListTab),'classify','keyboard cannot switch modes during a run');
  await page.evaluate(()=>switchTabAndScroll('sys2usr'));assert.equal(await page.evaluate(()=>activeListTab),'classify','mode action also guards the run');
  await page.reload({waitUntil:'domcontentloaded'});assert.equal(await page.$eval('#listSys2UsrTab',node=>node.disabled),true,'restored run remains locked');
  await page.click('#pausePractice');
  await page.click('#listSys2UsrTab');await page.click('#longPractice');await page.type('#answerInput','利用者向けの下書き。');
  await page.click('#checkBtn');await page.click('#wrNextPreview');await page.type('#answerInput','2問目の下書き。');
  assert.equal(await page.$eval('#listUsr2SysTab',node=>node.disabled),true,'10-question run also locks modes');await page.click('#pausePractice');
  await page.click('#listUsr2SysTab');assert.equal(await page.$eval('#wrProgressDots .progress-current',node=>node.textContent),'01');
  await page.type('#answerInput','システム向けの下書き。');
  await page.click('#listSys2UsrTab');await page.click('#resumeRun');assert.equal(await page.$eval('#wrProgressDots',node=>node.textContent),'02/10');
  assert.equal(await page.$eval('#answerInput',node=>node.value),'2問目の下書き。');
  await page.click('#pausePractice');await page.click('#listClassifyTab');await page.click('#resumeRun');assert.equal(await page.$eval('#clProgressDots',node=>node.textContent),'02/5');
  for(let i=1;i<5;i++){
   correct=await page.evaluate(()=>DRILL_CLASSIFY[clCurrent].wrong);await page.click(`#clSentences [data-index="${correct}"]`);
   if(i===4)assert.match(await page.$eval('#clNextPreview',node=>node.textContent),/結果を見る/);
   await page.click('#clNextPreview');
  }
  assert.match(await page.$eval('#practiceResultSummary',node=>node.textContent),/回答 5\/5問 · 正解 4\/5問/);
  assert.equal(await page.$eval('#practiceResult',node=>node.hidden),false);
  assert.equal(await page.$eval('#listSys2UsrTab',node=>node.disabled),false,'results unlock mode selection');
  await page.screenshot({path:path.join(os.tmpdir(),'shiten-session-result.png')});
  await page.click('#repeatPractice');assert.equal(await page.$eval('#clAnswerStatus',node=>node.hidden),true,'repeat starts a fresh attempt');
  assert.equal(await page.$eval('#clProgressDots',node=>node.textContent),'01/5');
  await page.click('#guideMenuOpen');await page.click('#guideQuestionList');
  const colors=await page.evaluate(()=>['status-ok','status-review','status-unanswered'].map(cls=>getComputedStyle(document.querySelector('#allList .'+cls)).backgroundColor));
  assert.equal(new Set(colors).size,3);assert.match(await page.$eval('#listClassifyTab',node=>node.textContent),/4\/20/);
  await page.screenshot({path:path.join(os.tmpdir(),'shiten-progress-cards.png')});
  await page.click('#allList button:nth-child(9)');assert.equal(await page.$eval('#resumeRun',node=>node.hidden),false);
  assert.equal(await page.$eval('#clProgressDots',node=>node.textContent),'09/20');
  await page.click('#resumeRun');assert.equal(await page.$eval('#clProgressDots',node=>node.textContent),'01/5');
  await page.click('#pausePractice');await page.click('#listSys2UsrTab');await page.click('#resumeRun');await page.reload({waitUntil:'domcontentloaded'});
  assert.equal(await page.$eval('#wrProgressDots',node=>node.textContent),'02/10');assert.equal(await page.$eval('#answerInput',node=>node.value),'2問目の下書き。');
  const beforeGuide=await page.evaluate(()=>JSON.stringify(activeRun()));
  await page.click('#guideMenuOpen');await page.click('#guideMenuHowto');await page.waitForFunction(()=>!document.querySelector('#guideFrame').hidden);await page.click('#guideHowto [data-guide-close]');
  assert.equal(await page.evaluate(()=>JSON.stringify(activeRun())),beforeGuide);
  for(let i=1;i<10;i++){await page.click('#checkBtn');await page.click('#wrNextPreview');}
  assert.match(await page.$eval('#practiceResultSummary',node=>node.textContent),/解答例を確認 10\/10問/);
  await page.click('#listClassifyTab');
  await page.click('#resumeRun');
  correct=await page.evaluate(()=>DRILL_CLASSIFY[clCurrent].wrong);await page.click(`#clSentences [data-index="${correct}"]`);
  for(const width of [320,390]){
   await page.setViewport({width,height:900});await page.$eval('#clBeforeAfter',node=>node.scrollIntoView({block:'center'}));
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
   assert.equal(await page.$$eval('.practice-length .drill-button',buttons=>buttons.every(button=>{const range=document.createRange();range.selectNodeContents(button);return range.getClientRects().length===1&&Math.abs(button.getBoundingClientRect().height-48)<1;})),true,'start labels fit on one line at the shared button height');
   assert.equal(await page.evaluate(()=>{const a=document.querySelector('#clBefore').parentElement.getBoundingClientRect(),b=document.querySelector('#clAfter').parentElement.getBoundingClientRect();return Math.abs(a.left-b.left)<1&&b.top>=a.bottom;}),true,'mobile comparison is vertically aligned');
   assert.equal(await page.$eval('.mode-switch',node=>{const r=node.getBoundingClientRect();return r.top>=-1&&r.bottom<innerHeight;}),true,'tabs remain accessible during explanation');
   await page.screenshot({path:path.join(os.tmpdir(),`shiten-session-${width}.png`)});
   assert.equal(await page.$eval('#listUsr2SysTab',node=>node.disabled),true);
   await page.click('#pausePractice');await page.click('#listUsr2SysTab');assert.equal(await page.$eval('#answerInput',node=>node.value),'システム向けの下書き。');await page.click('#listClassifyTab');await page.click('#resumeRun');
  }
  assert.deepEqual(errors,[]);
  console.log('PASS: 5/10-question mode locks (mouse/keyboard/reload), result unlock, explicit pause/resume, drafts, comparisons, 320/390px');
 }finally{await browser?.close();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);process.exitCode=1;});
