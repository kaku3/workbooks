const assert=require('node:assert/strict'),path=require('node:path'),os=require('node:os'),puppeteer=require('puppeteer');
const {createServer}=require('../../27_town/tools/serve.cjs');
const everyday=require('../src/data/everyday.json').problems,work=require('../src/data/problems.json').problems;
const key='junban-drill-adaptive-v1',historyKey='junban-drill-history-v1';
async function order(page){await page.evaluate(()=>{const list=document.querySelector('#sentence-list');for(let target=0;target<4;target++){let i=[...list.children].findIndex(card=>Number(card.dataset.sentence)===target);while(i>target){list.children[i].querySelector('[data-move="-1"]').click();i--;}}});}
(async()=>{
 const server=createServer({development:false});await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));let browser;
 try{
  browser=await puppeteer.launch({executablePath:process.env.TOWN_BROWSER||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,pipe:true});
  const context=await browser.createIncognitoBrowserContext(),page=await context.newPage(),errors=[];
  page.on('pageerror',error=>errors.push(String(error)));await page.setViewport({width:1280,height:1000});
  await page.setRequestInterception(true);page.on('request',request=>new URL(request.url()).hostname==='127.0.0.1'?request.continue():request.abort());
  await page.evaluateOnNewDocument(()=>sessionStorage.setItem('workbooks-howto-jyunban-drill-v1','seen'));
  await page._client.send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
  const url=`http://127.0.0.1:${server.address().port}/workbooks/jyunban-drill/`;
  const profile=()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);
  const latest=()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key))[0],historyKey);
  const shown=async pool=>{const title=await page.$eval('#question-title',node=>node.textContent),question=pool.find(q=>q.title===title);assert(question,`Unknown question: ${title}`);return question;};
  await page.goto(url,{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>typeof document.querySelector('#start10-button').onclick==='function'||document.querySelector('#menuOpen').onclick);
  await page.click('#start10-button');const ids=[],levels=[];
  const answers=[true,true,true,false,false,true,true,true,false,true];
  for(let i=0;i<10;i++){
   const question=await shown(everyday);ids.push(question.id);levels.push(question.difficulty);
   assert.match(await page.$eval('#question-counter',node=>node.textContent),new RegExp(`${i+1} / 10`));
   assert.match(await page.$eval('#task-prompt',node=>node.textContent),/出来事/);
   if(answers[i])await order(page);
   await page.click('#submit-answer');const after=JSON.stringify(await profile());
   await page.evaluate(()=>document.querySelector('#submit-answer').click());assert.equal(JSON.stringify(await profile()),after,'one update per answer');
   assert.equal((await shown(everyday)).id,question.id,'answer does not replace the current problem');
   await page.click('#next-question');
  }
  assert.deepEqual(levels,[1,1,1,2,2,1,1,1,2,2]);assert.equal(new Set(ids).size,10);
  let record=await latest();assert.equal(record.selectionMode,'adaptive');assert.equal(record.collection,'everyday');assert.deepEqual(record.answers.map(a=>a.difficulty),levels);assert.equal(record.correct,7);
  assert.match(await page.$eval('#result-score',node=>node.textContent),/7\/10/);
  assert.equal(record.answers.every(a=>a.difficultyVersion===1),true);
  await page.screenshot({path:path.join(os.tmpdir(),'junban-adaptive-result.png')});
  const beforeReplay=JSON.stringify(await profile());await page.click('#same-again-button');const repeated=[];
  for(let i=0;i<10;i++){repeated.push((await shown(everyday)).id);await order(page);await page.click('#submit-answer');await page.click('#next-question');}
  assert.deepEqual(repeated,ids);assert.equal(JSON.stringify(await profile()),beforeReplay,'fixed replay is not adaptive');assert.equal((await latest()).selectionMode,'replay');
  const expectedDaily=await page.evaluate(pool=>{const now=new Date(),day=Date.UTC(now.getFullYear(),now.getMonth(),now.getDate())/86400000;return pool[(Math.imul(day,2654435761)>>>0)%pool.length].id;},work);
  await page.click('#result-daily-button');assert.equal((await shown(work)).id,expectedDaily);await order(page);await page.click('#submit-answer');await page.click('#next-question');
  assert.equal(JSON.stringify(await profile()),beforeReplay,'daily does not change adaptive state');assert.equal((await latest()).selectionMode,'daily');
  const seeded=await profile();seeded.collections.everyday.targetLevel=2;seeded.collections.everyday.correctStreak=2;seeded.collections.everyday.wrongStreak=0;
  await page.evaluate(({key,value})=>localStorage.setItem(key,JSON.stringify(value)),{key,value:seeded});await page.reload({waitUntil:'domcontentloaded'});await page.waitForFunction(()=>document.querySelector('#menuOpen').onclick);
  await page.click('#start5-button');
  for(let i=0;i<5;i++){
   assert.equal((await shown(everyday)).difficulty,2);
   if(i===0){await page.click('#hint-button');await order(page);}else if(i===2)await order(page);
   await page.click('#submit-answer');
   if(i===0){const p=(await profile()).collections.everyday;assert.equal(p.targetLevel,2);assert.equal(p.correctStreak,0);}
   await page.click('#next-question');
  }
  assert.equal((await profile()).collections.everyday.targetLevel,1);await page.click('#again-button');assert.equal((await shown(everyday)).difficulty,1);
  await page.click('#menuOpen');assert.equal(await page.$eval('#menuWork',node=>node.disabled),true);
  page.once('dialog',dialog=>dialog.accept());await page.click('#menuHome');
  const everydayState=JSON.stringify((await profile()).collections.everyday);
  await page.click('#menuOpen');await page.click('#menuWork');assert.equal(await page.$eval('[data-collection="work"]',node=>node.getAttribute('aria-pressed')),'true');
  await page.click('#start5-button');for(let i=0;i<5;i++){await shown(work);await order(page);await page.click('#submit-answer');await page.click('#next-question');}
  assert.equal((await latest()).collection,'work');assert.equal(JSON.stringify((await profile()).collections.everyday),everydayState);assert.equal((await profile()).collections.work.targetLevel,2);
  await page.reload({waitUntil:'domcontentloaded'});await page.waitForFunction(()=>document.querySelector('#menuOpen').onclick);assert.equal(await page.$eval('[data-collection="work"]',node=>node.getAttribute('aria-pressed')),'true');
  for(const width of [320,390]){
   await page.setViewport({width,height:900});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);await page.screenshot({path:path.join(os.tmpdir(),`junban-collections-${width}.png`)});
  }
  page.once('dialog',dialog=>dialog.accept());await page.click('#clear-history');
  assert.equal(await page.evaluate(key=>localStorage.getItem(key),key),null,'clear records also clears the adaptive profile');
  assert.equal(await page.$eval('[data-collection="everyday"]',node=>node.getAttribute('aria-pressed')),'true');
  assert.deepEqual(errors,[]);
  await context.close();
  const privateContext=await browser.createIncognitoBrowserContext(),privatePage=await privateContext.newPage(),privateErrors=[];
  privatePage.on('pageerror',error=>privateErrors.push(String(error)));
  await privatePage.setRequestInterception(true);privatePage.on('request',request=>new URL(request.url()).hostname==='127.0.0.1'?request.continue():request.abort());
  await privatePage.evaluateOnNewDocument(()=>{sessionStorage.setItem('workbooks-howto-jyunban-drill-v1','seen');Object.defineProperty(window,'localStorage',{get(){throw new DOMException('Storage disabled','SecurityError');}});});
  await privatePage.goto(url,{waitUntil:'domcontentloaded'});await privatePage.waitForFunction(()=>document.querySelector('#menuOpen').onclick);await privatePage.click('#start5-button');
  const privateLevels=[];for(let i=0;i<4;i++){const title=await privatePage.$eval('#question-title',node=>node.textContent);privateLevels.push(everyday.find(q=>q.title===title).difficulty);await order(privatePage);await privatePage.click('#submit-answer');await privatePage.click('#next-question');}
  assert.deepEqual(privateLevels,[1,1,1,2]);assert.deepEqual(privateErrors,[]);await privateContext.close();
  console.log('PASS: lazy adaptive 10/5 questions, hints, carryover, replay/daily isolation, legacy daily IDs, separate collections, 320/390px, restricted storage.');
 }finally{await browser?.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);process.exitCode=1;});
