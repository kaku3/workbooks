const fs=require('node:fs');
const path=require('node:path');
const {spawn,spawnSync}=require('node:child_process');
const {once}=require('node:events');
const {chromium}=require('playwright');
const {createPromoServer}=require('./server.cjs');
const edition2=process.argv.includes('--v2');
const root=__dirname,output=path.join(root,'output',edition2?'promo2':''),work=path.join(root,'work',edition2?'promo2':'');
const ffmpeg=process.env.FFMPEG||path.join(path.dirname(require.resolve('@ffmpeg-installer/win32-x64/package.json')),'ffmpeg.exe');
const fps=Number(process.env.PROMO_FPS||30),width=1920,height=1080;
const mode=process.argv.includes('--probe')?'probe':process.argv.includes('--test')?'test':'render';
const selected=process.argv.find(arg=>arg.startsWith('--only='))?.slice(7).split(',');
const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
const baseDate=new Date('2026-12-02T10:00:00+09:00');
const clipFrames=new Map();
const clipEvents=new Map();
let eventSink=null,eventFrame=0;
function mark(type,details={}) {if(eventSink)eventSink.push({type,time:eventFrame/fps,...details});}

async function openPage(context,url,town=false) {
  console.log('OPEN',url);
  const page=await context.newPage();
  page.on('pageerror',error=>console.error('PAGE ERROR:',error.message));
  await page.clock.install({time:baseDate});
  await page.goto(url,{waitUntil:'domcontentloaded'});
  console.log('LOADED',url);
  if(town) {
    for(let attempt=0;attempt<300;attempt++) {
      if(await page.evaluate(()=>!!window.workbooksTownPromo))break;
      if(attempt===299)throw new Error('Town did not initialize');
      await new Promise(resolve=>setTimeout(resolve,100));
    }
  }
  else await page.waitForLoadState('load');
  await page.evaluate(()=>document.fonts.ready);
  await page.clock.pauseAt(await page.evaluate(()=>Date.now()+100));
  await page.addStyleTag({content:`
    *,*::before,*::after{scroll-behavior:auto!important;caret-color:transparent!important}
    #town-metrics,#town-time-controls,#guide-speech,#guide-talk{display:none!important}
    #promo-caption{position:fixed;z-index:1000;bottom:46px;left:50%;transform:translateX(-50%);padding:20px 52px;
      min-width:1080px;max-width:94vw;text-align:center;font:600 64px/1.4 "Yu Gothic","Meiryo",sans-serif;
      letter-spacing:.06em;color:#23334d;background:rgba(248,246,240,.38);text-shadow:0 1px 0 #fff7;
      border:1px solid #fff3;white-space:nowrap;pointer-events:none}
    #promo-ending{position:fixed;inset:0;z-index:1001;display:flex;flex-direction:column;align-items:center;
      justify-content:center;color:#f8f6f0;background:#101b2b88;font-family:"Yu Gothic","Meiryo",sans-serif;pointer-events:none}
    #promo-ending b{font-size:82px;letter-spacing:.13em;line-height:1.5}
    #promo-ending p{font-size:34px;letter-spacing:.13em;margin:18px 0 40px}
    #promo-ending span{font-size:40px;letter-spacing:.025em;border-top:1px solid #f8f6f060;padding-top:26px}
    #promo-caption[hidden],#promo-ending[hidden]{display:none}
    #promo-prologue{position:fixed;inset:0;z-index:1002;display:flex;flex-direction:column;align-items:center;justify-content:center;
      gap:30px;background:#101b2b;color:#f8f6f0;font:500 56px/1.7 "Yu Gothic","Meiryo",sans-serif;letter-spacing:.08em}
    #promo-prologue[hidden]{display:none}
    #promo-cursor{position:fixed;z-index:2000;width:28px;height:36px;pointer-events:none;filter:drop-shadow(0 2px 3px #0008)}
    #promo-cursor[hidden]{display:none}
  `});
  await page.evaluate(()=>{
    const caption=document.createElement('div');caption.id='promo-caption';caption.hidden=true;document.body.append(caption);
    const end=document.createElement('div');end.id='promo-ending';end.hidden=true;
    end.innerHTML='<b>WORKBOOKS TOWN</b><p>日常を、ちょっとよくする教養。</p><span>https://kaku3.github.io/workbooks/town/</span>';
    document.body.append(end);
    const prologue=document.createElement('div');prologue.id='promo-prologue';prologue.hidden=true;
    prologue.innerHTML='<span>いつもと違う電車に乗ったら</span><span>見知らぬ街についた</span>';document.body.append(prologue);
    const cursor=document.createElement('div');cursor.id='promo-cursor';cursor.hidden=true;
    cursor.innerHTML='<svg viewBox="0 0 28 36"><path d="M3 2v27l7-7 6 12 5-3-6-11 10-1Z" fill="#f8f6f0" stroke="#23334d" stroke-width="2"/></svg>';
    document.body.append(cursor);
  });
  if(edition2) {
    await page.addStyleTag({content:`
      #promo-caption{top:auto!important;bottom:36px!important;padding:0;min-width:0;width:max-content;max-width:94vw;
        border:0;background:none;font:400 64px/1.5 "Yu Mincho","Hiragino Mincho ProN","Meiryo",serif;
        color:#f8f6f0;letter-spacing:.045em;text-shadow:0 2px 5px #101b2bb0}
      #promo-caption span{display:inline-block}#promo-caption span+span:not([hidden]){margin-left:.45em}
      #promo-caption span[hidden]{display:none}
      #promo-subtitle-shade{position:fixed;left:0;right:0;bottom:0;height:180px;z-index:999;pointer-events:none;
        background:linear-gradient(transparent,rgba(10,18,29,.66))}#promo-subtitle-shade[hidden]{display:none}
      #fixedPlate{bottom:146px}#park-tools{display:none!important}
      #promo-prologue{font:400 64px/1.8 "Yu Mincho","Hiragino Mincho ProN","Meiryo",serif;gap:24px}
      #promo-ending b{font-size:90px}#promo-ending p{font-size:40px}#promo-ending span{font-size:44px}
    `});
    await page.locator('#promo-prologue span').nth(1).evaluate(node=>{node.textContent='見知らぬ街についた。';});
    await page.evaluate(()=>{const shade=document.createElement('div');shade.id='promo-subtitle-shade';shade.hidden=true;document.body.append(shade);});
  }
  await page.clock.runFor(500);
  await page.evaluate(async()=>{
    await Promise.all([...document.images].map(image=>{image.loading='eager';return image.decode().catch(()=>{});}));
  });
  return page;
}
async function townPosition(page,value,warp=false) {
  await page.evaluate(({value,warp})=>window.workbooksTownPromo.position(value,warp),{value,warp});
}
async function townTime(page,value) {await page.evaluate(value=>window.workbooksTownDebug.setTime(value),value);}
async function text(page,value,opacity=1) {
  await page.evaluate(({value,opacity})=>{const node=document.querySelector('#promo-caption');node.hidden=!value;node.textContent=value;node.style.opacity=String(opacity);
    const shade=document.querySelector('#promo-subtitle-shade');if(shade){shade.hidden=!value;shade.style.opacity=String(opacity);}
  },{value,opacity});
}
async function thought(page,first,second='',opacity=1,secondOpacity=1,night=false,bottom=320,top=null) {
  await page.evaluate(({first,second,opacity,secondOpacity,night,bottom,top})=>{
    const node=document.querySelector('#promo-caption');
    if(node.dataset.thought!==first+'|'+second) {
      const a=document.createElement('span'),b=document.createElement('span');a.textContent=first;b.textContent=second;
      b.hidden=!second;node.replaceChildren(a,b);node.dataset.thought=first+'|'+second;
    }
    node.hidden=!first;node.style.opacity=String(opacity);node.children[1].style.opacity=String(secondOpacity);
    node.classList.toggle('is-night',night);node.style.setProperty('--thought-bottom',top===null?bottom+'px':'auto');
    node.style.setProperty('--thought-top',top===null?'auto':top+'px');
    node.classList.toggle('is-sky',top!==null);
    const shade=document.querySelector('#promo-subtitle-shade');if(shade){shade.hidden=!first;shade.style.opacity=String(opacity);}
  },{first,second,opacity,secondOpacity,night,bottom,top});
}
async function prologue(page,t,seconds=4) {
  await page.evaluate(({first,second,opacity})=>{
    const node=document.querySelector('#promo-prologue');node.hidden=false;node.style.opacity=String(opacity);
    node.children[0].style.opacity=String(first);node.children[1].style.opacity=String(second);
  },{first:smooth(t/.45),second:smooth((t-.7)/.55),opacity:smooth((seconds-t)/.45)});
}
async function posterClip(page) {
  const name='00-poster',target=path.join(work,name+'.mp4');
  if(selected&&!selected.includes(name)) {
    const previous=JSON.parse(fs.readFileSync(path.join(work,name+'.json'),'utf8'));
    if(previous.frames!==8||previous.fps!==fps)throw new Error('Poster must have exactly eight frames');
    clipFrames.set(target,8);clipEvents.set(target,[]);return target;
  }
  await page.bringToFront();await townPosition(page,12,true);await page.clock.runFor(600);
  await page.evaluate(()=>{
    const selectors=['header','nav','#fixedPlate','#walkHint','#park-tools'];
    window.__posterVisibility=selectors.map(selector=>{const node=document.querySelector(selector);const before=node.style.visibility;node.style.visibility='hidden';return {selector,before};});
    const node=document.querySelector('#promo-ending');node.hidden=false;node.style.opacity='1';
    node.style.background='linear-gradient(180deg,rgba(16,27,43,.22),rgba(16,27,43,.65))';
  });
  const still=path.join(output,'poster-first-frame.jpg');
  await page.screenshot({path:still,type:'jpeg',quality:94,animations:'allow'});
  const result=spawnSync(ffmpeg,['-y','-hide_banner','-loglevel','error','-loop','1','-framerate',String(fps),'-i',still,
    '-frames:v','8','-an','-c:v','libx264','-preset','medium','-crf','20','-pix_fmt','yuv420p','-r',String(fps),'-movflags','+faststart',target],{windowsHide:true,encoding:'utf8'});
  if(result.status!==0)throw new Error(result.stderr);
  clipFrames.set(target,8);clipEvents.set(target,[]);
  fs.writeFileSync(path.join(work,name+'.json'),JSON.stringify({frames:8,fps,seconds:8/fps,events:[],poster:true},null,2));
  await page.evaluate(()=>{
    const node=document.querySelector('#promo-ending');node.hidden=true;node.style.opacity='';node.style.background='';
    for(const {selector,before} of window.__posterVisibility)document.querySelector(selector).style.visibility=before;
  });
  console.log('DONE 00-poster: exactly 8 identical source frames, no fade');return target;
}
async function encodeClip(name,page,seconds,update,actions={},finishWhen=null) {
  await page.bringToFront();await page.clock.runFor(20);
  const target=path.join(work,name+'.mp4');
  if(selected&&!selected.includes(name)) {
    if(!fs.existsSync(target))throw new Error('Missing reusable clip: '+target);
    const cache=path.join(work,name+'.json');
    const previous=fs.existsSync(cache)?JSON.parse(fs.readFileSync(cache,'utf8')):{frames:Math.round(seconds*fps),fps};
    if(previous.fps!==fps)throw new Error('Cannot reuse a different frame rate: '+name);
    clipFrames.set(target,previous.frames);
    clipEvents.set(target,previous.events||[]);
    console.log('REUSE',name);return target;
  }
  const frames=Math.round(seconds*fps);
  const encoder=spawn(ffmpeg,['-y','-hide_banner','-loglevel','error','-f','image2pipe','-vcodec','mjpeg','-framerate',String(fps),'-i','pipe:0',
    '-an','-c:v','libx264','-preset','medium','-crf','20','-pix_fmt','yuv420p','-r',String(fps),'-movflags','+faststart',target],{windowsHide:true});
  let errors='';encoder.stderr.on('data',data=>errors+=data);
  const completion=new Promise((resolve,reject)=>{encoder.on('error',reject);encoder.on('close',code=>code===0?resolve():reject(new Error(errors)));});
  const start=Date.now();
  let written=0,finishedAt=null,entranceStill=false,previousEntry=null,passed=false;
  const steps=new Set(),events=[];eventSink=events;
  for(let frame=0;frame<frames;frame++) {
    eventFrame=frame;
    const t=frame/fps;
    if(actions[frame])await actions[frame]();
    if(update)await update(t,seconds);
    await page.clock.runFor(1000/fps);
    await page.evaluate(()=>{
      for(const animation of document.getAnimations()) {
        if(animation.__promoStart===undefined){animation.__promoStart=performance.now();animation.pause();}
        animation.currentTime=Math.max(0,performance.now()-animation.__promoStart);
      }
    });
    if(name==='03a-card-entry') {
      const state=await page.evaluate(()=>window.workbooksTownDebug.state());
      if(state.entry&&!previousEntry)mark('door_open');
      if(state.entry?.phase==='zoom'&&previousEntry?.phase!=='zoom')mark('zoom_start');
      for(const threshold of [.15,.45,.75])if(state.guide.entryProgress>=threshold&&!steps.has(threshold)) {
        steps.add(threshold);mark('entry_step',{threshold});
      }
      if(state.guide.entryProgress===1&&!steps.has('inside')){steps.add('inside');mark('entered');}
      if(state.entry?.phase==='fade'&&previousEntry?.phase!=='fade')mark('fade_start');
      previousEntry=state.entry;
    }
    if(name==='03c-design'&&!passed&&await page.locator('.case[data-result="pass"]').count()) {
      mark('test_pass');passed=true;
    }
    const jpeg=await page.screenshot({type:'jpeg',quality:90,animations:'allow',timeout:60000});
    if(!encoder.stdin.write(jpeg))await once(encoder.stdin,'drain');
    written++;
    if(frame===Math.min(frames-1,Math.round(fps*(name==='03a-card-entry'?.9:1.5)))) {
      fs.writeFileSync(path.join(output,name+'.jpg'),jpeg);
    }
    if(name==='03a-card-entry'&&!entranceStill) {
      const entry=await page.evaluate(()=>window.workbooksTownDebug.state().entry);
      if(entry?.phase==='zoom'&&entry.progress>.55) {
        fs.writeFileSync(path.join(output,'03a-entering.jpg'),jpeg);entranceStill=true;
      }
    }
    if(frame%fps===0)console.log(`${name}: ${frame}/${frames} frames (${((Date.now()-start)/1000).toFixed(1)}s elapsed)`);
    if(finishWhen&&await finishWhen())finishedAt??=frame;
    if(finishedAt!==null&&frame-finishedAt>=Math.round(fps*.2))break;
  }
  encoder.stdin.end();await completion;
  clipFrames.set(target,written);
  clipEvents.set(target,events);eventSink=null;
  fs.writeFileSync(path.join(work,name+'.json'),JSON.stringify({frames:written,fps,seconds:written/fps,events},null,2));
  console.log(`DONE ${name}: ${written/fps}s`);return target;
}

