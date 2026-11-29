// 外部パッケージ不要。Windows上のEdgeをheadlessで使用します。
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
const root = path.resolve(process.env.DRILL_ROOT || fileURLToPath(new URL('../src/', import.meta.url))) + path.sep;
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
const server = createServer(async (req, res) => {
  try {
    const requested = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    const file = path.resolve(root, `.${requested === '/' ? '/index.html' : requested}`);
    if (!file.startsWith(root)) { res.writeHead(403).end(); return; }
    const data = await readFile(file);
    res.setHeader('Content-Type', { '.html': 'text/html', '.css': 'text/css', '.mjs': 'application/javascript' }[path.extname(file)] || 'application/octet-stream'); res.end(data);
  } catch { res.writeHead(404).end(); }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const profile = await mkdtemp(path.join(tmpdir(), 'design-block-browser-'));
const edge = process.env.EDGE_PATH || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const browser = spawn(edge, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank'], { windowsHide: true, stdio: 'ignore' });
let socket;
try {
  let port;
  for (let i = 0; i < 100; i++) {
    try { port = (await readFile(path.join(profile, 'DevToolsActivePort'), 'utf8')).split('\n')[0]; break; } catch { await delay(100); }
  }
  assert.ok(port, 'Edge remote debugging starts');
  const targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
  socket = new WebSocket(targets.find(t => t.type === 'page').webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
  let id = 0; const pending = new Map(), errors = [];
  socket.onmessage = ({ data }) => { const msg = JSON.parse(data); if (msg.id) { const p = pending.get(msg.id); pending.delete(msg.id); msg.error ? p.reject(new Error(JSON.stringify(msg.error))) : p.resolve(msg.result); } else if (msg.method === 'Runtime.exceptionThrown') errors.push(msg.params.exceptionDetails.text); };
  const call = (method, params = {}) => new Promise((resolve, reject) => { const seq = ++id; pending.set(seq, { resolve, reject }); socket.send(JSON.stringify({ id: seq, method, params })); });
  const evaluate = async expression => { const result = await call('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }); if (result.exceptionDetails) throw new Error(JSON.stringify(result.exceptionDetails)); return result.result.value; };
  await call('Runtime.enable');
  await call('Emulation.setDeviceMetricsOverride', { width: 1500, height: 1000, deviceScaleFactor: 1, mobile: false });
  const url = `http://127.0.0.1:${server.address().port}/`;
  const waitFor = async expression => { for(let i=0;i<100;i++){ if(await evaluate(expression)) return; await delay(100); } throw new Error(`Timeout: ${expression}`); };
  const visit=async()=>{
    await call('Page.navigate',{url:url+'?drill=order-system'});
    await waitFor('!document.documentElement.classList.contains("booting")&&Boolean(document.querySelector(".node"))');
    await evaluate('if(document.querySelector("#assignmentDialog").open){document.querySelector(".assignment").click();document.querySelector("#closeAssignment").click()}');
    await delay(300);
  };
  const fits=selector=>evaluate(`(()=>{const e=document.querySelector(${JSON.stringify(selector)}),r=e.getBoundingClientRect();return r.left>=0&&r.right<=document.documentElement.clientWidth+1&&r.top>=0&&r.bottom<=innerHeight+1;})()`);
  const screenshot=async name=>{const shot=await call('Page.captureScreenshot',{format:'png'});await (await import('node:fs/promises')).writeFile(path.join(tmpdir(),name+'.png'),Buffer.from(shot.data,'base64'));};
  for(const [width,height] of [[320,568],[390,844],[667,375],[1024,600],[1440,900]]){
    await call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<=800});await visit();
    assert.ok(await evaluate('document.querySelectorAll("#cases>.case[data-result=pending]").length>0&&document.querySelectorAll("#cases>.case[data-result=pending] .case-result").length===0'),'untested cases have no placeholder result marker');
    assert.ok(await evaluate('(()=>{const toolbar=document.querySelector(".toolbar"),hidden=toolbar.hidden;toolbar.hidden=false;const buttons=[...document.querySelectorAll(".speed-buttons button")].map(b=>b.getBoundingClientRect()),controls=document.querySelector(".controls").getBoundingClientRect(),row=getComputedStyle(document.querySelector(".controls")).flexDirection;toolbar.hidden=hidden;return buttons.every(r=>Math.abs(r.width-buttons[0].width)<1)&&row==="row"&&controls.right<=innerWidth&&getComputedStyle(document.querySelector(".test-drawer .drawer-body")).scrollbarWidth==="none";})()'),`equal speed buttons, horizontal controls, and hidden test scrollbars at ${width}px`);
    assert.deepEqual(await evaluate('["readStory","showAssignment","restore"].map(id=>document.getElementById(id).textContent)'),['導入','概要','リセット'],'PC and mobile use the same action labels');
    assert.equal(await evaluate('document.querySelector("#nextStage")'),null,'there is no next-stage button');
    if(width<=800){
      await evaluate('window.scrollTo(0,0);new Promise(resolve=>requestAnimationFrame(resolve))');
      assert.equal(await evaluate('getComputedStyle(document.querySelector("#headerMenu")).display'),'none','mobile header starts collapsed');
      assert.ok(await evaluate('document.querySelector(".canvas-heading").getBoundingClientRect().height<=44'),'mobile header stays compact');
      assert.ok(await evaluate('(()=>{const h=document.querySelector(".canvas-heading h2").getBoundingClientRect(),b=document.querySelector("#headerMenuToggle").getBoundingClientRect(),c=document.querySelector(".canvas-heading").getBoundingClientRect();return Math.abs(h.top+h.height/2-b.top-b.height/2)<1&&Math.abs(b.right-c.right)<1&&document.querySelector(".canvas-heading").contains(document.querySelector("#storyNavigation"));})()'),'canvas title and hamburger share a single row with the button at the right edge');
      assert.ok(await evaluate('document.querySelector(".menu-actions").contains(document.querySelector("#restore"))&&document.querySelector(".menu-actions").contains(document.querySelector("#showAssignment"))&&Boolean(document.querySelector("#canvasMenuDetails>p"))'),'canvas actions precede the menu instructions');
      assert.ok(await fits('#headerMenuToggle'),`hamburger fits on screen at ${width}x${height}: ${await evaluate('JSON.stringify(document.querySelector("#headerMenuToggle").getBoundingClientRect())')}`);
      await evaluate('document.querySelector("#headerMenuToggle").click()');
      assert.equal(await evaluate('document.querySelector("#headerMenuToggle").getAttribute("aria-expanded")'),'true');
      assert.ok(await evaluate('document.querySelector("#backToTitle").getBoundingClientRect().width>0'),'menu actions appear when expanded');
      assert.ok(await evaluate('document.querySelector("#restore").getBoundingClientRect().width>0&&document.querySelector("#showAssignment").getBoundingClientRect().width>0'),'canvas actions appear when expanded');
      assert.deepEqual(await evaluate('[...document.querySelector(".menu-actions").children].map(b=>b.textContent)'),['導入','概要','リセット'],'menu actions have the requested order');
      assert.ok(await evaluate('Math.abs(document.querySelector("#readStory").getBoundingClientRect().width-document.querySelector("#showAssignment").getBoundingClientRect().width)<2'),'intro and overview use matching button shapes');
      assert.ok(await evaluate('(()=>{const home=document.querySelector("#backToTitle").getBoundingClientRect(),badge=document.querySelector(".badge").getBoundingClientRect(),title=document.querySelector("#storyStageLabel").getBoundingClientRect(),actions=document.querySelector(".menu-actions").getBoundingClientRect(),details=document.querySelector("#canvasMenuDetails").getBoundingClientRect();return badge.left>=home.right&&Math.abs(badge.left-title.left)<1&&badge.bottom<=title.top&&title.bottom<=actions.top&&actions.bottom<=details.top;})()'),'home sits beside stacked badge and title, followed by actions and explanation');
      if(width===390)await screenshot('design-block-menu-mobile');
      if(width===390){
        await evaluate('document.querySelector("#readStory").click()');
        await waitFor('document.querySelector("#storyDialog")?.open');
        await evaluate('document.querySelector("#storySkip").click();document.querySelector("#headerMenuToggle").click()');
      }
      await evaluate('document.querySelector("#showAssignment").click()');
      assert.equal(await evaluate('document.querySelector("#assignmentDialog").open'),true,'question button opens the assignment from the menu');
      assert.equal(await evaluate('document.querySelector("#headerMenuToggle").getAttribute("aria-expanded")'),'false','choosing an action closes the menu');
      await evaluate('document.querySelector(".assignment").click();document.querySelector("#closeAssignment").click()');
      await waitFor('!document.querySelector("#assignmentDialog").open');
      await evaluate('window.scrollTo(0,0);document.querySelector("#headerMenuToggle").click()');
      assert.ok(await evaluate('document.querySelector(".canvas-heading").scrollWidth<=document.querySelector(".canvas-heading").clientWidth'),'expanded header does not overflow horizontally');
      await call('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
      assert.equal(await evaluate('getComputedStyle(document.querySelector("#headerMenu")).display'),'none','Escape closes the menu');
      assert.equal(await evaluate('document.activeElement.id'),'headerMenuToggle','Escape restores focus');
      await evaluate('document.querySelector("#headerMenuToggle").click();document.querySelector(".canvas-heading").dispatchEvent(new PointerEvent("pointerdown",{bubbles:true}))');
      assert.equal(await evaluate('document.querySelector("#headerMenuToggle").getAttribute("aria-expanded")'),'false','outside tap closes the menu');
    }else{
      assert.equal(await evaluate('getComputedStyle(document.querySelector("#headerMenuToggle")).display'),'none','desktop uses the full header');
      assert.equal(await evaluate('getComputedStyle(document.querySelector("#headerMenu")).display'),'contents');
      assert.ok(await evaluate('document.querySelector(".canvas-heading").contains(document.querySelector("#restore"))&&Boolean(document.querySelector(".canvas-heading>p"))'),'desktop keeps canvas instructions and actions in place');
      assert.ok(await evaluate('(()=>{const header=document.querySelector("#storyNavigation"),intro=document.querySelector("#readStory"),overview=document.querySelector("#showAssignment"),a=intro.getBoundingClientRect(),b=overview.getBoundingClientRect();return header.contains(intro)&&header.contains(overview)&&a.width>0&&b.width>0&&Math.abs(a.top-b.top)<1;})()'),'desktop intro and overview sit on the header row');
    }
    if(width<=800)assert.ok(await evaluate('document.querySelector("#testDrawer").classList.contains("minimized")'),'mobile starts with the test panel minimized');
    if(width===390)await screenshot('design-block-game-mobile');
    for(const size of ['fit','max','min']){
      await evaluate(`document.querySelector('#drawerSizes [data-size=${size}]').click()`);await delay(50);
      assert.ok(await fits('#testDrawer'),`right panel fits: ${width}x${height}, ${size}`);
      if(width<=800)assert.ok(await evaluate('Math.abs(document.querySelector("#testDrawer").getBoundingClientRect().bottom-(innerHeight-12))<1'),'mobile panels stay docked inside the bottom edge');
      if(width===390&&size==='fit')await screenshot('design-block-test-panel-mobile');
    }
    const beforeEditor=await evaluate('(()=>{const c=document.querySelector(".canvas-viewport").getBoundingClientRect(),t=document.querySelector(".toolbar").getBoundingClientRect();return {left:c.left,width:c.width,controls:t.left};})()');
    await evaluate('document.querySelector(".node-action").click()');await delay(300);
    await waitFor('(()=>{const r=document.querySelector("#blockDrawer").getBoundingClientRect();return r.left>=0&&r.right<=document.documentElement.clientWidth+1&&r.top>=0&&r.bottom<=innerHeight+1;})()');
    const afterEditor=await evaluate('(()=>{const c=document.querySelector(".canvas-viewport").getBoundingClientRect(),t=document.querySelector(".toolbar").getBoundingClientRect();return {left:c.left,width:c.width,controls:t.left};})()');
    assert.deepEqual(afterEditor,beforeEditor,'opening a panel never shifts or shrinks the canvas or left controls');
    assert.ok(await evaluate('document.querySelector("#testDrawer").parentElement.classList.contains("game-overlays")&&document.querySelector("#blockDrawer").parentElement.classList.contains("game-overlays")'),'panels use an independent overlay layer');
    if(width<=800){
      assert.ok(await fits('#blockDrawer'),'block editor fits the viewport');
      assert.equal(await evaluate('document.querySelector("#testDrawer").classList.contains("open")'),false,'mobile panels do not overlap');
      assert.ok(await evaluate('(()=>{const d=document.querySelector("#blockDrawer"),r=d.getBoundingClientRect();return Boolean(document.elementFromPoint(r.left+r.width/2,r.top+20)?.closest("#blockDrawer"));})()'),'block editor is visible rather than clipped by the canvas');
      if(width===390)await screenshot('design-block-editor-mobile');
    }
    const pageBeforeRoute=await evaluate('scrollY');
    await evaluate('const editor=document.querySelector("#editor");editor.scrollTop=editor.scrollHeight;editor.querySelector("[data-route=failure] .route-current button").click()');
    assert.ok(await evaluate('(()=>{const editor=document.querySelector("#editor").getBoundingClientRect(),option=document.querySelector("[data-route=failure] .route-options button").getBoundingClientRect();return option.top>=editor.top&&option.bottom<=editor.bottom;})()'),`opening a route editor reveals the choices at ${width}px`);
    assert.equal(await evaluate('scrollY'),pageBeforeRoute,'revealing route choices scrolls only the editor');
    await evaluate('document.querySelector("#closeBlockDrawer").click()');
    await evaluate('document.querySelector(".canvas-navigation [aria-label=キャンバスを拡大]").click()');
    assert.ok(await evaluate('Number(document.querySelector(".canvas-viewport").dataset.canvasZoom)>1'),'zoom button works');
    await evaluate('document.querySelector(".canvas-navigation [aria-label=キャンバスを全体表示]").click()');
    assert.equal(await evaluate('Number(document.querySelector(".canvas-viewport").dataset.canvasZoom)'),1);
  }
  await call('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});await visit();
  await evaluate('document.querySelector("#closeTestDrawer").click();const v=document.querySelector(".canvas-viewport");window.scrollTo(0,window.scrollY+v.getBoundingClientRect().top-180)');
  for(const [name,expected] of [['キャンバスを拡大',true],['キャンバスを全体表示',false]]){
    const button=await evaluate(`(()=>{const r=document.querySelector('.canvas-navigation [aria-label="${name}"]').getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2,id:20};})()`);
    await call('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[button]});await call('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    assert.equal(await evaluate('Number(document.querySelector(".canvas-viewport").dataset.canvasZoom)>1'),expected,'zoom buttons respond to physical taps');
  }
  const point=await evaluate('(()=>{const r=document.querySelector(".canvas-viewport").getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+280,id:11};})()');
  const beforeTouch=await evaluate('scrollY');
  await call('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});
  for(const dy of [20,40,80])await call('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{...point,y:point.y-dy}]});
  await call('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  assert.ok(await evaluate('new DOMMatrix(getComputedStyle(document.querySelector("#canvas")).transform).f')<-60,'fitted mobile canvas pans even without an open panel');
  assert.ok(Math.abs(await evaluate('scrollY')-beforeTouch)<2,'canvas consumes the swipe while panning room remains');
  await call('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});
  for(const dy of [200,400,600])await call('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{...point,y:point.y-dy}]});
  await call('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  assert.ok(await evaluate('scrollY')>beforeTouch+20,'swiping past the canvas limit scrolls the page');
  await evaluate(`window.scrollTo(0,${beforeTouch})`);
  await call('Input.dispatchMouseEvent',{type:'mouseWheel',x:point.x,y:point.y,deltaX:0,deltaY:150});await delay(100);
  assert.ok(await evaluate('scrollY')>beforeTouch+20,'ordinary mouse wheel scrolls the page');
  await evaluate(`window.scrollTo(0,${beforeTouch})`);
  await call('Input.dispatchMouseEvent',{type:'mouseWheel',x:point.x,y:point.y,deltaX:0,deltaY:-100,modifiers:2});await delay(50);
  assert.ok(await evaluate('Number(document.querySelector(".canvas-viewport").dataset.canvasZoom)>1'),'Ctrl+wheel zooms the canvas');
  const dragPoint=await evaluate('(()=>{const r=document.querySelector(".canvas-viewport").getBoundingClientRect();for(let y=r.bottom-60;y>r.top+50;y-=35)for(let x=r.left+70;x<r.right-50;x+=35){const e=document.elementFromPoint(x,y);if(e?.closest(".canvas-viewport")&&!e.closest(".node,.token,.canvas-navigation,button"))return {x,y};}throw new Error("No empty canvas point");})()');
  const beforePan=await evaluate('new DOMMatrix(getComputedStyle(document.querySelector("#canvas")).transform).e');
  await call('Input.dispatchMouseEvent',{type:'mouseMoved',...dragPoint});
  await call('Input.dispatchMouseEvent',{type:'mousePressed',...dragPoint,button:'left',clickCount:1});
  await call('Input.dispatchMouseEvent',{type:'mouseMoved',x:dragPoint.x-25,y:dragPoint.y,buttons:1});
  await call('Input.dispatchMouseEvent',{type:'mouseReleased',x:dragPoint.x-25,y:dragPoint.y,button:'left',clickCount:1});
  assert.ok(await evaluate('new DOMMatrix(getComputedStyle(document.querySelector("#canvas")).transform).e')<beforePan-10,'mouse drag pans the canvas');
  if(await evaluate('Boolean(document.querySelector("#plicyGameRoot"))')){
    await evaluate('document.querySelector("#backToTitle").click()');
    await waitFor('!document.documentElement.classList.contains("booting")&&!document.querySelector("#titleScreen").hidden');
    await evaluate('document.querySelector("#newStory").click()');
    await waitFor('document.querySelector("#storyDialog")?.open');
    assert.ok(await evaluate('document.querySelectorAll(".game-overlays").length===1&&document.querySelectorAll("#testDrawer").length===1&&document.querySelectorAll("#blockDrawer").length===1&&document.querySelector("#plicyGameRoot").contains(document.querySelector(".game-overlays"))'),'overlay panels stay scoped to the game through distribution navigation');
  }
  assert.deepEqual(errors,[]);
  console.log('PASS: panel fit at five sizes, visible mobile editor, zoom buttons, touch page scroll, wheel page scroll, Ctrl+wheel zoom, mouse pan');
}finally{if(socket)socket.close();browser.kill();server.close();}
