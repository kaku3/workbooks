const assert=require('node:assert/strict'),path=require('node:path'),{pathToFileURL}=require('node:url');
const puppeteer=require('puppeteer');
(async()=>{
 const project=path.resolve(__dirname,'../../14_バグコードで学ぶ論理的思考/30_src');
 const {createServer}=await import(pathToFileURL(path.join(project,'node_modules/vite/dist/node/index.js')).href);
 const server=await createServer({root:project,configFile:path.join(project,'vite.config.ts'),server:{host:'127.0.0.1',port:0}});
 await server.listen();let browser;
 try{
  browser=await puppeteer.launch({executablePath:process.env.TOWN_BROWSER||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,pipe:true});
  const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(String(e)));
  const base=`http://127.0.0.1:${server.httpServer.address().port}`;
  await page.setRequestInterception(true);page.on('request',r=>r.url().startsWith(base)?r.continue():r.abort());
  await page.evaluateOnNewDocument(()=>{
   localStorage.setItem('thinklab-visited','true');
   localStorage.setItem('workbooks-town:sound-v1',JSON.stringify({enabled:false,bgm:.2,se:.4,ambient:.15}));
  });
  await page.setViewport({width:1440,height:900});
  await page.goto(base+'/',{waitUntil:'domcontentloaded'});await page.waitForSelector('#code-input');await page.waitForSelector('.run-error');
  await page.evaluate(()=>document.querySelectorAll('dialog[open]').forEach(d=>d.close()));
  await page.click('#editor-tab-code');
  await page.$eval('#code-input',node=>{
   Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(node,'function greet(name) { console.log("Hello, " + name); }');
   node.dispatchEvent(new Event('input',{bubbles:true}));
  });
  await page.click('[data-run-button]');await page.waitForSelector('.town-coin-notice a');
  await page.waitForFunction(()=>getComputedStyle(document.querySelector('.town-coin-notice')).position==='fixed');
  const town=await page.$eval('.town-coin-notice a',n=>n.href);
  assert.equal(town,base+'/27_town/src/?from=think-lab-from-buggy-code');
  for(const width of [320,390,1440]){
   await page.setViewport({width,height:900});
   assert(await page.$eval('.town-coin-notice',n=>n.getBoundingClientRect().bottom<=(document.querySelector('.status-bar')?.getBoundingClientRect().top??innerHeight)+1));
   assert(await page.$eval('.town-coin-notice-card',n=>{const r=n.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth+1;}));
  }
  await page.click('.town-coin-notice-close');
  // Existing logs may be reconciled, but never announced as a fresh clear.
  await page.evaluate(()=>localStorage.removeItem('workbooks-town:gacha-v1'));
  await page.reload({waitUntil:'domcontentloaded'});await page.waitForSelector('#code-input');
  await page.waitForFunction(()=>JSON.parse(localStorage.getItem('workbooks-town:gacha-v1'))?.coins===3);
  assert.equal(await page.$('.town-coin-notice'),null);
  // Direct TOWN sources have an existing one-off +100 debug gift. Disable it
  // for this wallet-continuity assertion, without changing the application.
  const destination=new URL(town);destination.searchParams.set('debugCoins','0');
  await page.goto(destination.href,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>document.querySelector('#town-coin-count')?.textContent==='3',{timeout:10000}).catch(async error=>{
   console.error({errors,body:(await page.$eval('body',n=>n.textContent)).slice(0,600),wallet:await page.evaluate(()=>localStorage.getItem('workbooks-town:gacha-v1'))});throw error;
  });
  assert.deepEqual(errors,[]);
  console.log('PASS: ThinkLab Vite completion, shared notice/CSS, 320/390/1440px, footer offset, silent reconciliation, same-origin TOWN and shared balance.');
  await page.goto('about:blank',{waitUntil:'networkidle0'});page.removeAllListeners('request');await page.setRequestInterception(false);
 }finally{await browser?.close();await server.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
