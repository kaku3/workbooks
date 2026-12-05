const assert=require('node:assert/strict'),puppeteer=require('puppeteer');
const {createServer}=require('../tools/serve.cjs');
(async()=>{
 const server=createServer({development:false});await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));let browser;
 try{
  browser=await puppeteer.launch({executablePath:process.env.TOWN_BROWSER||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,pipe:true});
  const page=await browser.newPage(),errors=[];page.on('pageerror',error=>errors.push(String(error)));
  await page.setRequestInterception(true);page.on('request',request=>new URL(request.url()).hostname==='127.0.0.1'?request.continue():request.abort());
  for(const slug of ['design-layer-drill','jyunban-drill','organize-drill']){
   const url=`http://127.0.0.1:${server.address().port}/workbooks/${slug}/howto.html`;
   await page.setViewport({width:1280,height:900});await page.goto(url,{waitUntil:'domcontentloaded'});
   await page.$eval('[data-intro-demo]',node=>node.scrollIntoView({block:'center'}));
   await page.waitForFunction(()=>document.querySelector('[data-intro-demo]').dataset.state==='after');
   await page.click('[data-demo-toggle]');assert.equal(await page.$eval('[data-intro-demo]',node=>node.dataset.state),'before');
   await page.$eval('h1',node=>node.scrollIntoView());await page.$eval('[data-intro-demo]',node=>node.scrollIntoView({block:'center'}));
   await new Promise(resolve=>setTimeout(resolve,100));assert.equal(await page.$eval('[data-intro-demo]',node=>node.dataset.state),'before','auto demonstration only runs once');
   assert.equal(await page.evaluate(()=>localStorage.length),0,'preview does not write records');
   await page.setJavaScriptEnabled(false);await page.setViewport({width:390,height:844});await page.goto(url,{waitUntil:'domcontentloaded'});
   assert.equal(await page.$eval('[data-intro-demo]',node=>node.getBoundingClientRect().height>0&&getComputedStyle(node).opacity==='1'),true,'static demonstration remains readable without JS');
   assert.equal(await page.$eval('.howto-intro-notes',node=>node.open),false);await page.click('.howto-intro-notes>summary');assert.equal(await page.$eval('.howto-intro-notes',node=>node.open),true);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
   await page.setJavaScriptEnabled(true);console.log(`PASS: ${slug} one-shot animation, manual reset, no records, no-JS reading`);
  }
  assert.deepEqual(errors,[]);
 }finally{await browser?.close();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);process.exitCode=1;});
