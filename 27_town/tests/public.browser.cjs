const assert=require('node:assert/strict');
const puppeteer=require('puppeteer');
const {createServer}=require('../tools/serve.cjs');

(async()=>{
  const server=createServer({development:false});
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  let browser;
  try {
    browser=await puppeteer.launch({executablePath:process.env.TOWN_BROWSER||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
      headless:true,pipe:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
    const page=await browser.newPage(),errors=[];
    page.on('pageerror',error=>errors.push(String(error)));
    const base=`http://127.0.0.1:${server.address().port}/workbooks/town/`;
    for(const viewport of [{width:1440,height:900},{width:390,height:844}]) {
      await page.setViewport(viewport);
      await page.goto(base+'?debug=1&at=2000-01-01T03:00',{waitUntil:'domcontentloaded'});
      await page.waitForFunction(()=>document.querySelector('#town-status').hidden);
      assert.equal(await page.evaluate(()=>typeof window.workbooksTownDebug),'undefined');
      assert.equal(await page.$('#town-metrics'),null);
      assert.equal(await page.$('#town-time-controls'),null);
      assert.equal(await page.$('body.town-unavailable'),null);
      assert.equal(await page.$eval('#town-time',time=>new Date(time.dateTime).getFullYear()),new Date().getFullYear());
      await page.click('#nav button:nth-child(2)');
      await page.waitForFunction(()=>document.querySelector('#fixedPlate').classList.contains('is-travelling'));
      await page.waitForFunction(()=>!document.querySelector('#fixedPlate').classList.contains('is-travelling'),{timeout:20000});
      assert.equal(await page.$eval('#fixedPlate',plate=>getComputedStyle(plate).visibility),'visible');
      await page.click('#all');
      assert.equal(await page.$eval('#catalog',dialog=>dialog.open),true);
      await page.click('#catalogClose');
      console.log(`PASS ${viewport.width}: published scene, navigation, catalog, device time, no development controls`);
    }
    for(const name of ['scripts/diagnostics.js','scripts/dev.css','data/README.md']) {
      const response=await fetch(base+name);assert.equal(response.status,404);
    }
    assert.deepEqual(errors,[]);
  } finally {if(browser)await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);process.exitCode=1;});
