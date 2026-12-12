const assert=require('node:assert/strict'),path=require('node:path'),os=require('node:os'),http=require('node:http');
const puppeteer=require('puppeteer');
const {createServer}=require('../tools/serve.cjs');

(async()=>{
  const app=createServer();
  const server=http.createServer((request,response)=>{
    if(request.url.startsWith('/entry-fixture.html')) {
      response.setHeader('Content-Type','text/html');response.end('<!doctype html><title>Destination</title><p>Opened</p>');
    } else app.emit('request',request,response);
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  let browser;
  try {
    browser=await puppeteer.launch({executablePath:process.env.TOWN_BROWSER||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
      headless:true,pipe:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
    const page=await browser.newPage(),errors=[];page.on('pageerror',error=>errors.push(String(error)));
    const base=`http://127.0.0.1:${server.address().port}/workbooks/town/`;
    async function open() {
      await page.goto(base+'?debug=1',{waitUntil:'domcontentloaded'});
      await page.waitForFunction(()=>window.workbooksTownDebug?.metrics.readyMs>0);
      await page.waitForFunction(()=>{const state=window.workbooksTownDebug.state();return !state.arrival.active&&(!state.gacha.camera||document.querySelector('#gacha').open);});
      await page.evaluate(()=>document.querySelectorAll('dialog[open]').forEach(dialog=>dialog.close()));
      await page.waitForFunction(()=>window.workbooksTownDebug.state().gacha.camera===null);
      await page.addStyleTag({content:'#town-time-controls,#town-metrics{display:none!important}'});
    }
    async function instrument(selector) {
      await page.$eval(selector,link=>{link.href='/entry-fixture.html?selected=1#resume';});
      await page.evaluate(()=>{
        const trace=[];
        function sample(){
          const state=window.workbooksTownDebug.state();
          if(state.entry)trace.push({index:state.entry.index,phase:state.entry.phase,zoom:state.zoom,door:state.entrances[state.entry.index],
            opening:state.entry.door,fade:state.entry.fade,guideProgress:state.guide.entryProgress,guideVisible:state.guide.visible});
          requestAnimationFrame(sample);
        }
        requestAnimationFrame(sample);
        addEventListener('pagehide',()=>{
          sessionStorage.setItem('entry-test-trace',JSON.stringify(trace));
          sessionStorage.setItem('entry-test-fade',document.querySelector('#town-fade')?.style.opacity??'0');
        },{once:true});
      });
    }
    for(const width of [1440,390,320]) {
      await page.setViewport({width,height:844});await open();
      const entrances=await page.evaluate(()=>window.workbooksTownDebug.state().entrances);
      assert.equal(entrances.filter(Boolean).length,7);
      // Street selections keep the existing entrance animation; the catalog now opens directly.
      if(width<650)await page.click('#map-open');
      await page.click('[data-destination="WORKSHOP"]');
      await page.waitForFunction(()=>Math.abs(window.workbooksTownDebug.state().position-12)<.01&&!document.querySelector('#fixedPlate').classList.contains('is-travelling'));
      const selector='#fixedPlate [data-shop="WORKSHOP"] a.product';await instrument(selector);
      await page.click(selector);
      assert.equal(await page.$eval('#catalog',dialog=>dialog.open),false);
      assert((await page.evaluate(()=>window.workbooksTownDebug.state().entry.door))>0);
      await page.waitForFunction(()=>window.workbooksTownDebug.state().entry?.phase==='zoom');
      await page.waitForFunction(()=>window.workbooksTownDebug.state().entry?.progress>.6);
      await page.keyboard.press('Escape');
      assert.equal(await page.evaluate(()=>window.workbooksTownDebug.state().entry),null);
      assert.equal(await page.$eval('body',body=>body.classList.contains('is-entering')),false);
      assert.equal(await page.$eval('#town-fade',fade=>fade.hidden),true);
      assert((await page.evaluate(()=>window.workbooksTownDebug.state().doors)).filter(value=>value!==null).every(value=>value===0));
      await page.screenshot({path:path.join(os.tmpdir(),`town-entering-cancelled-${width}.png`)});
      // Native modified clicks do not start a zoom.
      await page.$eval(selector,link=>{
        document.addEventListener('click',event=>event.preventDefault(),{once:true});
        link.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true,button:0,ctrlKey:true}));
      });
      assert.equal(await page.evaluate(()=>window.workbooksTownDebug.state().entry),null);
      await page.focus(selector);
      await Promise.all([page.waitForNavigation({waitUntil:'domcontentloaded'}),page.keyboard.press('Enter')]);
      const destination=await page.evaluate(()=>location.href);
      assert(destination.endsWith('/entry-fixture.html?selected=1#resume'),destination);
      const trace=await page.evaluate(()=>JSON.parse(sessionStorage.getItem('entry-test-trace')));
      assert.equal(await page.evaluate(()=>sessionStorage.getItem('entry-test-fade')),'1');
      const enlarged=trace.filter(state=>state.zoom>(width===320?2.5:3));
      assert(enlarged.length>0);assert(enlarged.every(state=>state.index===1));
      const last=enlarged.at(-1);assert(Math.abs(last.door[0])<.1&&Math.abs(last.door[1])<.1);
      assert(trace.some(state=>state.phase==='approach'&&state.opening>0));
      assert(trace.some(state=>state.guideProgress>0&&state.guideProgress<1&&state.opening>.95));
      assert(trace.some(state=>state.phase==='fade'&&state.guideProgress===1&&!state.guideVisible&&state.fade>.9));
      assert(trace.filter(state=>state.fade>0).every(state=>state.zoom>(width===320?2.5:3)&&state.guideProgress===1));
      await page.evaluate(()=>history.back());
      await page.waitForFunction(()=>location.pathname.endsWith('/town/')&&window.workbooksTownDebug&&!document.body.classList.contains('is-entering'));
      assert.equal(await page.$eval('#town-fade',fade=>fade.hidden),true);
      assert.equal(await page.evaluate(()=>window.workbooksTownDebug.state().guide.visible),true);
      if(width<650)await page.click('#map-open');
      await page.click('[data-destination="CAFE"]');
      await page.waitForFunction(()=>Math.abs(window.workbooksTownDebug.state().position-24)<.01&&!document.querySelector('#fixedPlate').classList.contains('is-travelling'));
      await page.screenshot({path:path.join(os.tmpdir(),`town-entrance-cafe-${width}.png`)});
      console.log(`PASS ${width}: door opens on selection, guide walks inside, entrance zoom then fade before navigation, keyboard, Escape, back navigation`);
    }
    // Reduced motion goes directly to the destination without a zoom or a delay.
    await page._client.send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});await open();
    await page.click('#all');await instrument('#catalogItems a.product');
    await Promise.all([page.waitForNavigation({waitUntil:'domcontentloaded'}),page.click('#catalogItems a.product')]);
    assert.deepEqual(await page.evaluate(()=>JSON.parse(sessionStorage.getItem('entry-test-trace'))),[]);
    assert.deepEqual(errors,[]);console.log('PASS: reduced motion and no JavaScript errors');
  } finally {if(browser)await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);process.exitCode=1;});
