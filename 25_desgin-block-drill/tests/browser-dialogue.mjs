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
  socket.onmessage = ({ data }) => { const msg = JSON.parse(data); if (msg.id) { const p = pending.get(msg.id); pending.delete(msg.id); msg.error ? p.reject(new Error(JSON.stringify(msg.error))) : p.resolve(msg.result); } else if (msg.method === 'Runtime.exceptionThrown') errors.push(msg.params.exceptionDetails.exception?.description || msg.params.exceptionDetails.text); };
  const call = (method, params = {}) => new Promise((resolve, reject) => { const seq = ++id; pending.set(seq, { resolve, reject }); socket.send(JSON.stringify({ id: seq, method, params })); });
  const evaluate = async expression => { const result = await call('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }); if (result.exceptionDetails) throw new Error(JSON.stringify(result.exceptionDetails)); return result.result.value; };
  await call('Runtime.enable');await call('Page.enable');
  await call('Emulation.setDeviceMetricsOverride', { width: 1500, height: 1000, deviceScaleFactor: 1, mobile: false });
  const url = `http://127.0.0.1:${server.address().port}/`;
  const waitFor = async expression => { for(let i=0;i<100;i++){ if(await evaluate(expression)) return; await delay(100); } throw new Error(`Timeout: ${expression}`); };
  await call('Page.addScriptToEvaluateOnNewDocument',{source:"window.portraitAnimations=[];const originalAnimate=Element.prototype.animate;Element.prototype.animate=function(frames,options){if(this.classList.contains('story-portrait'))portraitAnimations.push(frames);return originalAnimate.call(this,frames,options);}"});
  await call('Page.navigate',{url});
  await waitFor('Boolean(document.querySelector("#newStory"))&&!document.documentElement.classList.contains("booting")');
  await evaluate('document.querySelector("#newStory").click()');
  await waitFor('document.querySelector("#storyDialog")?.open');
  assert.ok(await evaluate('portraitAnimations.length>0&&portraitAnimations.every(frames=>frames[0].opacity===0&&frames.at(-1).opacity===1&&frames.every(frame=>frame.transform===undefined))'),'first conversation portraits fade in without scaling or movement');
  assert.deepEqual(await evaluate('[...document.querySelectorAll("#storyCast img")].map(p=>p.dataset.speaker)'),['player','lead','sales','client'],'participants take their fixed seats before speaking');
  assert.equal(await evaluate('document.querySelector("#storyCast").dataset.cameraSide'),'supplier');
  assert.deepEqual(await evaluate('[...document.querySelectorAll("#storyCast img")].filter(p=>p.getBoundingClientRect().width>0).map(p=>p.dataset.speaker)'),['player','lead','sales'],'the camera sees only the speaker side');
  assert.equal(await evaluate('getComputedStyle(document.querySelector("#storyCast"),"::after").content'),'none','no table illustration');
  assert.ok(await evaluate('Boolean(document.querySelector("#storyAdvance svg path"))'));
  assert.equal(await evaluate('document.querySelector("#storyAdvance").textContent.trim()'),'');
  assert.equal(await evaluate('document.querySelector("#storyAdvance").hidden'),true,'caret waits for typing to finish');
  await evaluate('document.querySelector(".story-window").click()');
  assert.equal(await evaluate('document.querySelector("#storyText").classList.contains("is-typing")'),false,'window tap completes typing');
  assert.ok(await evaluate('(()=>{const button=document.querySelector("#storyAdvance"),css=getComputedStyle(button);return !button.hidden&&css.backgroundColor==="rgba(0, 0, 0, 0)"&&css.borderTopWidth==="0px"&&getComputedStyle(document.querySelector("#storyText")).paddingRight==="0px";})()'),'plain caret appears over the text without reserving a right column');
  assert.equal(await evaluate('document.querySelector("#storyPage").textContent'),'1 / 5');
  await evaluate('document.querySelector(".story-message").click()');
  assert.equal(await evaluate('document.querySelector("#storyPage").textContent'),'2 / 5','window tap advances the conversation');
  assert.ok(await evaluate('document.querySelector("#storyPortrait").getAnimations().some(a=>a.effect.getKeyframes().some(frame=>frame.transform))'),'the camera moves between fixed seats');
  await evaluate('document.querySelector("#storyAdvance").click()');
  await call('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
  await evaluate('document.querySelector("#storyAdvance").click()');
  assert.ok(await evaluate('document.querySelector("#storyPortrait").getAnimations().some(a=>a.effect.getKeyframes().some(frame=>frame.transform&&frame.filter?.includes("blur(22px)")))'),'turning to the opposite side slides and blurs the new view');
  assert.ok(await evaluate('document.querySelector(".story-camera-trail")?.getAnimations().some(a=>a.effect.getKeyframes().some(frame=>frame.transform&&frame.filter?.includes("blur(22px)")))'),'the outgoing view sweeps away with motion blur');
  assert.equal(await evaluate('document.querySelector("#storyCast").dataset.cameraSide'),'client','camera turns to the other side of the table');
  assert.deepEqual(await evaluate('[...document.querySelectorAll("#storyCast img")].filter(p=>p.getBoundingClientRect().width>0).map(p=>p.dataset.speaker)'),['client'],'people behind the camera are hidden');
  assert.ok(await evaluate('[...document.querySelectorAll("#storyCast img:not(.speaking)")].every(p=>getComputedStyle(p).filter.includes("brightness(0."))'),'listeners remain dark');
  await evaluate('Promise.all([...document.querySelectorAll("#storyCast img")].flatMap(p=>p.getAnimations()).map(a=>a.finished.catch(()=>{})))');
  await evaluate('if(document.querySelector("#storyText").classList.contains("is-typing"))document.querySelector("#storyAdvance").click()');
  for(const [width,height] of [[320,568],[375,667],[390,844],[667,375]]){
    await call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:true});
    assert.equal(await evaluate('getComputedStyle(document.querySelector("#storyText")).fontSize'),'18px');
    assert.equal(await evaluate('getComputedStyle(document.querySelector("#storyAdvance svg")).animationName'),'story-next-caret');
    assert.equal(await evaluate('getComputedStyle(document.querySelector("#storyAdvance")).borderRadius'),'0px','next arrow has no surrounding circle');
    let lastHeight=0,castTop;
    for(const lines of [1,2,3]){
      const layout=await evaluate(`(()=>{const text=document.querySelector('#storyText');text.textContent=Array(${lines}).fill('位置確認').join('\\n');text.style.height='auto';const r=document.querySelector('.story-window').getBoundingClientRect(),image=document.querySelector('#storyPortrait').getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,height:r.height,castTop:image.top,baseline:document.querySelector('#storyCast').getBoundingClientRect().bottom};})()`);
      assert.equal(layout.left,0);assert.equal(layout.right,width);assert.equal(layout.bottom,height);
      assert.ok(layout.height>lastHeight,'window grows upward with the line count');
      if(lines===1){castTop=layout.castTop;assert.ok(Math.abs(layout.top-layout.baseline)<3,'cast rests above a one-line message');}
      assert.ok(Math.abs(castTop-layout.castTop)<1,'cast remains at the same height');lastHeight=layout.height;
    }
    await evaluate('(()=>{const cast=document.querySelector("#storyCast");while(cast.children.length<5){const clone=cast.firstElementChild.cloneNode(true);clone.removeAttribute("id");clone.classList.remove("speaking");clone.dataset.testClone="1";cast.append(clone);}})()');
    assert.ok(await evaluate('(()=>{const cast=document.querySelector("#storyCast"),bounds=cast.getBoundingClientRect(),speaker=cast.querySelector(".speaking").getBoundingClientRect();return getComputedStyle(cast).overflowX==="hidden"&&Math.abs(speaker.left+speaker.width/2-bounds.left-bounds.width/2)<1&&speaker.left>=0&&speaker.right<=innerWidth&&[...cast.querySelectorAll(":not(.speaking)")].every(img=>img.getBoundingClientRect().width<speaker.width);})()'),'speaker is large and centered, with supporting portraits clipped to the stage');
    assert.ok(await evaluate('document.querySelector("#storyDialog").scrollWidth<=document.querySelector("#storyDialog").clientWidth'));
    await evaluate('document.querySelectorAll("[data-test-clone]").forEach(el=>el.remove())');
  }
  await evaluate('document.querySelector("#storyAdvance").click()');
  assert.equal(await evaluate('document.querySelector("#storyCast").dataset.cameraSide'),'supplier');
  assert.ok(await evaluate('document.querySelector("#storyPortrait").getAnimations().some(a=>a.effect.getKeyframes().some(frame=>/-\\s*[\\d.]+px/.test(frame.transform||"")&&frame.filter?.includes("blur(22px)")))'),'the return turn slides in the reverse direction');
  await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
  assert.equal(await evaluate('getComputedStyle(document.querySelector("#storyAdvance")).animationName'),'none');
  await evaluate('document.querySelector("#storySkip").click()');
  assert.equal(await evaluate('document.querySelector("#storyDialog").open'),false,'skip closes the conversation');
  assert.equal(await evaluate('document.querySelector(".story-camera-trail")'),null,'skip removes the outgoing view even during a turn');
  await call('Emulation.setDeviceMetricsOverride',{width:1500,height:1000,deviceScaleFactor:1,mobile:false});
  await evaluate('document.querySelector("#readStory").click()');
  await waitFor('document.querySelector("#storyDialog")?.open');
  assert.equal(await evaluate('getComputedStyle(document.querySelector("#storyText")).fontSize'),'24px');
  for(const speaker of ['sales','player']){
    if(speaker==='player')await evaluate('if(document.querySelector("#storyText").classList.contains("is-typing"))document.querySelector("#storyAdvance").click();document.querySelector("#storyAdvance").click()');
    assert.equal(await evaluate('document.querySelector("#storyPortrait").dataset.speaker'),speaker);
    for(const [width,height] of [[1920,870],[1500,1000],[980,700],[700,900],[320,568],[390,844],[667,375]]){
      await call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<700});
      assert.ok(await evaluate('(()=>{const cast=document.querySelector("#storyCast").getBoundingClientRect();return [...document.querySelectorAll("#storyCast img:not(.across-table)")].every(p=>{const r=p.getBoundingClientRect();return r.left>=cast.left+8&&r.right<=cast.right-8;});})()'),`all portraits fit with edge padding: ${speaker}, ${width}x${height}`);
    }
  }
  await call('Emulation.setDeviceMetricsOverride',{width:1500,height:1000,deviceScaleFactor:1,mobile:false});
  if(process.env.DIALOGUE_SCREENSHOT){
    const {writeFile}=await import('node:fs/promises');
    await delay(500);
    const shot=await call('Page.captureScreenshot',{format:'png'});
    await writeFile(process.env.DIALOGUE_SCREENSHOT,Buffer.from(shot.data,'base64'));
  }
  assert.equal(await evaluate('[...document.querySelectorAll(".story-portrait")].some(p=>p.getAnimations().some(a=>a.effect.getKeyframes().some(frame=>frame.opacity!==undefined)))'),false,'reduced motion skips entrance fades');
  assert.deepEqual(errors,[]);
  console.log('PASS: tap to finish/advance, plain animated caret, centered larger speaker, stage animation, variable message height, full-width mobile at four sizes, five participants, reduced motion, replay');
}finally{if(socket)socket.close();browser.kill();server.close();}
