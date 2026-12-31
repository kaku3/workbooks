const assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const puppeteer=require('puppeteer');
const root=path.resolve(__dirname,'../..');
const types={'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8','.css':'text/css','.json':'application/json','.webmanifest':'application/manifest+json','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.mp4':'video/mp4'};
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
    browser=await puppeteer.launch({executablePath:process.env.TOWN_BROWSER||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,pipe:true,args:['--disable-gpu']});
    const page=await browser.newPage(),errors=[],dataResponses=[];
    await page.evaluateOnNewDocument(()=>{
      localStorage.setItem('workbooks-town:recent-v1',JSON.stringify([{id:'design-layer-drill',openedAt:Date.now()}]));
    });
    page.on('pageerror',error=>errors.push(String(error)));
    page.on('response',res=>{if(res.url().endsWith('/assets/content-data.js'))dataResponses.push({url:res.url(),status:res.status(),type:res.headers()['content-type']});});
    await page.setRequestInterception(true);
    page.on('request',req=>req.url().includes('/scripts/engine.js')||req.url().includes('gc.zgo.at')?req.abort():req.continue());
    const origin=`http://127.0.0.1:${server.address().port}`;
    for(const pathname of ['/27_town/src/index.html','/docs/town/index.html']){
      const responsesBeforeVisit=dataResponses.length;
      await page.setViewport({width:1440,height:844});
      await page.goto(origin+pathname,{waitUntil:'domcontentloaded'});
      await page.waitForSelector('#catalog-groups .catalog-stop');
      assert(dataResponses.length>responsesBeforeVisit);
      const production=pathname.startsWith('/docs/');
      const gameCenterURL=origin+(production?'/docs/game-center/':'/30_game-center/src/');
      if(production)await page.waitForFunction(()=>!!navigator.serviceWorker.controller,{timeout:60000});
      assert.ok(await page.evaluate(()=>Array.isArray(window.workbooksContent.categories)));
      await page.waitForFunction(()=>!document.body.classList.contains('town-loading'));
      await page.$eval('#gacha',dialog=>{if(dialog.open)dialog.close();});
      await page.click('#all');
      await page.waitForSelector('#catalog[open]');
      const workbookCount=await page.evaluate(()=>{
        const {categories,pickups}=window.workbooksContent;
        return categories.reduce((count,category)=>count+category.items.length,pickups.length);
      });
      assert.equal(await page.$$eval('#catalog-groups a[data-workbook-id]',links=>links.length),workbookCount);
      const rooms=await page.$$eval('.catalog-stop',cards=>cards.map(card=>{
        const {backgroundImage,backgroundPosition}=getComputedStyle(card.querySelector('.room-art'),'::before');
        return {id:card.dataset.room,label:card.querySelector('h3').textContent,backgroundImage,backgroundPosition};
      }));
      assert.deepEqual(rooms.map(room=>room.label),['学びのアトリエ','喫茶 じっくり','町の研究所','市民会館','株式会社 コウカンゲン','うんちく書房']);
      assert.equal(new Set(rooms.map(room=>room.backgroundImage+room.backgroundPosition)).size,rooms.length);
      assert(rooms.every(room=>room.backgroundImage.includes(room.id==='office'?'/assets/office-room.webp':'/assets/catalog-rooms.webp')));
      assert.deepEqual(await page.$$eval('#nav [data-destination]',buttons=>buttons.map(button=>button.dataset.destination).slice(-4)),['OFFICE','BOOKS','ARCADE','GALLERY']);
      assert.deepEqual(await page.$$eval('.ribbon-panel',panels=>panels.slice(0,2).map(panel=>panel.dataset.shop)),['GALLERY','STATION']);
      assert.deepEqual(await page.$eval('[data-shop="GALLERY"] a',link=>[link.textContent,link.href]),
        ['ドット堂に入る',new URL('shops/gallery/index.html',origin+pathname).href]);
      assert.equal(await page.$('header .quick a[href*="game-center"]'),null);
      const arcadeCard='.ribbon-panel[data-shop="ARCADE"]';
      assert.equal(await page.$eval(arcadeCard+' h2',heading=>heading.textContent),'ゲームセンター MONACa');
      assert.deepEqual(await page.$eval(arcadeCard+' a',link=>[link.textContent,link.href]),['MONACaに入る',gameCenterURL]);
      const arcadeLabels=await page.$$eval('#nav [data-destination="ARCADE"] span',labels=>labels.map(label=>[label.textContent,parseFloat(getComputedStyle(label).fontSize)]));
      assert.deepEqual(arcadeLabels.map(([text])=>text),['ゲームセンター','MONACa']);
      assert(arcadeLabels[0][1]<arcadeLabels[1][1]);
      const galleryLabels=await page.$$eval('#nav [data-destination="GALLERY"] span',labels=>labels.map(label=>[label.textContent,parseFloat(getComputedStyle(label).fontSize)]));
      assert.deepEqual(galleryLabels,[['ギャラリー',arcadeLabels[0][1]],['ドット堂',arcadeLabels[1][1]]]);
      const gameCenterPage=await (await fetch(gameCenterURL)).text();
      const exit=gameCenterPage.match(/href="([^"]+)" aria-label="まちに戻る"/);
      assert.equal(new URL(exit?.[1],gameCenterURL).href,new URL('./',origin+pathname).href);
      assert.deepEqual(await page.$$eval('#catalog-groups [data-room="office"] a[data-workbook-id]',links=>links.map(link=>link.dataset.workbookId)),['clearer-explanation-drill','report-drill','design-block-drill']);
      const ribbon=await page.$$eval('.ribbon-panel[data-room]:not([data-shop="ARCADE"])',cards=>cards.map(card=>({
        location:card.querySelector('.plate-head p, .plate-head h2').textContent,
        backgroundPosition:getComputedStyle(card.querySelector('.room-art'),'::before').backgroundPosition,
      })));
      assert.deepEqual(ribbon.map(card=>card.location),rooms.map(room=>room.label));
      assert.deepEqual(ribbon.map(card=>card.backgroundPosition),rooms.map(room=>room.backgroundPosition));
      await page.evaluate(async()=>{
        await Promise.all(['catalog-rooms.webp','office-room.webp'].map(filename=>{
          const image=new Image();image.src='assets/'+filename;return image.decode();
        }));
      });
      const help=id=>`.product-card:has([data-workbook-id="${id}"]) .workbook-help-button`;
      const catalogHelp=id=>`#catalog-groups ${help(id)}`;
      const waitGuide=heading=>page.waitForFunction(heading=>{
        const frame=document.querySelector('#workbook-help-frame');
        return !frame.hidden&&frame.contentDocument?.querySelector('h1')?.textContent.includes(heading);
      },{},heading);
      await page.click(catalogHelp('design-layer-drill'));
      await waitGuide('その文章');
      assert(await page.$('#catalog[open]'));
      await page.keyboard.press('Escape');
      await page.waitForFunction(()=>document.activeElement.matches('.workbook-help-button'));
      await page.click(catalogHelp('learn-with-ai'));
      await waitGuide('AI時代のコードレビュー力試験');
      const aiFrame=await (await page.$('#workbook-help-frame')).contentFrame();
      assert.match(aiFrame.url(),/\/help\/learn-with-ai\.html$/);
      const intro=await aiFrame.$$eval('main > p',paragraphs=>paragraphs.map(paragraph=>paragraph.textContent));
      assert.match(intro[0],/ECサイト.*AIを使いながら修正・改修/);
      assert.match(intro[1],/Gitリポジトリ.*どう直すかを考えます/);
      assert.equal(await aiFrame.$eval('main > h2',heading=>heading.textContent),'身につく力');
      assert.match(await aiFrame.$eval('main > ul',list=>list.textContent),/AIが提案した修正.*判断する力/);
      await page.click('#workbook-help-close');
      if(production){
        await page.setOfflineMode(true);
        await page.click(catalogHelp('learn-with-ai'));
        await waitGuide('AI時代のコードレビュー力試験');
        await page.click('#workbook-help-close');
        await page.setOfflineMode(false);
      }
      const arcadeGuides={
        'clearer-explanation-drill':'もっと伝わる説明ドリル',
        'report-drill':'確認して、回答します。',
        'design-block-drill':'設計ブロックドリル',
      };
      for(const [id,heading] of Object.entries(arcadeGuides)){
        const thumbnail=`#catalog-groups a[data-workbook-id="${id}"]`;
        await page.$eval(thumbnail,link=>{
          link.addEventListener('click',event=>{
            event.preventDefault();
            link.dataset.testLaunched='true';
          },{once:true});
        });
        await page.click(catalogHelp(id));
        await waitGuide(heading);
        if(id==='report-drill'||id==='design-block-drill'){
          const guide=await (await page.$('#workbook-help-frame')).contentFrame();
          const video='h1 + video.help-promo';
          await guide.waitForSelector(`${video}[src]`);
          const media=await guide.$eval(video,element=>({src:element.src,controls:element.controls,autoplay:element.autoplay}));
          assert.deepEqual(media,{src:`${origin}/docs/${id}/assets/promo.mp4`,controls:true,autoplay:false});
          await guide.$eval(video,element=>{element.preload='metadata';element.load();});
          await guide.waitForFunction(selector=>document.querySelector(selector).readyState>=1,{},video);
          if(id==='report-drill'){
            const waitTownAudio=active=>page.waitForFunction(async active=>{
              const {audioManager}=await import('./scripts/audio/audio-manager.js');
              return audioManager.isActive()===active;
            },{},active);
            await waitTownAudio(true);
            const playPromo=()=>guide.$eval(video,element=>{element.muted=true;return element.play();});
            await playPromo();
            await waitTownAudio(false);
            await guide.$eval(video,element=>element.pause());
            await waitTownAudio(true);
            await playPromo();
            await waitTownAudio(false);
            await page.click('#workbook-help-close');
            await waitTownAudio(true);
            await page.click(catalogHelp(id));
            await waitGuide(heading);
          }
        }
        assert.equal(await page.$eval('#workbook-help-start',button=>button.textContent),'やってみる');
        await page.click('#workbook-help-start');
        assert.equal(await page.$eval(thumbnail,link=>link.dataset.testLaunched),'true');
        assert.equal(await page.$('#workbook-help[open]'),null);
      }
      await page.click(catalogHelp('commu-checker'));
      await waitGuide('コミュ力診断');
      assert.equal(await page.$eval('#workbook-help-actions',actions=>actions.hidden),true);
      const commuFrame=await (await page.$('#workbook-help-frame')).contentFrame();
      const commuIntro=await commuFrame.$$eval('main > p',paragraphs=>paragraphs.map(paragraph=>paragraph.textContent));
      assert.match(commuIntro[0],/AI時代/);
      assert.match(commuIntro[1],/18問に5段階.*トレーニング/);
      assert.deepEqual(await commuFrame.$$eval('main > ul strong',roles=>roles.map(role=>role.textContent)),['メンター','メンティ']);
      assert.equal(page.url(),origin+pathname);
      await page.click('#workbook-help-close');
      await page.setViewport({width:390,height:844});
      assert(await page.$eval('#catalogItems',items=>items.scrollWidth<=items.clientWidth+1));
      await page.click(catalogHelp('think-lab-from-buggy-code'));
      await waitGuide('ThinkLabのプレイ方法');
      const thinkLabFrame=await (await page.$('#workbook-help-frame')).contentFrame();
      assert.equal(await thinkLabFrame.$('.app-container'),null,'the guide does not start the game');
      const demoState=await thinkLabFrame.$eval('.bug-demo',demo=>{
        const previous=demo.dataset.fixed;
        demo.querySelector('button').click();
        return previous;
      });
      await thinkLabFrame.waitForFunction(previous=>document.querySelector('.bug-demo').dataset.fixed!==previous,{},demoState);
      await page.click('#workbook-help-close');
      const recentHelp='#catalog-recent [data-recent-id="design-layer-drill"] .workbook-help-button';
      await page.$eval(recentHelp,button=>button.scrollIntoView({block:'center'}));
      await page.click(recentHelp);
      await waitGuide('その文章');
      await page.click('#workbook-help-close');
      await page.$eval('#catalog-search',search=>{
        search.value='順番';
        search.dispatchEvent(new Event('input'));
      });
      assert.equal(await page.$$eval('.catalog-stop:not([hidden])',cards=>cards.length),1);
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
      await page.setViewport({width:1440,height:844});
      await page.evaluate(()=>document.body.classList.remove('town-loading','town-unavailable'));
      await page.$eval('#nav [data-destination="WORKSHOP"]',button=>button.click());
      await page.$eval('#catalogClose',button=>button.click());
      await page.click(`#fixedPlate ${help('design-layer-drill')}`);
      await waitGuide('その文章');
      await page.click('#workbook-help-close');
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
        if(width===390||width===1440){
          const artwork=await page.$$eval('.ribbon-panel .room-art',rooms=>rooms.map(room=>{
            const rect=room.getBoundingClientRect(),image=getComputedStyle(room,'::before');
            return {width:rect.width,height:rect.height,imageWidth:parseFloat(image.width),imageHeight:parseFloat(image.height)};
          }));
          assert(new Set(artwork.map(room=>room.width)).size>1,`${width}px: ribbon cards retain different widths`);
          assert(artwork.every(({width,height,imageWidth,imageHeight})=>
            imageWidth>=width-1&&imageHeight>=height-1&&Math.abs(imageWidth/imageHeight-1.5)<.01
          ),`${width}px: interiors cover cards without stretching`);
        }
      }
      await page.click('#all');
      await page.$eval('#catalog-search',search=>{
        search.value='';
        search.dispatchEvent(new Event('input'));
      });
      const arcadeDestination=await page.$eval('#catalog-groups a[data-workbook-id="clearer-explanation-drill"]',link=>link.href);
      await page.click(catalogHelp('clearer-explanation-drill'));
      await waitGuide(arcadeGuides['clearer-explanation-drill']);
      await Promise.all([page.waitForNavigation({waitUntil:'domcontentloaded'}),page.click('#workbook-help-start')]);
      assert.equal(page.url(),arcadeDestination);
      console.log(`PASS ${pathname}: catalog, workbook links, arcade help and GAME CENTER URLs`);
    }
    assert(dataResponses.every(res=>res.status===200&&res.type.startsWith('application/javascript')));
    assert.deepEqual(errors,[]);
    await page.goto('about:blank');
    await page.setRequestInterception(false);
    await page.close();
  }finally{if(browser)await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);process.exitCode=1;});
