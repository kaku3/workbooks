const assert=require('node:assert/strict'),os=require('node:os'),path=require('node:path'),puppeteer=require('puppeteer');
const {createServer}=require('../tools/serve.cjs');
(async()=>{
 const server=createServer({development:false});await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));let browser;
 try{
  browser=await puppeteer.launch({executablePath:process.env.TOWN_BROWSER||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,pipe:true});
  const page=await browser.newPage();await page.setRequestInterception(true);page.on('request',request=>new URL(request.url()).hostname==='127.0.0.1'?request.continue():request.abort());
  await page._client.send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
  await page.evaluateOnNewDocument(()=>{
   localStorage.setItem('workbooks-howto-jyunban-drill-v1','seen');localStorage.setItem('workbooks-howto-design-layer-drill-v1','seen');
   if(!localStorage.getItem('junban-drill-career-v1'))localStorage.setItem('junban-drill-career-v1',JSON.stringify({version:1,points:20,correctCount:10,hasPlayed:true,milestones:[],processedEvents:[],dailyCompletedDates:[]}));
   if(!localStorage.getItem('design-layer-drill-career-v1'))localStorage.setItem('design-layer-drill-career-v1',JSON.stringify({points:20,correctCount:10,hasPlayed:true,milestones:[],dailyDates:[]}));
  });
  for(const width of [320,390,1280]){
   await page.setViewport({width,height:900});const styles=[];
   for(const id of ['jyunban-drill','design-layer-drill']){
    await page.goto(`http://127.0.0.1:${server.address().port}/workbooks/${id}/`,{waitUntil:'domcontentloaded'});
    await page.evaluate(id=>{const key=id==='jyunban-drill'?'junban-drill-career-v1':'design-layer-drill-career-v1',saved=JSON.parse(localStorage.getItem(key));saved[id==='jyunban-drill'?'dailyCompletedDates':'dailyDates']=[];localStorage.setItem(key,JSON.stringify(saved));},id);
    await page.reload({waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>typeof document.querySelector('#menuOpen').onclick==='function');
    await page.mouse.move(0,0);
    const daily=id==='jyunban-drill'?'#daily-start-button':'#dailyStart';
    const start=id==='jyunban-drill'?'#start5-button':'#start5',secondary=id==='jyunban-drill'?'#start10-button':'#start10';
    styles.push(await page.evaluate(selectors=>selectors.map(selector=>{const node=document.querySelector(selector),s=getComputedStyle(node);return {height:node.getBoundingClientRect().height,background:s.backgroundColor,color:s.color,radius:s.borderRadius,font:s.font,padding:s.padding,border:s.border};}),[start,secondary,daily]));
    const stacked=await page.$eval('.drill-daily',node=>getComputedStyle(node).flexDirection==='column');assert.equal(stacked,width<=600);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
    if(id==='jyunban-drill')assert.equal(await page.evaluate(()=>!!(document.querySelector('.career-section').compareDocumentPosition(document.querySelector('#recordsPanel'))&Node.DOCUMENT_POSITION_FOLLOWING)),true);
    await page.screenshot({path:path.join(os.tmpdir(),`drill-ui-${id}-${width}.png`)});
    await page.evaluate(id=>{const d=new Date(),today=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`,key=id==='jyunban-drill'?'junban-drill-career-v1':'design-layer-drill-career-v1',saved=JSON.parse(localStorage.getItem(key));saved[id==='jyunban-drill'?'dailyCompletedDates':'dailyDates']=[today];localStorage.setItem(key,JSON.stringify(saved));},id);
    await page.reload({waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>typeof document.querySelector('#menuOpen').onclick==='function');
    const completedState=await page.$eval(daily,node=>({disabled:node.disabled,text:node.textContent,href:location.href,stored:localStorage.getItem('junban-drill-career-v1')}));
    assert(completedState.disabled&&completedState.text.includes('完了'),JSON.stringify({id,width,...completedState}));
    assert.equal(await page.$eval('.drill-daily',node=>!node.hidden),true);
   }
   assert.deepEqual(styles[0],styles[1],`shared start/daily styles at ${width}`);console.log(`PASS ${width}: shared start/daily controls, story before records, responsive layout`);
  }
 }finally{if(browser)await browser.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);process.exitCode=1;});
