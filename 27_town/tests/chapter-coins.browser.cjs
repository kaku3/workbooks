const assert=require('node:assert/strict');
const puppeteer=require('puppeteer');
const {createServer}=require('../tools/serve.cjs');
const KEY='workbooks-town:gacha-v1';
(async()=>{
 const server=createServer({development:false});await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));let browser;
 try{
  browser=await puppeteer.launch({executablePath:process.env.TOWN_BROWSER||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,pipe:true});
  const base=`http://127.0.0.1:${server.address().port}/workbooks/`,errors=[];
  async function newPage(context=browser){
   const page=await context.newPage();await page.setViewport({width:1440,height:900});page.on('pageerror',error=>errors.push(String(error)));
   await page.setRequestInterception(true);page.on('request',request=>request.url().startsWith(base)?request.continue():request.abort());return page;
  }
  const page=await newPage();
  const coins=()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key))?.coins??2,KEY);
  const waitCoins=(page,amount)=>page.waitForFunction((key,n)=>JSON.parse(localStorage.getItem(key))?.coins===n,{},KEY,amount);
  await page.goto(base+'design-block-drill/',{waitUntil:'domcontentloaded'});
  await page.evaluate(async()=>{const m=await import('./story.mjs');m.completeStage('tutorial-system');m.completeStage('tutorial-transition');});
  assert.equal(await coins(),2,'partial chapters do not pay');
  await page.evaluate(async()=>{const m=await import('./story.mjs');m.completeStage('tutorial-processing');});await waitCoins(page,12);
  await page.evaluate(async()=>{const m=await import('./story.mjs');for(const stage of m.stages)m.completeStage(stage.drillId);});await waitCoins(page,42);
  await page.reload({waitUntil:'domcontentloaded'});assert.equal(await coins(),42);
  await page.goto(base+'report-drill/',{waitUntil:'domcontentloaded'});
  await page.evaluate(async()=>{const m=await import('./chapter-progress.mjs');m.recordChapterClear(localStorage,['watermark','approval-button','bulk-import'],'watermark');});await waitCoins(page,52);
  await page.evaluate(async()=>{const m=await import('./chapter-progress.mjs');for(const id of ['watermark','approval-button','bulk-import'])m.recordChapterClear(localStorage,['watermark','approval-button','bulk-import'],id);});await waitCoins(page,72);
  await page.reload({waitUntil:'domcontentloaded'});assert.equal(await coins(),72);
  await page.evaluate(async()=>{
   const m=await import('../town/scripts/gacha-state.js'),state=m.readGacha(localStorage);
   if(!m.workbookRewardInfo(state,'report-drill').received||!m.workbookRewardInfo(state,'design-block-drill').received)throw Error('All chapters should show received');
  });
  // A separate player's existing saves earn the same one-time rewards on reopening.
  const context=await browser.createIncognitoBrowserContext(),legacy=await newPage(context);
  await legacy.evaluateOnNewDocument(()=>{
   const ids=['00-01','00-02','00-03',...['01','02','03'].flatMap(chapter=>[1,2,3,4].map(stage=>chapter+'-0'+stage))];
   if(!localStorage.getItem('seeded')){
    localStorage.setItem('seeded','1');localStorage.setItem('design-block-drill.story.v1',JSON.stringify({completedStages:ids,started:true}));
    localStorage.setItem('report-drill.cleared-chapters.v1',JSON.stringify(['watermark','approval-button']));
   }
  });
  await legacy.goto(base+'design-block-drill/',{waitUntil:'domcontentloaded'});await waitCoins(legacy,42);
  await legacy.reload({waitUntil:'domcontentloaded'});await waitCoins(legacy,42);
  await legacy.goto(base+'report-drill/',{waitUntil:'domcontentloaded'});await waitCoins(legacy,62);
  await legacy.reload({waitUntil:'domcontentloaded'});await waitCoins(legacy,62);
  assert.deepEqual(errors,[]);
  await page.goto('about:blank');await legacy.goto('about:blank');await page.setRequestInterception(false);await legacy.setRequestInterception(false);
  console.log('PASS: chapter completion hooks, 10 coins each, partial chapters, all seven chapters, reload/replay deduplication and existing-save rewards.');
 }finally{await browser?.close();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);process.exitCode=1;});
