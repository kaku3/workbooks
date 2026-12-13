const assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const puppeteer=require('puppeteer');
const root=path.resolve(__dirname,'../..');
const mime={'.html':'text/html; charset=utf-8','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.wav':'audio/wav','.mp3':'audio/mpeg','.ogg':'audio/ogg'};
(async()=>{
 const server=http.createServer((req,res)=>{
  try{
   const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname).replace(/^\/workbooks\//,'/docs/');
   let target=path.resolve(root,'.'+pathname);if(!target.startsWith(root+path.sep)){res.writeHead(403).end();return;}
   if(fs.statSync(target).isDirectory())target=path.join(target,'index.html');
   res.setHeader('Content-Type',mime[path.extname(target)]||'application/octet-stream');fs.createReadStream(target).pipe(res);
  }catch{res.writeHead(404).end();}
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));let browser;
 try{
  browser=await puppeteer.launch({executablePath:process.env.TOWN_BROWSER||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,pipe:true});
  const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(String(e)));
  const origin=`http://127.0.0.1:${server.address().port}`;
  await page.setRequestInterception(true);page.on('request',req=>req.url().startsWith(origin)?req.continue():req.abort());
  await page.evaluateOnNewDocument(()=>{
   localStorage.clear();sessionStorage.clear();
   for(const id of ['jyunban-drill','organize-drill','shiten-drill'])localStorage.setItem(`workbooks-howto-${id}-v1`,'seen');
   localStorage.setItem('guide_shown','1');
   localStorage.setItem('workbooks-town:sound-v1',JSON.stringify({enabled:false,bgm:.2,se:.4,ambient:.15}));
   localStorage.setItem('typingGameVolumeSettings',JSON.stringify({bgm:0,se:0}));
  });
  const cases=[
   ['jyunban-drill','22_jyunban-drill/src',2,async()=>{
    await page.waitForFunction(()=>document.querySelector('#menuOpen').onclick);
    await page.click('#start5-button');
    for(let i=0;i<5;i++)await page.evaluate(()=>{
     const list=document.querySelector('#sentence-list');
     for(let target=0;target<list.children.length;target++){
      let index=[...list.children].findIndex(card=>Number(card.dataset.sentence)===target);
      while(index>target){list.children[index].querySelector('[data-move="-1"]').click();index--;}
     }
     document.querySelector('#submit-answer').click();document.querySelector('#next-question').click();
    });
   }],
   ['organize-drill','24_organize-drill/src',2,async()=>{
    await page.waitForFunction(()=>typeof problems!=='undefined'&&problems.length>0);
    await page.evaluate(()=>startSession(3));
    for(let i=0;i<3;i++)await page.evaluate(()=>{
     for(const id of [...placed.keys()])removeNode(id);
     current.items.filter(item=>item.kind==='required').forEach(item=>addNode(item.id,current.layout[item.id]));
     connections=current.connections.map(([from,to])=>({from,to}));
     document.querySelector('#submitButton').click();document.querySelector('#nextButton').click();
    });
   }],
   ['clearer-explanation-drill','28_clearer-explanation-drill/src',1,async()=>{
    await page.waitForFunction(()=>typeof data!=='undefined'&&data?.problems);
    await page.evaluate(()=>{
     startCourse(5);stopOpening();course.forEach((index,n)=>{renderProblem(index);state().chosen=n<3?problem.answer:problem.options.find(option=>option.id!==problem.answer).id;state().sentAt=new Date().toISOString();});showCourseResult();
    });
   }],
   ['shiten-drill','21_shiten-drill/src',1,async()=>{
    await page.waitForSelector('#shortPractice');await page.click('#shortPractice');
    for(let i=0;i<5;i++)await page.evaluate(i=>{const answer=DRILL_CLASSIFY[clCurrent].wrong;document.querySelector(`#clSentences [data-index="${i<3?answer:(answer+1)%3}"]`).click();document.querySelector('#clNextPreview').click();},i);
   }],
   ['it-business-mail-typing','13_ビジネスメールタイピング/30_src',6,async()=>{
    await page.waitForSelector('.timecard-close',{visible:true});await page.click('.timecard-close');await page.click('#reply-btn');
    await page.waitForFunction(()=>document.activeElement.id==='input-area');
    await page.evaluate(()=>{lines=['abc','def'];currentLineIndex=0;for(const text of lines){inputArea.value=text;inputArea.dispatchEvent(new Event('input',{bubbles:true}));inputArea.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}));}});
   }],
   ['design-block-drill','25_desgin-block-drill/src',10,async()=>{
    await page.evaluate(async()=>{const m=await import('./story.mjs');for(const id of ['tutorial-system','tutorial-transition','tutorial-processing'])m.completeStage(id);});
   }],
   ['report-drill','26_report-drill/src',10,async()=>{
    await page.evaluate(async()=>{const m=await import('./chapter-progress.mjs');m.recordChapterClear(localStorage,['watermark','approval-button','bulk-import'],'watermark');});
   }],
  ];
  for(const published of [false,true])for(const [id,source,amount,complete] of cases){
   await page.setViewport({width:1440,height:900});
   await page.goto(origin+(published?'/workbooks/'+id+'/':'/'+source+'/'),{waitUntil:'domcontentloaded'});
   await complete();
   await page.waitForFunction((amount)=>{const n=document.querySelector('.town-coin-notice');return n?.textContent.includes(`ガチャコイン ${amount} 枚入手`)&&getComputedStyle(n).position==='fixed';},{},amount);
   const expected=origin+(published?'/workbooks/town/':'/27_town/src/')+'?from='+id;
   assert.equal(await page.$eval('.town-coin-notice a',n=>n.href),expected,id);
   assert.match(await page.$eval('.town-coin-notice',n=>n.textContent),new RegExp(`現在の所持コイン：${amount+2}枚`));
   for(const width of [320,390,1440]){
    await page.setViewport({width,height:900});
    assert(await page.$eval('.town-coin-notice-card',n=>{const r=n.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth+1;}),id+' card fits '+width);
    assert(await page.$eval('.town-coin-notice-close',n=>{const r=n.getBoundingClientRect();return document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)===n;}),id+' close is reachable '+width);
   }
   await page.click('.town-coin-notice-close');assert.equal(await page.$('.town-coin-notice'),null);
   console.log(`PASS: ${published?'publication':'source'} ${id}`);
  }
  assert.deepEqual(errors,[]);await page.goto('about:blank',{waitUntil:'networkidle0'});page.removeAllListeners('request');await page.setRequestInterception(false);
 }finally{await browser?.close();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);process.exitCode=1;});
