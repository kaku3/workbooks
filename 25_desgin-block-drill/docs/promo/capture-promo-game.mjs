import {createServer} from 'node:http';
import {createReadStream} from 'node:fs';
import {mkdir,stat,writeFile} from 'node:fs/promises';
import {spawn} from 'node:child_process';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';

const promo=path.dirname(fileURLToPath(import.meta.url));
const repo=path.resolve(promo,'../../..');
const source=path.resolve(promo,'../../src');
const runtime=path.join(repo,'26_report-drill/docs/promo/promo-capture/.runtime');
const work=path.join(repo,'artifacts/design-block-promo-game');
const output=path.join(promo,'promo-game.mp4');
const ffmpeg=process.env.PROMO_FFMPEG||path.join(runtime,'edit/imageio_ffmpeg/binaries/ffmpeg-win64-v4.2.2.exe');
process.env.PLAYWRIGHT_BROWSERS_PATH||=runtime;
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE||path.join(process.env.LOCALAPPDATA,'ms-playwright-go/1.50.1/package/index.mjs')).href);
const viewport={width:1920,height:1080};
const types={'.html':'text/html','.css':'text/css','.mjs':'text/javascript','.png':'image/png','.svg':'image/svg+xml'};
const server=createServer(async(req,res)=>{
  try{
    const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
    const file=path.resolve(source,'.'+(pathname==='/'?'/index.html':pathname));
    if(!file.startsWith(source+path.sep)||!(await stat(file)).isFile())return res.writeHead(404).end();
    res.setHeader('Content-Type',types[path.extname(file)]||'application/octet-stream');
    createReadStream(file).on('error',()=>res.destroy()).pipe(res);
  }catch{res.writeHead(404).end();}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
let browser,context;
try{
  await mkdir(work,{recursive:true});
  browser=await chromium.launch({executablePath:path.join(runtime,'chromium_headless_shell-1155/chrome-win/headless_shell.exe')});
  context=await browser.newContext({viewport,locale:'ja-JP',reducedMotion:'no-preference',recordVideo:{dir:work,size:viewport}});
  await context.addInitScript(()=>{
    document.addEventListener('DOMContentLoaded',()=>{
      const style=document.createElement('style');
      style.textContent='#captureCursor{position:fixed;left:0;top:0;width:24px;height:30px;pointer-events:none;z-index:2147483647;filter:drop-shadow(0 2px 2px #0008)}.capture-click{position:fixed;width:32px;height:32px;margin:-16px;border:2px solid #c5f6ff;border-radius:50%;pointer-events:none;z-index:2147483646;animation:captureClick .5s ease-out forwards}@keyframes captureClick{from{transform:scale(.3);opacity:1}to{transform:scale(1.5);opacity:0}}';
      document.head.append(style);
      const cursor=document.createElement('div');cursor.id='captureCursor';cursor.innerHTML='<svg viewBox="0 0 24 30"><path d="M3 2v22l6-6 4 9 4-2-4-9h8Z" fill="#fff" stroke="#102539" stroke-width="1.5"/></svg>';document.body.append(cursor);
    });
    window.addEventListener('pointermove',event=>{const cursor=document.querySelector('#captureCursor');if(cursor)cursor.style.transform=`translate(${event.clientX}px,${event.clientY}px)`;},true);
    window.addEventListener('pointerdown',event=>{const ring=document.createElement('div');ring.className='capture-click';ring.style.left=event.clientX+'px';ring.style.top=event.clientY+'px';document.body.append(ring);setTimeout(()=>ring.remove(),550);},true);
  });
  const origin=performance.now(),page=await context.newPage(),errors=[],timeline=[];
  page.on('pageerror',error=>errors.push(error.message));
  const pause=ms=>page.waitForTimeout(ms);
  const mark=label=>{timeline.push({seconds:Number(((performance.now()-origin)/1000).toFixed(2)),label});console.log(label);};
  const click=async selector=>{
    const target=page.locator(selector);await target.scrollIntoViewIfNeeded();
    const r=await target.boundingBox();if(!r)throw new Error('Not visible: '+selector);
    await page.mouse.move(r.x+r.width/2,r.y+r.height/2,{steps:18});await pause(250);
    await page.mouse.click(r.x+r.width/2,r.y+r.height/2);await pause(650);
  };
  const route=async(block,target)=>{
    await click(`[data-node="${block}"] .node-action`);await pause(800);
    await click('#editor [data-route="failure"] .route-current button');await pause(600);
    await click(`#editor [data-route="failure"] [data-target="${target}"]`);await pause(700);
    await click('#closeBlockDrawer');
  };
  const batch=async(expected,label)=>{
    mark(label);await click('#batch');
    await page.locator('#batchResult[open]').waitFor({timeout:90000});
    const result=await page.locator('#batchResult').getAttribute('data-result');
    if(result!==expected)throw new Error(`Expected ${expected}, got ${result}`);
    await pause(1700);
    if(await page.locator('#batchResult').evaluate(d=>d.open))await click('#batchResult');
    if(await page.locator('#batchResult').evaluate(d=>d.open))await page.locator('#batchResult').evaluate(d=>d.close());
  };
  await page.goto(`http://127.0.0.1:${server.address().port}/index.html?drill=approval-return&fresh=1`,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>!document.documentElement.classList.contains('booting'));
  await page.evaluate(()=>document.fonts.ready);
  if(await page.locator('#assignmentDialog').evaluate(d=>d.open)){
    await page.locator('#assignmentDialog .assignment').click();await page.locator('#closeAssignment').click();
  }
  await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));await pause(1500);
  await page.mouse.move(1050,165,{steps:12});
  const start=(performance.now()-origin)/1000;
  mark('第2章・初期設計');await pause(2200);
  await click('#speed [data-speed="325"]');
  await batch('review','初期設計を全ケース検証');
  await click('#closeTestDrawer');
  mark('ブロック設定：未承認の終了経路を修正');
  await route('approved','END');
  mark('差戻しブロックを追加');
  await click('.palette-block[data-block="returned"]');await pause(1000);
  await click('#closeBlockDrawer');
  const from=await page.locator('#nodes [data-node="returned"]').boundingBox();
  const to=await page.locator('#canvas').evaluate(canvas=>{const r=canvas.getBoundingClientRect(),scale=r.width/canvas.offsetWidth;return{x:r.left+720*scale,y:r.top+420*scale};});
  await page.mouse.move(from.x+from.width/2,from.y+from.height/2,{steps:18});await page.mouse.down();
  await page.mouse.move(to.x,to.y,{steps:45});await page.mouse.up();await pause(1000);
  mark('ブロック設定：経理確認の失敗時を差戻しへ接続');
  await route('receipt','returned');
  await page.screenshot({path:path.join(work,'repaired.png')});
  await batch('pass','修正後の全ケース自動検証');
  await pause(2500);
  if(errors.length)throw new Error(errors.join('\n'));
  const end=(performance.now()-origin)/1000,video=page.video();
  await context.close();context=null;
  const raw=path.join(work,'promo-game.webm');await video.saveAs(raw);
  const meta={viewport,source:'25_desgin-block-drill/src',drill:'approval-return',start_seconds:start,duration_seconds:end-start,audio:false,timeline};
  await writeFile(path.join(work,'capture.json'),JSON.stringify(meta,null,2)+'\n');
  await new Promise((resolve,reject)=>{
    const process=spawn(ffmpeg,['-hide_banner','-loglevel','error','-y','-ss',String(start),'-i',raw,'-t',String(end-start),'-an','-c:v','libx264','-preset','fast','-crf','18','-pix_fmt','yuv420p','-r','25','-threads','4','-movflags','+faststart',output],{windowsHide:true,stdio:['ignore','ignore','pipe']});
    let error='';process.stderr.on('data',chunk=>{error+=chunk;});process.on('error',reject);process.on('exit',code=>code===0?resolve():reject(new Error(error)));
  });
  console.log(`Saved ${output} (${meta.duration_seconds.toFixed(1)} seconds, 1920x1080)`);
}finally{await context?.close();await browser?.close();server.close();}
