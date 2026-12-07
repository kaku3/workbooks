const {resolveFile,isServable}=require('./support/paths.cjs');
const fs = require('fs');
const path = require('path');
const http = require('http');
const assert = require('node:assert/strict');
const puppeteer = require('puppeteer');
const root = path.resolve(__dirname, '../../docs');
const types = {'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8','.css':'text/css',
  '.png':'image/png','.ico':'image/x-icon','.mp4':'video/mp4'};
const server = http.createServer((request,response) => {
  const url = new URL(request.url,'http://localhost');
  if (url.pathname === '/workbooks/seed.html') { response.setHeader('Content-Type','text/html'); response.end('<!doctype html><title>Fixture origin</title>'); return; }
  const file = resolveFile(root,decodeURIComponent(url.pathname).replace(/^\/workbooks\//,''));
  if (!isServable(file)) { response.writeHead(403).end(); return; }
  try {
    if (fs.statSync(file).isDirectory() && !url.pathname.endsWith('/')) {
      response.writeHead(301,{Location:url.pathname+'/'+url.search}).end(); return;
    }
    const target=fs.statSync(file).isDirectory()?path.join(file,'index.html'):file;
    response.setHeader('Content-Type',types[path.extname(target)]||'application/octet-stream');
    fs.createReadStream(target).pipe(response);
  } catch { response.writeHead(404).end(); }
});

const seed = {
  'design-layer-drill-history-v1': [{count:5,correct:4,date:'2020-11-30T09:00:00Z'}],
  'design-layer-drill-career-v1': {points:420,correctCount:12,hasPlayed:true},
  'junban-drill-history-v1': [{count:10,correct:7,date:'2020-11-29T10:00:00Z'}],
  'junban-drill-career-v1': {version:1,points:160,correctCount:7,hasPlayed:true},
  'organize-drill-history-v1': [{count:3,correct:2,date:'2020-11-28T10:00:00Z'}],
  'organize-drill-career-v1': {points:85,correctCount:2,hasPlayed:true},
  shiten_answered: [0,1], shiten_classified:[0], shiten_classified_results:{0:'correct'},
  'zukai-drill-progress-v1': {index:1,progressByProblem:{p1:{scored:true,selected:['a'],summary:'保存された説明文'}}},
  bug_platform_learning_log:{p1:{problemId:'p1',attempts:2,cleared:true,lastAttemptTime:Date.parse('2020-11-27T10:00:00Z')}},
  typingGameHistory:[{accuracy:92,rank:'A',date:'2020-11-26T10:00:00Z'}],wage_play_count:5,wage:1100,
  'commu-checker-history':[{date:'2020-11-25T10:00:00Z',r:'encoded',name:'private-name-not-for-display'}],
  'report-drill.cleared-chapters.v1':['watermark'],
  'report-drill.approval-button.v1':{saveVersion:1,caseId:'approval-button',phase:'desk',history:[{time:540}]},
  'design-block-drill.story.v1':{started:true,completedStages:['01-01','01-02'],currentStage:'01-03'}
};

(async()=>{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const base=`http://127.0.0.1:${server.address().port}/workbooks/`;
  let browser;
  try {
    browser=await puppeteer.launch({executablePath:process.env.TOWN_BROWSER||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
      headless:true,pipe:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
    const page=await browser.newPage(),errors=[];
    page.on('pageerror',error=>errors.push(String(error)));
    for(const viewport of [{width:1440,height:900},{width:390,height:844,isMobile:true,hasTouch:true}]){
      await page.setViewport(viewport);
      await page.goto(base+'seed.html');
      await page.evaluate(seed=>{localStorage.clear();for(const [key,value]of Object.entries(seed))localStorage.setItem(key,JSON.stringify(value));},seed);
      await page.goto(base+'town/index.html?debug=1',{waitUntil:'domcontentloaded'});
      await page.waitForFunction(()=>window.workbooksTownDebug?.metrics.readyMs>0);
      assert.equal(await page.$$eval('.progress-badge',badges=>badges.length),20); // Two representations of ten recorded drills.
      await page.click('#all');await page.click('#records-open');
      assert.equal(await page.$$eval('.record-card',cards=>cards.length),11);
      assert.equal(await page.$eval('#records',dialog=>dialog.open),true);
      assert((await page.$eval('[data-record-id="design-layer-drill"]',card=>card.textContent)).includes('420 pt'));
      assert((await page.$eval('[data-record-id="learn-with-ai"]',card=>card.textContent)).includes('未記録'));
      assert((await page.$eval('[data-record-id="report-drill"] .record-open',link=>link.href)).endsWith('/report-drill/?case=approval-button&enter=1'));
      assert((await page.$eval('[data-record-id="design-block-drill"] .record-open',link=>link.href)).endsWith('/design-block-drill/?mode=story'));
      assert((await page.$eval('#records-resume',card=>card.textContent)).includes('最後に記録が残った教材'));
      assert(!(await page.$eval('#records',dialog=>dialog.textContent)).includes('private-name-not-for-display'));
      assert(await page.$eval('#records',dialog=>dialog.scrollWidth<=dialog.clientWidth+1));
      const navRect=await page.$eval('#nav',nav=>nav.getBoundingClientRect().toJSON());
      const quickRect=await page.$eval('.quick',quick=>quick.getBoundingClientRect().toJSON());
      assert(!(navRect.left<quickRect.right && navRect.right>quickRect.left && navRect.top<quickRect.bottom && navRect.bottom>quickRect.top));
      const snapshot=await page.evaluate(keys=>Object.fromEntries(keys.map(key=>[key,localStorage.getItem(key)])),Object.keys(seed));
      await page.click('#records-refresh');
      assert.deepEqual(await page.evaluate(keys=>Object.fromEntries(keys.map(key=>[key,localStorage.getItem(key)])),Object.keys(seed)),snapshot);
      await page.screenshot({path:path.join(require('os').tmpdir(),`workbooks-progress-${viewport.width}.png`)});

      // Follow a real link to the static review curriculum, then return.
      await Promise.all([page.waitForNavigation({waitUntil:'domcontentloaded'}),page.click('[data-record-id="learn-with-ai"] .record-open')]);
      await page.evaluate(()=>history.back());
      // BFCache restores do not fire DOMContentLoaded in modern Chromium.
      await page.waitForFunction(()=>location.pathname.endsWith('/town/index.html')&&document.querySelector('#records-open'));
      if(!await page.$eval('#records',dialog=>dialog.open))await page.click('#records-open');
      assert((await page.$eval('#records-resume',card=>card.textContent)).includes('最近、街から開いた教材'));
      assert.equal(await page.$eval('[data-record-id="learn-with-ai"] .record-status',status=>status.textContent),'未記録');
      assert.deepEqual(await page.evaluate(keys=>Object.fromEntries(keys.map(key=>[key,localStorage.getItem(key)])),Object.keys(seed)),snapshot);

      // A second tab's write is reflected without modifying any other saves.
      const second=await browser.newPage();await second.goto(base+'seed.html');
      await second.evaluate(()=>localStorage.setItem('design-layer-drill-career-v1',JSON.stringify({points:999,hasPlayed:true,correctCount:12})));
      await page.bringToFront();
      await page.waitForFunction(()=>document.querySelector('[data-record-id="design-layer-drill"]').textContent.includes('999 pt'));
      await second.close();
      await page.evaluate(()=>{localStorage.setItem('design-layer-drill-history-v1','{broken');localStorage.setItem('shiten_classified','{}');});
      await page.click('#records-refresh');
      assert((await page.$eval('[data-record-id="design-layer-drill"] .record-status',e=>e.textContent)).includes('一部'));
      assert.equal(await page.evaluate(()=>localStorage.getItem('design-layer-drill-history-v1')),'{broken');
      await page.click('#records-close');
      await page.click('#catalogClose');
      await page.keyboard.press('ArrowRight');
      await page.waitForFunction(()=>window.workbooksTownDebug.state().goal>0);
      console.log(`PASS ${viewport.width}: all records, metrics, resume routes, badges, no save changes, real navigation/back, cross-tab refresh, malformed saves, responsive layout`);
    }
    const context=await browser.createIncognitoBrowserContext();
    const empty=await context.newPage();
    await empty.goto(base+'town/index.html',{waitUntil:'domcontentloaded'});
    await empty.waitForSelector('#records-list .record-card');
    assert.equal(await empty.$$('.progress-badge').then(badges=>badges.length),0);
    const denied=await context.newPage();
    await denied.evaluateOnNewDocument(()=>Object.defineProperty(window,'localStorage',{get(){throw new DOMException('Blocked','SecurityError');}}));
    await denied.goto(base+'town/index.html',{waitUntil:'domcontentloaded'});
    await denied.waitForSelector('#records-list .record-card');
    await denied.click('#all');await denied.click('#records-open');
    assert((await denied.$eval('#records-summary',p=>p.textContent)).includes('読み取れません'));
    assert.equal(await denied.$$('.progress-badge').then(badges=>badges.length),0);
    assert.deepEqual(errors,[]);
    console.log('PASS: new browser and denied storage retain access to all workbooks');
  }finally{if(browser)await browser.close();server.closeAllConnections();server.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
