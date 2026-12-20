const assert=require('node:assert/strict');
const puppeteer=require('puppeteer');
const {createServer}=require('../../27_town/tools/serve.cjs');
const KEY='workbooks-town:gacha-v1';
(async()=>{
  const server=createServer({development:false});await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));let browser;
  try {
    browser=await puppeteer.launch({executablePath:process.env.TOWN_BROWSER||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,pipe:true});
    const page=await browser.newPage(),errors=[];page.on('pageerror',error=>errors.push(String(error)));
    const base=`http://127.0.0.1:${server.address().port}/workbooks/`;
    await page.setRequestInterception(true);page.on('request',request=>request.url().startsWith(base)?request.continue():request.abort());
    await page.goto(base+'clearer-explanation-drill/');await page.waitForFunction(()=>!document.getElementById('title-screen').hidden);
    const coins=()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key))?.coins??2,KEY);
    async function complete(correct,count=5) {
      await page.evaluate(async({correct,count})=>{
        startCourse(count);stopOpening();
        course.forEach((index,n)=>{
          renderProblem(index);state().chosen=n<correct?problem.answer:problem.options.find(option=>option.id!==problem.answer).id;
          state().sentAt=new Date().toISOString();
        });
        showCourseResult();await rewardTownCoin(correct,count);
      },{correct,count});
    }
    await page.evaluate(()=>{startCourse(5);stopOpening();});assert.equal(await coins(),2,'unfinished work gives no coins');
    await complete(2);assert.equal(await coins(),2,'40 percent gives no reward');
    await complete(3);assert.equal(await coins(),4,'60 percent gives two coins');
    await page.waitForSelector('.town-coin-notice a');
    assert.equal(await page.$eval('.town-coin-notice a',a=>a.href),base+'town/?from=clearer-explanation-drill');
    assert.match(await page.$eval('.town-coin-notice',n=>n.textContent),/ガチャコイン 2 枚入手/);
    await page.waitForFunction(()=>getComputedStyle(document.querySelector('.town-coin-notice')).position==='fixed');
    assert(await page.$eval('.town-coin-notice-card',n=>{const a=n.getBoundingClientRect(),b=document.querySelector('#desktop-dock').getBoundingClientRect();return a.right<=b.left||a.left>=b.right||a.bottom<=b.top||a.top>=b.bottom;}),'notice clears the side dock');
    await page.evaluate(async()=>{showCourseResult();await rewardTownCoin(3,5);});assert.equal(await coins(),4,'reopening results does not repeat the reward');
    await complete(5);assert.equal(await coins(),5,'perfect score grants the remaining daily coin');
    await page.waitForFunction(()=>document.querySelector('.town-coin-notice').textContent.includes('ガチャコイン 3 枚入手'));
    await complete(10,10);assert.equal(await coins(),5,'five and ten question courses share the daily maximum');
    await page.reload();await page.waitForFunction(()=>!document.getElementById('title-screen').hidden);assert.equal(await coins(),5,'reload preserves the balance');
    const progress=await page.evaluate(async()=>{
      const {collectProgress}=await import('../town/scripts/progress-adapters.js');
      return collectProgress([{href:'clearer-explanation-drill/'}],localStorage)[0];
    });
    assert.equal(progress.status,'recorded');assert.equal(progress.metrics[0].value,4);
    assert.deepEqual(errors,[]);
    console.log('PASS: completion-only coins, 60% threshold, perfect-score bonus, daily cap, replay/reload deduplication, town progress');
  } finally {if(browser)await browser.close();server.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
