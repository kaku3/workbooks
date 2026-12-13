const assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const puppeteer=require('puppeteer');
const root=path.resolve(__dirname,'../..'),KEY='workbooks-town:gacha-v1';
const types={'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.wav':'audio/wav','.mp3':'audio/mpeg','.ogg':'audio/ogg'};
(async()=>{
 const server=http.createServer((req,res)=>{
  try{
   let name=decodeURIComponent(new URL(req.url,'http://localhost').pathname).replace(/^\/workbooks\//,'/docs/');
   let target=path.resolve(root,'.'+name);
   if(!target.startsWith(root+path.sep)){res.writeHead(403).end();return;}
   if(fs.statSync(target).isDirectory())target=path.join(target,'index.html');
   res.setHeader('Content-Type',types[path.extname(target)]||'application/octet-stream');fs.createReadStream(target).pipe(res);
  }catch{res.writeHead(404).end();}
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));let browser;
 try{
  browser=await puppeteer.launch({executablePath:process.env.TOWN_BROWSER||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,pipe:true});
  const page=await browser.newPage(),errors=[];page.on('pageerror',error=>errors.push(String(error)));
  await page.evaluateOnNewDocument(()=>{
   localStorage.setItem('workbooks-howto-design-layer-drill-v1','seen');
   localStorage.setItem('workbooks-town:sound-v1',JSON.stringify({enabled:false,bgm:.2,se:.4,ambient:.15}));
  });
  const origin=`http://127.0.0.1:${server.address().port}`;
  let destination=null;
  await page.setRequestInterception(true);
  page.on('request',req=>{
   if(req.isNavigationRequest()&&new URL(req.url()).pathname===destination)void req.respond({status:200,contentType:'text/html',body:'<title>TOWN destination</title>'}).catch(()=>{});
   else if(req.url().startsWith(origin))void req.continue().catch(()=>{});
   else void req.abort().catch(()=>{});
  });
  const notice='.town-coin-notice';
  async function lesson(correct){
   await page.evaluate(()=>{resetHome();document.querySelector('#start5').click();});
   for(let i=0;i<5;i++){
    await page.evaluate(ok=>{
     const answer=ok?current.answer:data.levels.find(level=>level.id!==current.answer).id;
     document.querySelector(`#zones [data-level="${answer}"]`).click();
     document.querySelector('#next').click();
    },i<correct);
   }
   await page.waitForFunction(()=>!document.querySelector('#resultView').hidden);
   await page.evaluate(()=>townCoinModule);
  }
  async function opened(amount,balance){
   await page.waitForFunction((selector,amount,balance)=>{
    const n=document.querySelector(selector);return n?.textContent.includes(`ガチャコイン ${amount} 枚入手`)&&n.textContent.includes(`現在の所持コイン：${balance}枚`);
   },{},notice,amount,balance);
   await page.waitForFunction(()=>getComputedStyle(document.querySelector('.town-coin-notice')).position==='fixed');
  }
  for(const [url,moduleURL,townPath] of [
   ['/23_design-layer-drill/src/','/27_town/src/scripts/gacha-state.js','/27_town/src/'],
   ['/workbooks/design-layer-drill/','/workbooks/town/scripts/gacha-state.js','/workbooks/town/']]){
   await page.goto(origin+url,{waitUntil:'domcontentloaded'});
   await page.waitForSelector('#zones button');
   await page.evaluate(key=>localStorage.removeItem(key),KEY);
   await lesson(3);await opened(1,3);
   assert.equal(await page.$eval(`${notice} a`,a=>a.href),origin+townPath+'?from=design-layer-drill');
   assert.equal(await page.$eval(`${notice} button`,b=>b.parentElement.tagName),'ASIDE','close is outside link');
   // Aggregate the actual one-coin upgrade, never the previous reward again.
   await lesson(5);await opened(2,4);await lesson(5);await opened(2,4);
   await page.evaluate(async moduleURL=>{
    const {showCoinNotice}=await import(new URL('./rewards/coin-notice.js',new URL(moduleURL,location.href)));
    const receipt={eventId:'same-receipt',workbookId:'design-layer-drill',amount:1};
    showCoinNotice(receipt);showCoinNotice(receipt);
   },moduleURL);
   await opened(3,4);
   for(const width of [320,390,1440]){
    await page.setViewport({width,height:900});
    const geometry=await page.evaluate(()=>{
     const n=document.querySelector('.town-coin-notice'),c=n.querySelector('button'),b=n.querySelector('a');
     const r=c.getBoundingClientRect(),title=n.querySelector('strong').getBoundingClientRect();
     return {scroll:document.documentElement.scrollWidth,w:innerWidth,buttonWidth:r.width,buttonHeight:r.height,overlap:title.right>r.left&&title.top<r.bottom&&title.bottom>r.top,link:b.getBoundingClientRect().width,gradient:getComputedStyle(n).backgroundImage};
    });
    assert(geometry.scroll<=geometry.w+1);assert(geometry.buttonWidth>=44&&geometry.buttonHeight>=44);assert(!geometry.overlap);assert.match(geometry.gradient,/linear-gradient/);
   }
   // Another tab consumes coins: update existing notice, never open a new one.
   const other=await browser.newPage();await other.goto(origin+url,{waitUntil:'domcontentloaded'});
   await other.evaluate(async moduleURL=>{await (await import(moduleURL)).transactGacha({type:'draw'});},moduleURL);
   await other.close();await page.bringToFront();await opened(3,1);
   assert.equal(await page.$(`${notice} a`),null);assert.match(await page.$eval(notice,n=>n.textContent),/あと2枚/);
   // Same-tab transaction immediately updates the balance too.
   await page.evaluate(async moduleURL=>{await (await import(moduleURL)).rewardWorkbook('shiten-drill',{correct:5,count:5});},moduleURL);
   await opened(3,3);
   await page.click(`${notice} button`);assert.equal(await page.$(notice),null);assert.equal(new URL(page.url()).pathname,url);
   await page.reload({waitUntil:'domcontentloaded'});await page.waitForSelector('#zones button');assert.equal(await page.$(notice),null);
   // Below threshold, no anchor exists. A silent reconciliation cannot notify.
   await page.evaluate(async moduleURL=>{
    const m=await import(moduleURL),s=m.initialGacha();s.coins=0;localStorage.setItem(m.GACHA_KEY,JSON.stringify(s));
    await m.rewardWorkbook('design-layer-drill',{correct:3,count:5},new Date(),{notify:false});
   },moduleURL);
   assert.equal(await page.$(notice),null);
   await page.evaluate(key=>localStorage.removeItem(key),KEY);
   await page.evaluate(async moduleURL=>{const m=await import(moduleURL),s=m.initialGacha();s.coins=0;localStorage.setItem(m.GACHA_KEY,JSON.stringify(s));},moduleURL);
   await lesson(3);await opened(1,1);assert.equal(await page.$(`${notice} a`),null);
   // Refresh to 2 coins still has no link; a perfect score upgrade reaches 3.
   await page.evaluate(async moduleURL=>{await (await import(moduleURL)).rewardWorkbook('shiten-drill',{correct:3,count:5});},moduleURL);
   await opened(1,2);assert.equal(await page.$(`${notice} a`),null);
   await lesson(5);await opened(2,3);
   // Recheck on click, even if a balance change has not emitted an event.
   const stayed=await page.evaluate(key=>{
    const s=JSON.parse(localStorage.getItem(key));s.coins=0;localStorage.setItem(key,JSON.stringify(s));
    const a=document.querySelector('.town-coin-notice a');return !a.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true}));
   },KEY);
   assert(stayed);await opened(2,0);assert.equal(await page.$(`${notice} a`),null);
   await page.evaluate(key=>{localStorage.setItem(key,'broken');window.dispatchEvent(new StorageEvent('storage',{key}));},KEY);
   assert.match(await page.$eval(notice,n=>n.textContent),/所持数を確認できません/);
   assert.equal(await page.$(`${notice} a`),null);
   await page.evaluate(key=>{
    const s={version:1,firstDay:'2026-01-01',coins:3,grants:{},owned:{},history:[]};localStorage.setItem(key,JSON.stringify(s));window.dispatchEvent(new StorageEvent('storage',{key}));
   },KEY);
   await opened(2,3);
   destination=townPath;
   await Promise.all([page.waitForNavigation(),page.click(`${notice} a`)]);
   assert.equal(page.url(),origin+townPath+'?from=design-layer-drill');
   destination=null;
  }
  assert.deepEqual(errors,[]);
  await page.goto('about:blank',{waitUntil:'networkidle0'});
  page.removeAllListeners('request');await page.setRequestInterception(false);
  console.log('PASS: real five-question completion, deltas, aggregation, 0/1/2/3 coin boundary, cross-tab and same-tab updates, close, reload, click recheck, source/public URLs and 320/390/1440px layout.');
 }finally{await browser?.close();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);process.exitCode=1;});
