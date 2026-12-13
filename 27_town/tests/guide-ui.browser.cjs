const assert=require('node:assert/strict'),path=require('node:path'),os=require('node:os'),puppeteer=require('puppeteer');
const {createServer}=require('../tools/serve.cjs');
(async()=>{
 const server=createServer({development:false});await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));let browser;
 try{
  browser=await puppeteer.launch({executablePath:process.env.TOWN_BROWSER||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,pipe:true});
  const base=`http://127.0.0.1:${server.address().port}/workbooks/`;
  for(const name of ['shiten','zukai']){
   const context=await browser.createIncognitoBrowserContext(),page=await context.newPage(),errors=[];
   let failGuide=false;
   page.on('pageerror',error=>errors.push(String(error)));
   await page.setRequestInterception(true);page.on('request',request=>new URL(request.url()).hostname!=='127.0.0.1'||(failGuide&&request.url().includes('howto.html'))?request.abort():request.continue());
   await page._client.send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
   await page.setViewport({width:1440,height:1000});
   const url=base+name+'-drill/';
   const storage=()=>page.evaluate(()=>Object.fromEntries(Object.entries(localStorage).filter(([key])=>!key.startsWith('workbooks-howto-'))));
   await page.goto(url,{waitUntil:'domcontentloaded'});
   await page.waitForFunction(()=>document.querySelector('#guideHowto').open&&!document.querySelector('#guideFrame').hidden);
   assert.equal(await page.$eval('#guideHowto',node=>node.contains(document.activeElement)),true);
   let frame=await(await page.$('#guideFrame')).contentFrame();
   const initial=await storage();
   if(name==='shiten'){
    const beforePreview=await frame.$eval('[data-viewpoint].is-current',node=>node.dataset.viewpoint);
    await frame.click('[data-switch-viewpoint]');assert.notEqual(await frame.$eval('[data-viewpoint].is-current',node=>node.dataset.viewpoint),beforePreview);
    await frame.click('[data-choice="user"]');assert.match(await frame.$eval('#guideFeedback h3',node=>node.textContent),/もう一歩/);
    await frame.click('#guideReset');await frame.click('[data-choice="system"]');
   }else{
    await frame.click('#guideAnswer');assert.match(await frame.$eval('#guideFeedback h3',node=>node.textContent),/もう一歩/);
    await frame.click('#guideReset');for(const choice of ['receive','check','reply'])await frame.click(`[data-choice="${choice}"]`);await frame.click('#guideAnswer');
   }
   assert.match(await frame.$eval('#guideFeedback h3',node=>node.textContent),/正解/);
   await frame.click('#guideReset');await frame.click('#guideShow');assert.match(await frame.$eval('#guideFeedback h3',node=>node.textContent),/解答例/);
   assert.deepEqual(await storage(),initial,'tutorial must not save progress');
   await page.keyboard.press('Escape');await page.waitForFunction(()=>!document.querySelector('#guideHowto').open);
   assert.equal(await page.$eval('[data-guide-open]',node=>node===document.activeElement),true);
   await page.screenshot({path:path.join(os.tmpdir(),`${name}-start-desktop.png`),fullPage:false});
   if(name==='shiten'){
    assert.equal(await page.$eval('.hero-card',node=>node.getBoundingClientRect().width<=960),true);
    assert.equal(await page.evaluate(()=>{const menu=document.querySelector('.hero-cafe-menu').getBoundingClientRect(),cup=document.querySelector('.hero-cafe-saucer').getBoundingClientRect();return menu.right<=cup.left||menu.bottom<=cup.top;}),true,'The coffee cup leaves both menu rows visible');
   }
   // Opening a guide must not re-render input or selected answers.
   if(name==='shiten'){
    assert.equal(await page.$eval('#all',node=>node.open),false,'question list starts collapsed');
    await page.click('#guideMenuOpen');await page.click('#guideQuestionList');assert.equal(await page.$eval('#all',node=>node.open),true,'menu expands question list');
    await page.click('#all>summary');
    await page.screenshot({path:path.join(os.tmpdir(),'shiten-classify-new.png'),fullPage:false});
    await page.click('#listSys2UsrTab');await page.type('#answerInput','入力を保存して、あとから確認できます。');
    assert.equal(await page.$eval('#answerInput',node=>node.value),'入力を保存して、あとから確認できます。');
   }else{
    await page.waitForSelector('.question-nav-item button');
    const introWidth=await page.$eval('.app-shell',node=>node.getBoundingClientRect().width);
    assert(await page.$('.hero #start-first-btn'));
    await page.click('#start-first-btn');
    const gameWidth=await page.$eval('.app-shell',node=>({width:node.getBoundingClientRect().width,viewport:document.documentElement.clientWidth}));
    assert(gameWidth.width>introWidth&&gameWidth.viewport-gameWidth.width<=32,'the active exercise uses the available viewport width');
    await page.type('#findings-input','月次集計と受付の流れが混ざっています。');await page.type('#copy-input','受付から回答までの流れを表します。');
    await page.click('#focus-options input');
   }
   const inputSelector=name==='shiten'?'#answerInput':'#findings-input';
   const beforeInput=await page.$eval(inputSelector,node=>node.value),beforeGuide=await storage();
   await page.click('#guideMenuOpen');await page.click('#guideMenuHowto');
   await page.waitForFunction(()=>!document.querySelector('#guideFrame').hidden);
   frame=await(await page.$('#guideFrame')).contentFrame();
   await frame.click('#guideReset');
   // Tab from the close button enters the iframe; Shift+Tab returns to close.
   await page.focus('#guideHowto [data-guide-close]');await page.keyboard.press('Tab');
   await frame.waitForFunction(()=>document.activeElement===document.querySelector('[data-switch-viewpoint], [data-choice]'));
   assert.equal(await frame.evaluate(()=>document.activeElement===document.querySelector('[data-switch-viewpoint], [data-choice]')),true);
   await page.keyboard.down('Shift');await page.keyboard.press('Tab');await page.keyboard.up('Shift');
   await page.waitForFunction(()=>document.activeElement===document.querySelector('#guideHowto [data-guide-close]'));
   assert.equal(await page.$eval('#guideHowto [data-guide-close]',node=>node===document.activeElement),true);
   await page.keyboard.press('Escape');
   assert.equal(await page.$eval(inputSelector,node=>node.value),beforeInput);assert.deepEqual(await storage(),beforeGuide);
   assert.equal(await page.$eval('#guideMenuOpen',node=>node===document.activeElement),true);
   if(name==='shiten'){
    await page.screenshot({path:path.join(os.tmpdir(),'shiten-before-answer.png'),fullPage:false});
    await page.click('#checkBtn');assert.equal(await page.$eval('#answerBox',node=>node.classList.contains('open')),true);
    assert.equal(await page.$eval('#answerBox',node=>node===document.activeElement),true);
    assert.equal(await page.$eval('#yourWrite',node=>node.hidden),false);assert.equal(await page.$eval('#yourWriteText',node=>node.textContent),beforeInput);
    await page.screenshot({path:path.join(os.tmpdir(),'shiten-compare-new.png'),fullPage:false});
    await page.focus('#wrNextPreview');await page.keyboard.press('Enter');assert.equal(await page.$eval('#wrProgressDots .progress-current',node=>node.textContent),'02');
    await page.click('#wrPrevPreview');assert.equal(await page.$eval('#wrProgressDots .progress-current',node=>node.textContent),'01');
    assert.equal(await page.$eval('#answerInput',node=>node.value),beforeInput,'draft survives question navigation');
    await page.click('#listUsr2SysTab');await page.type('#answerInput','システムが入力内容を保存する。');await page.click('#checkBtn');
    await page.click('#listClassifyTab');const correct=await page.evaluate(()=>window.SHITEN_DRILL_DATA.CLASSIFY_DATA[0].wrong);
    await page.click(`#clSentences [data-index="${(correct+1)%3}"]`);assert.match(await page.$eval('#clAnswerStatus',node=>node.textContent),/もう一歩/);
    assert.equal(await page.$eval('#classifyWhy',node=>node.open),false,'long explanation is optional');
    assert.equal(await page.$eval('#chosenSentence',node=>node.hidden),false,'wrong choice remains visible');
    assert.equal(await page.$eval('#clNextPreview',node=>node.classList.contains('awaiting-answer')),false);
    await page.click(`#clSentences [data-index="${correct}"]`);assert.match(await page.$eval('#clAnswerStatus',node=>node.textContent),/正解/);
    assert.equal(await page.$eval('#clAnswerStatus',node=>node===document.activeElement),true);
    await page.focus('#clNextPreview');await page.keyboard.press('Enter');assert.equal(await page.$eval('#clProgressDots .progress-current',node=>node.textContent),'02');
    await page.click('#clPrevPreview');assert.equal(await page.$eval('#clProgressDots .progress-current',node=>node.textContent),'01');
    const keys=await storage();assert.deepEqual(JSON.parse(keys.shiten_answered_sys2usr),[0]);assert.deepEqual(JSON.parse(keys.shiten_answered_usr2sys),[0]);assert.equal(JSON.parse(keys.shiten_classified_results)['0'],'correct');
    for(const tab of ['#listClassifyTab','#listSys2UsrTab','#listUsr2SysTab']){
     await page.click(tab);const count=await page.$$eval('#allList button',nodes=>nodes.length);assert.equal(count,20);
     for(let index=0;index<count;index++)await page.evaluate(i=>document.querySelectorAll('#allList button')[i].click(),index);
    }
   }else{
    await page.click('.reveal-answer-trigger');await page.click('#reveal-answer');
    assert.equal(await page.$eval('#review-answer-block',node=>!node.classList.contains('hidden')),true);
    assert.equal(await page.$eval('#create-answer-block',node=>!node.classList.contains('hidden')),true);
    await page.click('#guideMenuOpen');await page.click('#guideMenuHowto');await page.click('#guideHowto [data-guide-close]');
    assert.equal(await page.$eval('#review-answer-block',node=>!node.classList.contains('hidden')),true);
    const saved=await storage();assert.ok(saved['zukai-drill-progress-v1']);
    await page.click('#next-btn');assert.equal(await page.evaluate(()=>state.index),1);await page.click('#prev-btn');assert.equal(await page.evaluate(()=>state.index),0);
    const count=await page.$$eval('.question-nav-item button',nodes=>nodes.length);assert.equal(count,10);
    for(let index=0;index<count;index++)await page.evaluate(i=>document.querySelectorAll('.question-nav-item button')[i].click(),index);
    await page.evaluate(()=>document.querySelectorAll('.question-nav-item button')[0].click());
    assert.equal(await page.$eval('#findings-input',node=>node.value),beforeInput);
   }
   await page.screenshot({path:path.join(os.tmpdir(),`${name}-exercise-desktop.png`),fullPage:false});
   const saved=await storage();await page.reload({waitUntil:'domcontentloaded'});assert.equal(await page.$eval('#guideHowto',node=>node.open),false);
   assert.deepEqual(await storage(),saved,'old progress survives reload');
   if(name==='zukai'){
    await page.waitForSelector('.question-nav-item button');assert.match(await page.$eval('#start-first-btn',node=>node.textContent),/再開/);await page.click('#start-first-btn');assert.equal(await page.$eval('#findings-input',node=>node.value),beforeInput);
   }
   for(const width of [320,390]){
    await page.setViewport({width,height:844});await page.click('#guideMenuOpen');await page.click('#guideMenuHowto');
    frame=await(await page.$('#guideFrame')).contentFrame();await frame.waitForSelector('[data-choice]');
    assert.equal(await frame.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true,`${name} guide width ${width}`);
    assert.equal(await page.$eval('#guideHowto [data-guide-close]',node=>{const r=node.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight&&r.right<=innerWidth;}),true);
    await page.screenshot({path:path.join(os.tmpdir(),`${name}-howto-${width}.png`)});
    await page.click('#guideHowto [data-guide-close]');
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true,`${name} main width ${width}`);
    if(name==='shiten'){
     await page.click('#listClassifyTab');await page.screenshot({path:path.join(os.tmpdir(),`shiten-game-${width}.png`)});
     assert.equal(await page.$eval('#clPrevPreview .side-q-label',node=>getComputedStyle(node).display!=='none'),true,'navigation label remains visible');
     await page.click('#listSys2UsrTab');assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true,'writing canvas fits narrow screens');
    }
   }
   await page.goto(url+'howto.html',{waitUntil:'domcontentloaded'});assert.equal(await page.$eval('body',node=>node.classList.contains('is-embedded')),false);await page.click('#guideShow');
   assert.equal(await page.$eval('[data-guide-start]',node=>{const r=node.getBoundingClientRect();return Math.abs(r.height-48)<1&&r.width>=160;}),true,'guide CTA uses the shared 48px height');
   assert.equal(await page.$eval('[data-guide-start]',node=>node.getAttribute('href').startsWith('./')),true);
   // A failed iframe keeps a usable standalone link and can be retried.
   await page.goto(url,{waitUntil:'domcontentloaded'});failGuide=true;
   const failed=new Promise(resolve=>{const listener=request=>{if(request.url().includes('howto.html')){page.off('requestfailed',listener);resolve();}};page.on('requestfailed',listener);});
   await page.click('#guideMenuOpen');await page.click('#guideMenuHowto');await failed;
   assert.equal(await page.$eval('#guideFallback',node=>!node.hidden),true);failGuide=false;await page.click('#guideRetry');await page.waitForFunction(()=>!document.querySelector('#guideFrame').hidden);
   if(name==='shiten'){
    await page.click('#guideHowto [data-guide-close]');
    await page.evaluate(()=>{
     localStorage.removeItem('shiten-practice-state-v1');
     localStorage.setItem('shiten_classified_results',JSON.stringify({0:'wrong',2:'correct'}));
     localStorage.setItem('shiten_classified','[0,2]');
     localStorage.setItem('shiten_answered_sys2usr','[4]');localStorage.setItem('shiten_answered_usr2sys','[5]');
    });
    await page.reload({waitUntil:'domcontentloaded'});assert.equal(await page.$eval('#sidebarSolved',node=>node.textContent),'3');
    await page.click('#guideMenuOpen');await page.click('#guideQuestionList');await page.click('#allList button');
    assert.match(await page.$eval('#clAnswerStatus',node=>node.textContent),/もう一歩/);assert.equal(await page.$eval('#chosenSentence',node=>node.hidden),true,'legacy history does not invent a choice');
    assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('shiten_classified_results'))),{0:'wrong',2:'correct'},'legacy answers are not regraded');
    assert.deepEqual(await page.evaluate(()=>window.SHITEN_DRILL_DATA.CLASSIFY_DATA.map(item=>item.wrong)),[1,2,0,2,1,0,2,0,1,2,0,1,2,0,1,1,2,0,2,1]);
    assert.equal(await page.evaluate(()=>window.SHITEN_DRILL_DATA.DATA.every(item=>item.context)&&window.SHITEN_DRILL_DATA.CLASSIFY_DATA.every(item=>item.reason)),true);
    await page.click('#listSys2UsrTab');await page.click('#checkBtn');assert.equal(await page.$eval('#yourWrite',node=>node.hidden),true,'empty comparison is omitted');
    const yourStorage=await storage();await page.reload({waitUntil:'domcontentloaded'});assert.deepEqual(await storage(),yourStorage,'resumed mode does not add records');
   }
   assert.deepEqual(errors,[]);await context.close();
   console.log(`PASS: ${name} first guide, isolated tutorial, modal keyboard/state, all questions, saved progress, 320/390px, standalone/retry`);
  }
 }finally{await browser?.close();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);process.exitCode=1;});
