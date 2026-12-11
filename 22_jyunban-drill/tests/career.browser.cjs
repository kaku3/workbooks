const assert=require('node:assert/strict'),path=require('node:path'),os=require('node:os'),puppeteer=require('puppeteer');
const {createServer}=require('../../27_town/tools/serve.cjs');
(async()=>{
 const server=createServer({development:false});await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));let browser;
 try{
  browser=await puppeteer.launch({executablePath:process.env.TOWN_BROWSER||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,pipe:true});
  const page=await browser.newPage();await page.setRequestInterception(true);page.on('request',request=>new URL(request.url()).hostname==='127.0.0.1'||(process.argv.includes('--fonts')&&['fonts.googleapis.com','fonts.gstatic.com'].includes(new URL(request.url()).hostname))?request.continue():request.abort());
  await page.evaluateOnNewDocument(()=>{
   localStorage.setItem('workbooks-howto-jyunban-drill-v1','seen');
   localStorage.setItem('junban-drill-career-v1',JSON.stringify({version:1,points:98,correctCount:49,milestones:[],processedEvents:[],dailyCompletedDates:[],hasPlayed:true}));
  });
  await page.goto(`http://127.0.0.1:${server.address().port}/workbooks/jyunban-drill/`,{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>document.querySelector('#menuOpen').onclick);
  for(const width of [320,360,390,400,480,600,768,1280,1600,1920,2560]){
   await page.setViewport({width,height:900});await page.$eval('.career-section',node=>node.scrollIntoView({block:'center',behavior:'instant'}));
   const dimensions=await page.evaluate(()=>({viewport:innerWidth,page:document.documentElement.scrollWidth,points:document.querySelector('.career-score-stack').getBoundingClientRect().width,overflow:[...document.querySelectorAll('body *')].map(node=>({tag:node.tagName,cls:node.className,right:node.getBoundingClientRect().right+scrollX,width:node.getBoundingClientRect().width})).filter(item=>item.width>1&&item.right>innerWidth+1).slice(0,12)}));
   if(process.argv.includes('--inspect'))console.log(width,JSON.stringify(dimensions));
   else{assert.equal(dimensions.page<=width+1,true,JSON.stringify({width,...dimensions}));if(width<=600)assert(dimensions.points<=100);assert.equal(await page.$eval('.career-story',node=>parseFloat(getComputedStyle(node).fontSize)>=14),true);assert.equal(await page.$eval('.career-room',node=>parseFloat(getComputedStyle(node).fontSize)>=12),true);}
   assert.equal(await page.$eval('.career-section',node=>{
    const style=getComputedStyle(node),sizes=style.backgroundSize.split(',').map(s=>s.trim()),positions=style.backgroundPosition.split(',').map(s=>s.trim());
    return sizes[1]==='auto 100%' && positions[1]==='50% 0%';
   }),true,`career artwork keeps its full height at ${width}px`);
   if(width>=1280)assert.equal(await page.$eval('.career-section',node=>{
    const box=node.getBoundingClientRect();return box.width<=1060 && Math.abs(box.left-(innerWidth-box.width)/2)<2 && Math.abs(node.clientWidth/node.clientHeight-1060/384)<.02;
   }),true,'wide career card is centered and matches the artwork width and aspect ratio');
   if([390,400,1280,1600,2560].includes(width))await page.screenshot({path:path.join(os.tmpdir(),`junban-career-${width}.png`)});
  }
  await page.setViewport({width:320,height:900});
  await page.evaluate(()=>{document.querySelector('#career-points').textContent='1000000000 pt';document.querySelector('#career-story').textContent='CareerStoryWithoutSpaces'.repeat(20);});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true,'long career text and point values wrap inside the card');
  await page.setViewport({width:400,height:900});await page.click('#start10-button');
  for(let i=0;i<10;i++){
   await page.evaluate(()=>{const list=document.querySelector('#sentence-list');for(let target=0;target<4;target++){let position=[...list.children].findIndex(card=>Number(card.dataset.sentence)===target);while(position>target){list.children[position].querySelector('[data-move="-1"]').click();position--;}}});
   await page.click('#submit-answer');await page.click('#next-question');
  }
  await page.click('#review-button');
  for(const width of [320,390,400,480,600,768]){
   await page.setViewport({width,height:900});
   const result=await page.evaluate(()=>({viewport:innerWidth,page:document.documentElement.scrollWidth,overflow:[...document.querySelectorAll('body *')].map(node=>({tag:node.tagName,cls:node.className,right:node.getBoundingClientRect().right+scrollX,width:node.getBoundingClientRect().width})).filter(item=>item.width>1&&item.right>innerWidth+1).slice(0,12)}));
   if(process.argv.includes('--inspect'))console.log('result',width,JSON.stringify(result));else assert(result.page<=width+1,JSON.stringify(result));
  }
  if(!process.argv.includes('--inspect'))console.log('PASS: full-height career artwork, readable message and no horizontal overflow from 320px through 2560px.');
 }finally{await browser?.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);process.exitCode=1;});
