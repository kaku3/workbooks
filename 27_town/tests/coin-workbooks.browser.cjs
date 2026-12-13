const assert=require('node:assert/strict');
const puppeteer=require('puppeteer');
const {createServer}=require('../tools/serve.cjs');
const KEY='workbooks-town:gacha-v1';
(async()=>{
 const server=createServer({development:false});await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));let browser;
 try{
  browser=await puppeteer.launch({executablePath:process.env.TOWN_BROWSER||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,pipe:true});
  const page=await browser.newPage(),errors=[];page.on('pageerror',error=>errors.push(String(error)));
  await page.setViewport({width:1440,height:900});
  const base=`http://127.0.0.1:${server.address().port}/workbooks/`;
  await page.setRequestInterception(true);page.on('request',request=>request.url().startsWith(base)?request.continue():request.abort());
  await page.evaluateOnNewDocument(()=>{
   localStorage.setItem('workbooks-howto-shiten-drill-v1','seen');localStorage.setItem('guide_shown','1');localStorage.setItem('thinklab-visited','true');
   localStorage.setItem('typingGameVolumeSettings',JSON.stringify({bgm:0,se:0}));
  });
  const state=()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)),KEY);
  const coins=async()=>((await state())?.coins??2);
  async function waitCoins(expected){await page.waitForFunction((key,n)=>JSON.parse(localStorage.getItem(key))?.coins===n,{},KEY,expected);}
  async function notice(amount,balance,id){
   await page.waitForFunction((amount,balance)=>{const n=document.querySelector('.town-coin-notice');return n?.textContent.includes(`ガチャコイン ${amount} 枚入手`)&&n.textContent.includes(`現在の所持コイン：${balance}枚`);},{},amount,balance);
   assert.equal(await page.$eval('.town-coin-notice a',a=>a.href),base+'town/?from='+id);
   await page.click('.town-coin-notice-close');
  }
  await page.goto(base+'shiten-drill/',{waitUntil:'domcontentloaded'});
  async function classify(correctCount){
   await page.click('#shortPractice');
   for(let i=0;i<5;i++){
    const answer=await page.evaluate(()=>DRILL_CLASSIFY[clCurrent].wrong);
    await page.$eval(`#clSentences [data-index="${i<correctCount?answer:(answer+1)%3}"]`,button=>button.click());
    await page.$eval('#clNextPreview',button=>button.click());
   }
  }
  await classify(2);assert.equal(await coins(),2,'40 percent gives no reward');
  await classify(3);await waitCoins(3);await notice(1,3,'shiten-drill');
  await page.reload({waitUntil:'domcontentloaded'});assert.equal(await coins(),3,'restoring results never rewards again');
  await classify(5);await waitCoins(4);
  await classify(5);assert.equal(await coins(),4,'a repeated perfect score cannot exceed the daily maximum');
  await page.goto(base+'think-lab-from-buggy-code/',{waitUntil:'domcontentloaded'});
  await page.waitForSelector('#code-input').catch(async error=>{console.error(errors,await page.evaluate(()=>document.body.innerText));throw error;});await page.waitForSelector('.run-error');
  await page.evaluate(()=>document.querySelectorAll('dialog[open]').forEach(dialog=>dialog.close()));
  assert.equal(await coins(),4,'automatic initial execution gives no coin');
  async function code(value){
   await page.click('#editor-tab-code');
   await page.$eval('#code-input',(node,text)=>{
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(node,text);
    node.dispatchEvent(new Event('input',{bubbles:true}));
   },value);
   await page.click('[data-run-button]');
  }
  await code('function calculateTotal(price, quantity) { return 0; }');assert.equal(await coins(),4);
  await code('function greet(name) { console.log("Hello, " + name); }');await waitCoins(5);await notice(1,5,'think-lab-from-buggy-code');
  await page.click('[data-run-button]');assert.equal(await coins(),5);
  await page.reload({waitUntil:'domcontentloaded'});await page.waitForSelector('#code-input');assert.equal(await coins(),5,'restored clears are not rewarded twice');
  await page.goto(base+'it-business-mail-typing/',{waitUntil:'domcontentloaded'});
  await page.waitForSelector('.timecard-close',{visible:true});await page.click('.timecard-close');await page.click('#reply-btn');
  await page.waitForFunction(()=>document.activeElement.id==='input-area');
  async function finishEmail(wrong){
   await page.evaluate(wrong=>{
    // Exercise the real input and Enter handlers through a short two-line email.
    lines=['abc','def'];currentLineIndex=0;
    const type=text=>{inputArea.value=text;inputArea.dispatchEvent(new Event('input',{bubbles:true}));};
    const enter=()=>inputArea.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}));
    type('x'.repeat(wrong));type('');type('abc');enter();type('def');enter();
   },wrong);
  }
  await finishEmail(5);assert.equal(await coins(),5,'6/11 typed correctly gives no reward');
  assert.equal(await page.evaluate(()=>calculateAccuracy()),54,'accuracy includes corrected mistakes and does not round up across reward thresholds');
  await page.evaluate(()=>prepareGame());
  await finishEmail(4);await waitCoins(8);await notice(3,8,'it-business-mail-typing');
  assert.equal(await page.evaluate(()=>calculateAccuracy()),60);
  await page.evaluate(()=>prepareGame());await finishEmail(0);await waitCoins(11);
  await page.evaluate(()=>prepareGame());await finishEmail(0);assert.equal(await coins(),11,'typing caps the perfect-score reward at six coins per day');
  assert.deepEqual((await state()).grants[Object.keys((await state()).grants)[0]].workbooks.sort(),['shiten-drill','it-business-mail-typing'].sort());
  assert.deepEqual((await state()).thinkLabRewards,['syntax_error']);
  assert.deepEqual(errors,[]);await page.goto('about:blank');await page.setRequestInterception(false);
  console.log('PASS: three new workbook completions, score boundary, daily limit, restored results and automatic runs.');
 }finally{await browser?.close();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);process.exitCode=1;});