async function main() {
  fs.mkdirSync(output,{recursive:true});fs.mkdirSync(work,{recursive:true});
  const server=createPromoServer();await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const base=`http://127.0.0.1:${server.address().port}/workbooks/`;
  let browser;
  try {
    browser=await chromium.launch({executablePath:process.env.TOWN_BROWSER||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
      headless:true,args:['--enable-webgl','--ignore-certificate-errors','--disable-dev-shm-usage',...(process.env.PROMO_SOFTWARE?['--use-angle=swiftshader','--enable-unsafe-swiftshader']:[])]});
    const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:1,ignoreHTTPSErrors:true,locale:'ja-JP',timezoneId:'Asia/Tokyo'});
    await context.addInitScript(()=>{let seed=74319;Math.random=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};});
    await context.route(/goatcounter|gc\.zgo\.at/,route=>route.fulfill({status:204,body:''}));
    await context.route('**/three@0.160.0/build/three.module.js',route=>route.fulfill({
      contentType:'application/javascript',path:path.join(root,'node_modules/three/build/three.module.js')}));
    const town=await openPage(context,base+'town/index.html?debug=1&at=2026-12-02T10:00',true);
    const info=await town.evaluate(()=>window.workbooksTownPromo.info());console.log(JSON.stringify(info));
    fs.writeFileSync(path.join(output,'capture-info.json'),JSON.stringify({width,height,fps,mode,...info},null,2));
    const organize=await openPage(context,base+'organize-drill/index.html');
    await organize.locator('#start3').click({force:true});await organize.clock.runFor(200);
    const design=await openPage(context,base+'design-block-drill/index.html?drill=order-basics');
    if(await design.locator('#assignmentDialog[open]').count()) {
      await design.locator('#assignmentDialog h2').click({force:true});
      await design.locator('#closeAssignment').click({force:true});
      await design.clock.runFor(300);
    }
    if(mode==='probe') {
      for(const [name,page]of [['town',town],['organize',organize],['design',design]]) {
        await page.screenshot({path:path.join(output,'probe-'+name+'.jpg'),type:'jpeg',quality:92});
        console.log(name,await page.locator('button').evaluateAll(nodes=>nodes.filter(n=>n.getBoundingClientRect().height).slice(0,35).map(n=>({id:n.id,class:n.className,text:n.textContent.slice(0,45)}))));
      }
      return;
    }
    if(mode==='test') {
      await encodeClip('test-prologue',town,3,t=>prologue(town,t,3));
      return;
    }
    const clips=[];
    clips.push(await posterClip(town));
    await town.bringToFront();
    await town.clock.fastForward(12000);
    await townPosition(town,0,true);
    await town.clock.runFor(2800);
    clips.push(await encodeClip('00-prologue',town,4,t=>prologue(town,t)));
    await town.locator('#promo-prologue').evaluate(node=>{node.hidden=true;});
    await town.evaluate(()=>window.workbooksTownPromo.trainTime(14000));
    await town.evaluate(()=>window.workbooksTownPromo.wave());
    clips.push(await encodeClip('01-arrival',town,3,null));
    await text(town,'');
    await town.locator('#promo-caption').evaluate(node=>{node.style.top='145px';node.style.bottom='auto';});
    clips.push(await encodeClip('02-stroll',town,7,async t=>{
      const value=12*smooth(t/5.6);
      await townPosition(town,value);
      const minutes=Math.round(600+450*smooth(t/6.8));
      await townTime(town,`2026-12-02T${String(Math.floor(minutes/60)).padStart(2,'0')}:${String(minutes%60).padStart(2,'0')}`);
      if(edition2)await thought(town,'どこへともなく、歩いてみる。','',smooth((t-1)/.5)*smooth((4.8-t)/.6),1,true);
      else {
        const phrase=t<3.6?'お店に置いてあるのは':'ちょっとしたドリル？';
        const alpha=t<3.6?smooth((t-.4)/.4)*smooth((3.6-t)/.4):smooth((t-3.6)/.4)*smooth((7-t)/.35);
        await text(town,phrase,alpha);
      }
    }));
    if(selected&&!selected.includes('02-stroll'))await townPosition(town,12,true);
    await townTime(town,'2026-12-02T17:30');
    await text(town,'');
    await town.clock.runFor(500);
    let choice=null;
    const selectedProduct='[data-shop="WORKSHOP"] a[href*="organize-drill"]';
    clips.push(await encodeClip('03a-card-entry',town,5,async t=>{
      if(edition2)await thought(town,'カフェのメニュー……','なのかこれ？',smooth(t/.35)*smooth((3.35-t)/.5),smooth((t-1.65)/.35),true);
      if(choice&&t>=.2&&t<1.4) {
        const p=smooth((t-.2)/.8),x=choice.x-150*(1-p),y=choice.y-95*(1-p);
        await town.mouse.move(x,y);
        await town.locator('#promo-cursor').evaluate((node,{x,y})=>{node.hidden=false;node.style.left=x+'px';node.style.top=y+'px';},{x,y});
      }
    },{
      [Math.round(.2*fps)]:async()=>{
        const box=await town.locator(selectedProduct).boundingBox();
        if(!box)throw new Error('Street card is not visible');
        choice={x:box.x+box.width/2,y:box.y+box.height/2};
        await town.locator('#promo-cursor').evaluate(node=>document.body.append(node));
      },
      [Math.round(1.4*fps)]:async()=>{
        await town.locator('#promo-cursor').evaluate(node=>{node.hidden=true;});
        mark('card_select');
        await town.locator(selectedProduct).click({force:true});
      },
      [Math.round(1.65*fps)]:async()=>{if(edition2)mark('puzzled');}
    },async()=>town.evaluate(()=>!!window.__promoDestination)));
    if(!selected||selected.includes('03a-card-entry')) {
      const destination=await town.evaluate(()=>window.__promoDestination);
      if(!destination?.includes('/organize-drill/'))throw new Error('Street card entrance did not complete: '+destination);
      const entryEvidence=await town.evaluate(()=>({source:'street-card',catalogOpened:document.querySelector('#catalog').open,
        destination:window.__promoDestination,fade:document.querySelector('#town-fade').style.opacity}));
      if(entryEvidence.catalogOpened)throw new Error('Catalog should stay closed');
      if(entryEvidence.fade!=='1')throw new Error('Entry did not end in a fade');
      fs.writeFileSync(path.join(output,'entry-evidence.json'),JSON.stringify(entryEvidence,null,2));
    }
    await town.evaluate(()=>window.workbooksTownPromo.reset());
    await text(organize,'');
    const first=organize.locator('.diagram-node').first();
    const nodeBox=await first.boundingBox(),canvasBox=await organize.locator('#diagramCanvas').boundingBox();
    const from={x:nodeBox.x+nodeBox.width/2,y:nodeBox.y+nodeBox.height/2};
    const to={x:canvasBox.x+220,y:canvasBox.y+120};
    let connection=0;
    const nodeClick=label=>async()=>{if(connection++)mark('card_connect',{note:connection-2});await organize.locator('.diagram-node').filter({hasText:label}).first().click({force:true});};
    clips.push(await encodeClip('03b-organize',organize,3.5,async t=>{
      if(t>=.5&&t<=1.5){const p=smooth((t-.5));await organize.mouse.move(from.x+(to.x-from.x)*p,from.y+(to.y-from.y)*p);}
    },{
      [Math.round(.5*fps)]:async()=>{mark('card_drag');await organize.mouse.move(from.x,from.y);await organize.mouse.down();},
      [Math.round(1.5*fps)]:async()=>{mark('card_drop');await organize.mouse.up();},
      [Math.round(1.8*fps)]:nodeClick('利用者が注文内容'),
      [Math.round(2.1*fps)]:nodeClick('システムが在庫'),
      [Math.round(2.4*fps)]:nodeClick('決済を処理'),
      [Math.round(2.7*fps)]:nodeClick('倉庫へ出荷'),
      [Math.round(3*fps)]:nodeClick('利用者へ発送')
    }));
    await text(design,'');
    await design.locator('[data-speed="325"]').click({force:true});
    clips.push(await encodeClip('03c-design',design,3.5,null,{
      [Math.round(.2*fps)]:async()=>design.locator('[data-node="stock"] .node-action').click({force:true}),
      [Math.round(.45*fps)]:async()=>design.locator('[data-route="success"] .route-current button').click({force:true}),
      [Math.round(.65*fps)]:async()=>{mark('route_change');await design.locator('[data-route="success"] [data-target="payment"]').click({force:true});},
      [Math.round(.85*fps)]:async()=>design.locator('[data-route="failure"] .route-current button').click({force:true}),
      [Math.round(1.05*fps)]:async()=>{mark('route_change');await design.locator('[data-route="failure"] [data-target="shortage"]').click({force:true});},
      [Math.round(1.3*fps)]:async()=>design.locator('#closeBlockDrawer').click({force:true}),
      [Math.round(1.5*fps)]:async()=>{mark('test_play');await design.locator('#play').click({force:true});}
    }));
    await town.bringToFront();await townPosition(town,48,true);await town.clock.runFor(500);
    clips.push(await encodeClip('04a-winter-park',town,4,edition2?async t=>thought(town,'また、来てみよう。','',smooth((t-1)/.55)*smooth((4-t)/.55),1,true):null,{
      [Math.round(.35*fps)]:async()=>townTime(town,'2026-12-02T20:30'),
      [Math.round(2.4*fps)]:async()=>town.evaluate(()=>window.workbooksTownPromo.wave())
    }));
    if(selected&&!selected.includes('04a-winter-park')) {
      await townTime(town,'2026-12-02T20:30');await town.clock.runFor(2000);
    }
    await text(town,'');
    clips.push(await encodeClip('06-ending',town,5,async t=>{
      await town.evaluate(opacity=>{
        const node=document.querySelector('#promo-ending');node.hidden=false;node.style.opacity=String(opacity);
        document.querySelector('header').style.visibility='hidden';document.querySelector('nav').style.visibility='hidden';
        document.querySelector('#walkHint').style.visibility='hidden';
      },smooth(t/.45));
    }));
    const list=path.join(work,'concat.txt');fs.writeFileSync(list,clips.map(file=>`file '${file.replace(/\\/g,'/')}'`).join('\n'));
    const final=path.join(output,'workbooks-town-promo.mp4');
    const beforeSound=path.join(output,'workbooks-town-promo-before-sfx-silent.mp4');
    if(fs.existsSync(final)&&!fs.existsSync(beforeSound))fs.copyFileSync(final,beforeSound);
    const original=path.join(output,'workbooks-town-promo-v1.mp4');
    if(fs.existsSync(final)&&!fs.existsSync(original))fs.copyFileSync(final,original);
    function run(args){const result=spawnSync(ffmpeg,args,{windowsHide:true,encoding:'utf8',maxBuffer:8*1024*1024});if(result.status!==0)throw new Error(result.stderr);return result.stderr;}
    const expectedFrames=clips.reduce((sum,file)=>sum+clipFrames.get(file),0);
    const duration=expectedFrames/fps;
    run(['-y','-hide_banner','-loglevel','error','-f','concat','-safe','0','-i',list,'-c','copy','-movflags','+faststart',final]);
    run(['-y','-hide_banner','-loglevel','error','-i',final,'-vf',`fps=${(12/duration).toFixed(8)},scale=480:270,tile=4x3`,'-frames:v','1',path.join(output,'contact-sheet.jpg')]);
    run(['-y','-hide_banner','-loglevel','error','-ss',String(Math.max(0,duration-2)),'-i',final,'-frames:v','1',path.join(output,'poster.jpg')]);
    const validation=run(['-hide_banner','-i',final,'-map','0:v:0','-f','null','-']);
    const frameCounts=[...validation.matchAll(/frame=\s*(\d+)/g)].map(match=>Number(match[1]));
    const frameCount=frameCounts.at(-1);
    if(frameCount!==expectedFrames||!validation.includes('1920x1080')||!validation.includes('h264'))throw new Error('Unexpected output format: '+validation);
    let elapsed=0;
    const scenes=clips.map(file=>{const start=elapsed;elapsed+=clipFrames.get(file)/fps;return {file:path.basename(file),start,end:elapsed};});
    const metadata={file:final,durationSeconds:frameCount/fps,width,height,fps,codec:'H.264',frameCount,bytes:fs.statSync(final).size,audio:false,
      posterFrames:8,firstNormalFrame:8,posterDurationSeconds:8/fps,capture:info,scenes,productionFilesChanged:false};
    fs.writeFileSync(path.join(output,'video-info.json'),JSON.stringify(metadata,null,2));
    const visualEvents=clips.flatMap((file,index)=>(clipEvents.get(file)||[]).map(event=>({...event,
      scene:path.basename(file,'.mp4'),time:scenes[index].start+event.time})));
    fs.writeFileSync(path.join(output,'visual-events.json'),JSON.stringify({fps,durationSeconds:frameCount/fps,events:visualEvents},null,2));
    fs.writeFileSync(path.join(output,'validation.txt'),validation);
    console.log('COMPLETE',JSON.stringify(metadata));
  } finally {if(browser)await browser.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
