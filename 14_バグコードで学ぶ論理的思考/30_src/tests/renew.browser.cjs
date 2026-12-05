const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const puppeteer=require('puppeteer');
const root=path.resolve(__dirname,'../../../docs/think-lab-from-buggy-code');
const prefix='/workbooks/think-lab-from-buggy-code/';
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.png':'image/png','.svg':'image/svg+xml','.ico':'image/x-icon'};
const server=http.createServer((req,res)=>{
 const name=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
 const file=path.resolve(root,name.slice(prefix.length)||'index.html');
 if(!name.startsWith(prefix)||!file.startsWith(root+path.sep)||!fs.existsSync(file)){res.writeHead(404).end();return;}
 res.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');fs.createReadStream(file).pipe(res);
});
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));let browser;
 try{
  browser=await puppeteer.launch({executablePath:process.env.TOWN_BROWSER||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,pipe:true});
  const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(String(e)));
  await page.evaluateOnNewDocument(()=>localStorage.setItem('thinklab-visited','true'));
  const base=`http://127.0.0.1:${server.address().port}${prefix}`;
  async function edit(code,run=true){
    await page.click('#editor-tab-code');
    await page.$eval('#code-input',(element,value)=>{Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(element,value);element.dispatchEvent(new Event('input',{bubbles:true}));},code);
    if(run)await page.click('[data-run-button]');
  }
  async function shot(name){const dir=path.resolve(__dirname,'../../../artifacts/thinklab-renew');fs.mkdirSync(dir,{recursive:true});await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));await page.screenshot({path:path.join(dir,name+'.png')});}
  for(const viewport of [{width:1440,height:900},{width:1366,height:768},{width:1280,height:720},{width:1920,height:1080}]){
    await page.setViewport(viewport);await page.goto(base,{waitUntil:'domcontentloaded'});
    await page.waitForSelector('.splash-screen',{hidden:true});
    await page.waitForSelector('.run-error');
    assert((await page.$eval('.run-error',e=>e.textContent)).includes('実行できませんでした'));
    assert.equal(await page.$eval('#verification-tab-tests',e=>e.dataset.tone),'error');assert.equal(await page.$eval('#verification-tab-output',e=>e.dataset.tone),'error');
    await page.click('.tree-problem-item[title="範囲外アクセス"]');
    await page.waitForSelector('.test-list [data-testcase="0"]');
    assert.equal(await page.$$eval('.test-list button',e=>e.length),2);
    assert.equal(await page.$eval('#verification-tab-tests',e=>e.dataset.tone),'failure');assert.equal(await page.$eval('#verification-tab-output',e=>e.dataset.tone),'info');
    await page.click('[data-testcase="1"]');
    assert((await page.$eval('#case-details',e=>e.textContent)).includes('60'));
    const layout=await page.evaluate(()=>{
      const footer=document.querySelector('.status-bar').getBoundingClientRect(),panel=document.querySelector('.results-panel').getBoundingClientRect(),editor=document.querySelector('.code-editor-container').getBoundingClientRect();
      return{footerBottom:footer.bottom,panelBottom:panel.bottom,footerTop:footer.top,editorBottom:editor.bottom,panelTop:panel.top,width:document.documentElement.scrollWidth,height:innerHeight};
    });
    assert.equal(layout.width,viewport.width);assert(layout.footerBottom<=viewport.height+1);assert(layout.panelBottom<=layout.footerTop+1);assert(layout.editorBottom<=layout.panelTop+1);
    if(viewport.width===1440)await shot('workbench');
    const before=await page.$eval('.center-split',e=>e.getBoundingClientRect().height);
    await page.click('.panel-toggle');assert(await page.$eval('#verification-content',e=>e.hidden));
    assert((await page.$eval('.center-split',e=>e.getBoundingClientRect().height))>before);
    await page.click('#verification-tab-tests');assert.equal(await page.$eval('#verification-content',e=>e.hidden),false);
    await page.click('#editor-tab-hint');assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('bug_platform_learning_log')).off_by_one.hintUsed),true);
    await page.focus('#editor-tab-hint');await page.keyboard.press('ArrowLeft');assert.equal(await page.$eval('#editor-tab-code',e=>e.getAttribute('aria-selected')),'true');
    console.log(`PASS ${viewport.width}: error state, failed cases, panel layout/collapse, hint persistence, keyboard tabs`);
  }
  await page.setViewport({width:1440,height:900});
  await edit('function testSumArray(arr) { return arr.length === 5 ? 15 : 0; }');
  assert.equal(await page.$eval('.test-summary strong',e=>e.textContent),'1 / 2');
  assert.equal(await page.$eval('.test-list button',e=>e.dataset.testcase),'1');
  assert.equal(await page.$eval('.test-list [aria-pressed=true]',e=>e.dataset.testcase),'1');
  await page.click('.test-filters button:last-child');assert.equal(await page.$$eval('.test-list button',e=>e.length),1);
  await page.click('.test-filters button:first-child');await page.click('[data-testcase="0"]');
  await page.focus('[data-testcase="0"]');await page.keyboard.press('ArrowDown');assert.equal(await page.$eval('.test-list [aria-pressed=true]',e=>e.dataset.testcase),'1');
  assert((await page.$eval('.test-values',e=>e.textContent)).includes('0'));
  await shot('mixed-results');
  await page.click('#verification-tab-output');assert(await page.$('.execution-log'));
  await page.click('.output-toolbar button:first-child');assert.equal(await page.$eval('.execution-log',e=>e.classList.contains('wrap')),false);
  await page.click('.output-toolbar button:last-child');assert.equal(await page.$('.execution-log'),null);
  await page.click('#verification-tab-tests');assert.equal(await page.$$eval('.test-list button',e=>e.length),2);
  await edit('function testSumArray(arr) { return arr.reduce((sum,n) => sum+n,0); }');
  assert.equal(await page.$eval('.test-summary strong',e=>e.textContent),'2 / 2');
  await page.waitForFunction(()=>JSON.parse(localStorage.getItem('bug_platform_learning_log')).off_by_one.cleared===true);
  assert.equal(await page.$eval('#editor-tab-explanation',e=>e.getAttribute('aria-selected')),'true');
  assert.equal(await page.$eval('#verification-tab-tests',e=>e.dataset.tone),'success');assert.match(await page.$eval('.run-outcome',e=>e.textContent),/全テスト成功/);
  await page.click('.test-filters button:last-child');assert((await page.$eval('.test-list',e=>e.textContent)).includes('失敗したケースはありません'));
  await page.click('.test-filters button:first-child');await shot('success');
  await edit('function testSumArray(arr) { return arr.reduce((sum,n) => sum+n,0); }\n',false);
  assert.equal(await page.$eval('#verification-tab-tests',e=>e.dataset.tone),'neutral');assert.match(await page.$eval('.run-outcome',e=>e.textContent),/編集後/);assert.equal(await page.$('.next-button'),null);
  await edit('function testSumArray(arr) { throw new Error("sample runtime error"); }');
  assert((await page.$eval('.case-error',e=>e.textContent)).includes('sample runtime error'));assert.equal(await page.$('.run-error'),null);
  assert.equal(await page.$eval('#verification-tab-output',e=>e.dataset.tone),'error');
  await edit('function testSumArray(arr) { return Array(120).fill(7); }');
  await page.waitForSelector('.case-details .value-field details');await page.click('.case-details .value-field details summary');
  assert.equal(await page.$eval('.case-details .value-field details',e=>e.open),true);
  await edit('function broken( {');assert(await page.$('.run-error'));assert.equal(await page.$$eval('.test-list button',e=>e.length),0);
  await edit('');assert.equal(await page.$eval('#code-input',e=>e.value),'');
  const beforeGuide=await page.evaluate(()=>localStorage.getItem('bug_platform_learning_log'));
  await page.click('.how-to-play-button');await page.waitForSelector('.howto-dialog[open]');await shot('guide-first-view');
  const fixed=await page.$eval('.bug-demo',e=>e.dataset.fixed);await page.click('.bug-demo-controls button');assert.notEqual(await page.$eval('.bug-demo',e=>e.dataset.fixed),fixed);
  assert.equal(await page.evaluate(()=>localStorage.getItem('bug_platform_learning_log')),beforeGuide,'guide demo does not record attempts or completion');
  assert.equal(await page.$eval('.howto-details',e=>e.open),false);await page.click('.howto-details summary');assert.equal(await page.$eval('.howto-details',e=>e.open),true);
  await page.keyboard.press('Escape');await page.waitForSelector('.howto-dialog[open]',{hidden:true});
  assert.equal(await page.$eval('.town-link',e=>e.href),'https://kaku3.github.io/workbooks/town/?from=think-lab-from-buggy-code');
  await page.click('.tree-problem-item[title="構文エラー"]');
  await edit('function greet(name) { console.log("Hello, " + name); } function testGreet(name) { return greet(name); }');
  assert.equal(await page.$eval('.test-summary strong',e=>e.textContent),'2 / 2');
  assert.equal(await page.$eval('#verification-tab-tests',e=>e.dataset.tone),'info');assert.match(await page.$eval('#verification-tab-tests',e=>e.textContent),/出力要確認/);
  assert.deepEqual(await page.$$eval('.console-value pre',elements=>elements.map(e=>e.textContent)),['Hello, Taro','Hello, Taro']);
  assert.equal((await page.$eval('#case-details',e=>e.textContent)).includes('undefined'),false);
  assert((await page.$eval('.case-check-note',e=>e.textContent)).includes('エラーなく実行できたこと'));
  const detailLayout=await page.$eval('#case-details',e=>({height:e.clientHeight,content:e.scrollHeight}));
  assert(detailLayout.content<=detailLayout.height+1,'console comparison fits without scrolling');
  await page.click('#editor-tab-code');await shot('console-case-details');
  await page.click('[data-testcase="1"]');
  assert.deepEqual(await page.$$eval('.console-value pre',elements=>elements.map(e=>e.textContent)),['Hello, Alice','Hello, Alice']);
  await edit('function testGreet(name) {}');
  assert.equal(await page.$eval('.console-value:last-child p',e=>e.textContent),'出力なし');
  await page.click('#problem-tab-testcases');
  assert.equal((await page.$eval('#problem-panel-testcases',e=>e.textContent)).includes('戻り値の比較なし'),false);
  console.log('PASS: per-case expected/actual console output, no irrelevant undefined, empty output, compact comparison');
  await page.setViewport({width:390,height:844});await page.waitForSelector('.splash-screen-warning');assert(await page.$('.splash-town-link'));
  const fresh=await browser.createIncognitoBrowserContext(),first=await fresh.newPage();await first.setViewport({width:1440,height:900});await first.goto(base,{waitUntil:'domcontentloaded'});await first.waitForSelector('.howto-dialog[open]');await first.keyboard.press('Escape');await first.waitForSelector('.howto-dialog[open]',{hidden:true});await fresh.close();
  assert.deepEqual(errors,[]);
  console.log('PASS: mixed/success/runtime/syntax states, filters, values, output clear/wrap, record persistence, guide keyboard, small-screen town link');
 }finally{if(browser)await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);process.exitCode=1;});
