const {chooseBook,openBookshop}=require('./support/bookshop.cjs');
const {resolveFile,isServable}=require('./support/paths.cjs');
const fs=require('fs'),http=require('http'),path=require('path'),os=require('os'),assert=require('node:assert/strict'),puppeteer=require('puppeteer');
const root=path.resolve(__dirname,'../../docs');
const mime={'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8','.css':'text/css','.json':'application/json','.png':'image/png','.ico':'image/x-icon'};
const server=http.createServer((request,response)=>{
  const file=resolveFile(root,new URL(request.url,'http://localhost').pathname.replace(/^\/workbooks\//,''));
  if(!isServable(file)){response.writeHead(403).end();return;}
  try{const target=fs.statSync(file).isDirectory()?path.join(file,'index.html'):file;response.setHeader('Content-Type',mime[path.extname(target)]||'application/octet-stream');fs.createReadStream(target).pipe(response);}catch{response.writeHead(404).end();}
});
(async()=>{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));let browser;
  try{
    browser=await puppeteer.launch({executablePath:process.env.TOWN_BROWSER||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,pipe:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
    const page=await browser.newPage(),errors=[];page.on('pageerror',error=>errors.push(String(error)));
    await page._client.send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
    await page.goto(`http://127.0.0.1:${server.address().port}/workbooks/town/index.html?debug=1`,{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>window.workbooksTownDebug?.metrics.readyMs>0);
    await page.addStyleTag({content:'#town-time-controls,#town-metrics{display:none!important}'});
    await page.click('[data-destination="BOOKS"]');await page.waitForFunction(()=>Math.abs(window.workbooksTownDebug.state().position-84)<.01&&!document.querySelector('#fixedPlate').classList.contains('is-travelling'));
    const frame=()=>page.evaluate(()=>{const result={};for(const id of ['book','volume','shut','flip']){const rect=document.getElementById(id).getBoundingClientRect();result[id]={x:rect.x,y:rect.y,width:rect.width,height:rect.height};}return result;});
    const bookData=await page.evaluate(()=>window.workbooksContent.readings);
    for(const width of [320,390,1440]){
      await page.setViewport({width,height:844});
      await openBookshop(page);
      const thumbnails=await page.$$eval('#bookshop .mini-cover',nodes=>nodes.map(node=>({height:node.clientHeight,scroll:node.scrollHeight,width:node.clientWidth,scrollWidth:node.scrollWidth})));
      for(const thumb of thumbnails){assert(thumb.height>15);assert(thumb.scroll<=thumb.height+1,JSON.stringify({width,thumb}));assert(thumb.scrollWidth<=thumb.width+1);}
      await page.screenshot({path:path.join(os.tmpdir(),`town-books-shelf-${width}.png`)});
      for(let index=0;index<bookData.length;index++){
        await chooseBook(page,index);await page.waitForFunction(()=>document.querySelector("#book").open);
        const initial=await frame();assert.equal(await page.$eval('#prevPage',node=>node.disabled),true);
        const isQiita=['qiita','note'].includes(bookData[index].kind);
        if(isQiita)await page.waitForSelector('.qiita-tabs');
        assert.equal(await page.$eval('#volume',node=>node.scrollWidth<=node.clientWidth+1),true);
        if(!isQiita)assert.equal(await page.$eval('.cover',node=>node.scrollHeight<=node.clientHeight+1),true);
        if(index===1)await page.screenshot({path:path.join(os.tmpdir(),`town-book-cover-${width}.png`)});
        for(let item=0;item<bookData[index].pages.length;item++){
          if(!isQiita||item>0)await page.click('#flip');assert.deepEqual(await frame(),initial);
          if(isQiita)await page.waitForSelector('#volume .qiita-page');
          const overflow=await page.$eval('#volume',node=>({scroll:node.scrollWidth,width:node.clientWidth}));
          assert(overflow.scroll<=overflow.width+1,JSON.stringify({width,index,item,overflow}));
          const text=await page.$eval('.reading-copy',node=>node.textContent);
          const expected=await page.evaluate(html=>{const node=document.createElement('div');node.innerHTML=html;return node.textContent;},bookData[index].pages[item].html);
          if(isQiita){
            const heading=await page.evaluate(html=>{const node=document.createElement('div');node.innerHTML=html;return node.querySelector('h2').textContent;},bookData[index].pages[item].html);
            assert(text.includes(item===0&&bookData[index].kind==='qiita'?'仕事の、つまずき地図':heading));
          }
          else assert.equal(text,expected);
          await page.$eval('#volume',node=>{node.scrollTop=node.scrollHeight;});
          assert.equal(await page.$eval('#flip',node=>{const rect=node.getBoundingClientRect();return rect.bottom<=innerHeight;}),true);
          if(index===1&&item===0)await page.screenshot({path:path.join(os.tmpdir(),`town-book-page-${width}.png`)});
        }
        assert.equal(await page.$eval('#flip',node=>node.disabled),true);
        await page.keyboard.press('ArrowLeft');assert.deepEqual(await frame(),initial);
        assert.equal(await page.$eval('#volume',node=>node.scrollTop),0);
        await page.keyboard.press('Escape');assert.equal(await page.$eval('#book',node=>node.open),false);
        await page.waitForFunction(()=>document.querySelector('#bookshop').open);
      }
      console.log('PASS:',width,bookData.length,'intact thumbnails, stable page frames, all shared content, internal scroll and controls');
    }
    await page.setViewport({width:390,height:844});await chooseBook(page,1);await page.waitForFunction(()=>document.querySelector("#book").open);await page.click('#flip');
    const before=await page.$eval('#folio',node=>node.textContent);
    async function swipe(dx,dy){await page.evaluate(({dx,dy})=>{const node=document.querySelector('#volume');for(const [type,touches] of [['touchstart',[{clientX:200,clientY:400}]],['touchend',[{clientX:200+dx,clientY:400+dy}]]]){const event=new Event(type);Object.defineProperty(event,'touches',{value:type==='touchstart'?touches:[]});Object.defineProperty(event,'changedTouches',{value:touches});node.dispatchEvent(event);}},{dx,dy});}
    await swipe(-80,-250);assert.equal(await page.$eval('#folio',node=>node.textContent),before);
    await swipe(-110,4);assert.notEqual(await page.$eval('#folio',node=>node.textContent),before);
    assert.deepEqual(errors,[]);console.log('PASS: vertical reading keeps its page, horizontal swipe turns pages, no JavaScript errors');
  }finally{if(browser)await browser.close();server.closeAllConnections();server.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
