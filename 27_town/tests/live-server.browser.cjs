const assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const puppeteer=require('puppeteer');
const root=path.resolve(__dirname,'../..');
const types={'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8','.css':'text/css','.json':'application/json','.webmanifest':'application/manifest+json','.svg':'image/svg+xml','.png':'image/png'};
(async()=>{
  const server=http.createServer((req,res)=>{
    try{
      let target=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));
      if(!target.startsWith(root+path.sep)){res.writeHead(403).end();return;}
      if(fs.statSync(target).isDirectory())target=path.join(target,'index.html');
      res.setHeader('Content-Type',types[path.extname(target)]||'application/octet-stream');fs.createReadStream(target).pipe(res);
    }catch{res.writeHead(404,{'Content-Type':'text/html'}).end('<h1>Not Found</h1>');}
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  let browser;
  try{
    browser=await puppeteer.launch({executablePath:process.env.TOWN_BROWSER||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,pipe:true});
    const page=await browser.newPage(),errors=[],dataResponses=[];
    page.on('pageerror',error=>errors.push(String(error)));
    page.on('response',res=>{if(res.url().endsWith('/assets/content-data.js'))dataResponses.push({url:res.url(),status:res.status(),type:res.headers()['content-type']});});
    await page.setRequestInterception(true);
    page.on('request',req=>req.url().includes('/scripts/engine.js')||req.url().includes('gc.zgo.at')?req.abort():req.continue());
    const origin=`http://127.0.0.1:${server.address().port}`;
    for(const pathname of ['/27_town/src/index.html','/docs/town/index.html']){
      await page.goto(origin+pathname,{waitUntil:'domcontentloaded'});
      await page.waitForSelector('#catalog-groups .catalog-stop');
      assert.ok(await page.evaluate(()=>Array.isArray(window.workbooksContent.categories)));
      await page.click('#all');
      assert.equal(await page.$$eval('#catalog-groups a[data-workbook-id]',links=>links.length),11);
      const link=await page.$eval('#catalog-groups a[data-workbook-id]',link=>link.href);
      assert.ok(link.startsWith(origin+'/docs/'));
      assert.equal((await fetch(link)).status,200);
      assert.equal(await page.$eval('#town-settings a',link=>link.href),origin+'/docs/index.html');
      assert.ok(await page.$eval('#catalog-groups img',image=>image.src.startsWith(location.origin+'/docs/')));
      await page.$eval('#catalogClose',button=>button.click());
      const source=await page.evaluate(()=>import('./scripts/return-source.js').then(({returningShop})=>{
        history.replaceState(null,'','?from=jyunban-drill');return import('./scripts/data.js').then(({shops})=>returningShop(shops));
      }));
      assert.equal(source,1);
      await page.evaluate(()=>document.body.classList.remove('town-loading','town-unavailable'));
      for(const width of [320,390,650,651,800,875,1000,1100,1101,1315,1440]){
        await page.setViewport({width,height:844});
        const geometry=await page.evaluate(()=>{
          const rect=e=>{const r=e.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom};};
          return {header:rect(document.querySelector('#town-hud>header')),nav:rect(document.querySelector('#nav')),
            buttons:[...document.querySelectorAll('#town-hud button')].map(rect),viewport:innerWidth,page:document.documentElement.scrollWidth};
        });
        const overlap=(a,b)=>a.left<b.right-.5&&a.right>b.left+.5&&a.top<b.bottom-.5&&a.bottom>b.top+.5;
        assert.equal(overlap(geometry.header,geometry.nav),false,`${pathname} ${width}px: header and navigation cannot overlap`);
        assert(geometry.buttons.every(r=>r.left>=0&&r.right<=width+1),`${width}px: buttons remain inside viewport`);
        for(let i=0;i<geometry.buttons.length;i++)for(let j=i+1;j<geometry.buttons.length;j++)assert.equal(overlap(geometry.buttons[i],geometry.buttons[j]),false,`${width}px: buttons cannot overlap each other`);
        assert(geometry.page<=width+1);
      }
      console.log(`PASS ${pathname}: data JS MIME, catalog, workbook/thumb/index URLs and return source`);
    }
    assert.equal(dataResponses.length,2);
    assert(dataResponses.every(res=>res.status===200&&res.type.startsWith('application/javascript')));
    assert.deepEqual(errors,[]);
  }finally{if(browser)await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);process.exitCode=1;});
