const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const puppeteer=require('puppeteer');
const {createServer}=require('../tools/serve.cjs');

(async()=>{
  const server=createServer({development:false});
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  let browser;
  try{
    browser=await puppeteer.launch({executablePath:process.env.TOWN_BROWSER||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
      headless:true,pipe:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
    // Reproduce the earlier data module, which relied on a classic script in HTML.
    const oldData=fs.readFileSync(path.resolve(__dirname,'../../docs/town/scripts/data.js'),'utf8')
      .replace(/^await import\(new URL\('assets\/content-data.js',contentBase\).href\);\r?\n/m,'');
    for(const legacy of [false,true]){
      const page=await browser.newPage(),errors=[];
      page.on('pageerror',error=>errors.push(String(error)));
      await page._client.send('Network.setBypassServiceWorker',{bypass:true});
      await page.setRequestInterception(true);
      page.on('request',request=>{
        if(legacy&&request.url().endsWith('/scripts/data.js')){
          request.respond({status:200,contentType:'application/javascript',body:oldData});
        }else if(request.url().endsWith('/scripts/engine.js'))request.abort();
        else request.continue();
      });
      await page.goto(`http://127.0.0.1:${server.address().port}/workbooks/town/`,{waitUntil:'networkidle0'});
      assert.deepEqual(errors,[],legacy?'cached legacy data module':'current data module');
      assert(await page.evaluate(()=>Array.isArray(window.workbooksContent?.categories)));
      await page.click('#all');
      assert.equal(await page.$eval('#catalog',dialog=>dialog.open),true);
      assert(await page.$$eval('#catalogItems a.product',items=>items.length>0));
      console.log('PASS: publication catalog with '+(legacy?'legacy cached':'current')+' data module');
      await page.close();
    }
    const page=await browser.newPage(),errors=[];
    page.on('pageerror',error=>errors.push(String(error)));
    const base=`http://127.0.0.1:${server.address().port}/workbooks/town/`;
    await page.goto(base,{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>!!navigator.serviceWorker.controller&&document.querySelector('#town-status').hidden,{timeout:60000});
    assert.equal(await page.$('body.town-unavailable'),null);
    // Mark installed HTML; an online navigation must keep using this generation
    // together with its cached scripts, rather than replacing HTML independently.
    await page.evaluate(async()=>{
      const cache=await caches.open((await caches.keys()).find(key=>key.startsWith('workbooks-town-')));
      const url=new URL('./index.html',location.href).href,response=await cache.match(url);
      const html=(await response.text()).replace('<head>','<head><meta name="installed-publication" content="yes">');
      await cache.put(url,new Response(html,{headers:{'Content-Type':'text/html; charset=utf-8'}}));
    });
    for(const offline of [false,true]){
      await page.setOfflineMode(offline);await page.reload({waitUntil:'domcontentloaded'});
      await page.waitForFunction(()=>document.querySelector('#town-status').hidden);
      assert(await page.$('meta[name="installed-publication"]'));
      assert.equal(await page.$('body.town-unavailable'),null);
      await page.click('#all');assert.equal(await page.$eval('#catalog',dialog=>dialog.open),true);
      assert(await page.$$eval('#catalogItems a.product',items=>items.length>0));
      console.log('PASS: installed publication stays consistent '+(offline?'offline':'online')+', 3D and catalog ready');
    }
    assert.deepEqual(errors,[]);await page.close();
  }finally{
    if(browser)await browser.close();server.closeAllConnections();server.close();
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
