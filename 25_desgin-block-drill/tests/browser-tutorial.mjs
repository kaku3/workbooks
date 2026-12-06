// 外部パッケージ不要。Windows上のEdgeをheadlessで使用します。
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import { scenes } from '../src/story-data.mjs';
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
  const targets = await (await fetch(`http://127.0.0.1:${port}/json`, { signal: AbortSignal.timeout(15000) })).json();
  socket = new WebSocket(targets.find(t => t.type === 'page').webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { const timeout = setTimeout(() => reject(new Error('WebSocket connection timed out')), 15000); socket.onopen = () => { clearTimeout(timeout); resolve(); }; socket.onerror = reject; });
  let id = 0; const pending = new Map(), errors = [];
  socket.onmessage = ({ data }) => { const msg = JSON.parse(data); if (msg.id) { const p = pending.get(msg.id); pending.delete(msg.id); msg.error ? p.reject(new Error(JSON.stringify(msg.error))) : p.resolve(msg.result); } else if (msg.method === 'Runtime.exceptionThrown') errors.push(msg.params.exceptionDetails.text); };
  const call = (method, params = {}) => new Promise((resolve, reject) => { const seq = ++id; const timeout = setTimeout(() => { pending.delete(seq); reject(new Error(`CDP timeout: ${method}`)); }, 15000); pending.set(seq, { resolve: value => { clearTimeout(timeout); resolve(value); }, reject: error => { clearTimeout(timeout); reject(error); } }); socket.send(JSON.stringify({ id: seq, method, params })); });
  const evaluate = async expression => { const result = await call('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }); if (result.exceptionDetails) throw new Error(JSON.stringify(result.exceptionDetails)); return result.result.value; };
  await call('Runtime.enable');
  await call('Emulation.setDeviceMetricsOverride', { width: 1500, height: 1000, deviceScaleFactor: 1, mobile: false });
  const url = `http://127.0.0.1:${server.address().port}/`;
  const waitFor = async expression => {
    for (let i = 0; i < 150; i++) { if (await evaluate(expression)) return; await delay(100); }
    const diagnostics = await evaluate('({url:location.search,cue:document.querySelector("#tutorialGuide")?.textContent,editor:document.querySelector("#editor")?.textContent,graph:localStorage.getItem("design-block-drill.v2.tutorial-transition")})');
    const shot=await call('Page.captureScreenshot',{format:'png'});
    await (await import('node:fs/promises')).writeFile(path.join(tmpdir(),'design-block-guide-failure.png'),Buffer.from(shot.data,'base64'));
    throw new Error(`Timeout: ${expression}; ${JSON.stringify(diagnostics)}`);
  };
  const visit = async query => {
    await call('Page.navigate', { url: url + query });
    await waitFor('document.querySelectorAll(".chapter-card").length === 4 && !document.documentElement.classList.contains("booting")');
  };
  const skip = async () => {
    await waitFor('document.querySelector("#storyDialog").open');
    await evaluate('document.querySelector("#storySkip").click()');
    await delay(100);
  };
  const click = async selector => {
    await waitFor(`!!document.querySelector(${JSON.stringify(selector)})`);
    await delay(250);
    await evaluate(`(()=>{const e=document.querySelector(${JSON.stringify(selector)});if(!e.closest('#editor'))e.scrollIntoView({block:'nearest'})})()`);
    await delay(100);
    await waitFor(`(()=>{const e=document.querySelector(${JSON.stringify(selector)}),r=e.getBoundingClientRect(),hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return r.width>0&&r.height>0&&e.contains(hit)})()`);
    const point = await evaluate(`(()=>{const r=document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()`);
    await call('Input.dispatchMouseEvent', {type:'mouseMoved',...point});
    await call('Input.dispatchMouseEvent', {type:'mousePressed',...point,button:'left',clickCount:1});
    await call('Input.dispatchMouseEvent', {type:'mouseReleased',...point,button:'left',clickCount:1});
    await delay(60);
  };
  const start = async phase => {
    await click(`[data-manual-phase="${phase}"]`);
    await waitFor('!document.querySelector("#manualConfirmation").hidden');
    assert.equal(await evaluate('document.querySelector("#tutorialManual").hidden'), true);
    assert.equal(await evaluate('document.querySelector("#confirmManual").disabled'), true, 'reading never completes an operation');
  };
  const acknowledge = async () => {
    await waitFor('!document.querySelector("#confirmManual").disabled');
    assert.equal(await evaluate('document.querySelector("#manualConfirmation p").hidden'),true);
    assert.equal(await evaluate('document.querySelector("#tutorialGuide").textContent'),'操作を確認できました。');
    assert.equal(await evaluate('document.querySelector("#manualConfirmation button:first-of-type").hidden'),true);
    await click('#confirmManual');
  };
  const runBatch = async grade => {
    await evaluate('document.querySelector("#speed button:last-child").dataset.speed="60";document.querySelector("#speed button:last-child").click()');
    await click('#batch');
    await waitFor('document.querySelector("#batchResult").open');
    assert.equal(await evaluate('document.querySelector("#batchGrade").textContent'),grade);
    await evaluate('document.querySelector("#batchResult").close()');
    await delay(80);
  };
  const storage = () => evaluate('JSON.parse(localStorage.getItem("design-block-drill.story.v1"))');
  const visibleSections = () => evaluate('[...document.querySelectorAll(".tutorial-manual li")].filter(e=>!e.hidden).length');
  await visit('');
  await click('#newStory');
  await waitFor('document.querySelector("#storyDialog").open');
  const exitLine = scenes['00-01.intro'].findIndex(line => line.text.includes('{hide:sales}'));
  assert.ok(exitLine >= 0);
  for (let i = 0; i < exitLine; i++) await evaluate('document.querySelector("#storyAdvance").click();document.querySelector("#storyAdvance").click()');
  assert.equal(await evaluate('document.querySelector(".story-portrait[data-speaker=sales]").hidden'),false,'sales remains visible while the exit line is typing');
  await evaluate('document.querySelector("#storyAdvance").click()');
  assert.equal(await evaluate('document.querySelector(".story-portrait[data-speaker=sales]").hidden'),true,'hide command executes when the line finishes');
  assert.equal(await evaluate('document.querySelector("#storyText").textContent.includes("{hide:")'),false);
  assert.equal(await evaluate('document.querySelector("#storyText").getAttribute("aria-label").includes("{hide:")'),false);
  await evaluate('document.querySelector("#storyAdvance").click()');
  assert.equal(await evaluate('document.querySelector(".story-portrait[data-speaker=sales]").hidden'),true,'the next speaker does not bring an exited portrait back');
  await skip();
  assert.equal(await visibleSections(),1,'only the first explanation is initially revealed');
  assert.equal(await evaluate('document.querySelector("#manualNext").disabled'),true,'unconfirmed next topic is locked');
  assert.equal(await evaluate('document.querySelector("#manualContents").options[1].disabled'),true,'contents cannot bypass the topic lock');
  assert.equal(await evaluate('document.querySelector("#manualContents").options[0].disabled'),false,'the current page is selectable before reading it');
  assert.match(await evaluate('document.querySelector("#manualContents").options[0].textContent'),/（未読）/);
  assert.match(await evaluate('document.querySelector("#manualContents").options[1].textContent'),/（未解放）/);
  assert.equal(await evaluate('document.querySelector(".manual-status")'),null,'the redundant step annotation is removed');
  await start(0);
  assert.equal(await evaluate('getComputedStyle(document.querySelector("#tutorialGuide")).visibility'),'hidden','the frame appears before the speech bubble');
  assert.match(await evaluate('getComputedStyle(document.querySelector("#tutorialGuideFrame")).animationName'),/tutorial-guide-pulse/);
  assert.equal(await evaluate('document.querySelectorAll("#logs .processing-card").length'),0,'confirming the text does not execute Step');
  await click('#step');
  assert.equal(await evaluate('document.querySelectorAll("#logs .processing-card").length'),1);
  await acknowledge();
  assert.equal(await visibleSections(),2,'acknowledgement appends the next explanation');
  assert.equal(await evaluate('document.querySelector(".tutorial-manual li button").textContent'),'確認する');
  assert.equal(await evaluate('getComputedStyle(document.querySelector(".tutorial-manual li .manual-check")).visibility'),'visible');
  assert.equal(await evaluate('document.querySelector("#manualNext").disabled'),true,'partial confirmation does not unlock the next topic');
  await start(1);
  assert.equal(await evaluate('document.querySelector("#blockDrawer").inert'),true,'the learner opens the block');
  await click('[data-node=stock] .node-action');
  await acknowledge();
  assert.equal(await visibleSections(),3);
  await start(2);
  await runBatch('Excellent');
  assert.equal((await storage()).completedStages.includes('00-01'),false,'successful tests wait for the learner acknowledgement');
  await acknowledge();
  assert.equal(await evaluate('document.querySelector("#manualNext").disabled'),false,'all confirmations unlock the next topic');
  assert.match(await evaluate('document.querySelector("#manualContents").options[0].textContent'),/（既読）/);
  await click('#manualNext');
  await waitFor('location.search.includes("tutorial-transition") && document.querySelector("#storyDialog")?.open');
  await skip();
  assert.equal(await evaluate('document.querySelector("#manualContents").value'),'1');
  assert.match(await evaluate('document.querySelector("#manualHeading").textContent'),/遷移/,'story, exercise URL and manual must advance together');
  assert.equal(await visibleSections(),1);
  await start(0);
  await runBatch('Try Again');
  await acknowledge();
  await start(1);
  await click('[data-node=stock] .node-action');
  await click('[data-route=success] .route-current button');
  await waitFor('document.querySelector("[data-route=success] [data-target=payment]").classList.contains("tutorial-guide-target")');
  assert.ok(await evaluate('(()=>{const f=document.querySelector("#tutorialGuideFrame"),r=f.getBoundingClientRect(),t=document.querySelector("[data-route=success] [data-target=payment]").getBoundingClientRect();return !f.hidden&&f.parentElement.classList.contains("game-overlays")&&r.left<t.left&&r.right>t.right&&Number(getComputedStyle(f).zIndex)>Number(getComputedStyle(document.querySelector("#blockDrawer")).zIndex)})()'),'the selection frame is outside the clipped editor and above the drawer');
  await click('[data-route=success] [data-target=payment]');
  await acknowledge();
  await start(2);
  await runBatch('Excellent');
  await acknowledge();
  await click('#manualProceed');
  await waitFor('location.search.includes("tutorial-processing") && document.querySelector("#storyDialog")?.open');
  await skip();
  await start(0);
  await runBatch('Try Again');
  await acknowledge();
  // A reload resumes the revealed manual sections without reviving a stale guide.
  await visit('?mode=story&drill=tutorial-processing');
  await skip();
  assert.equal(await visibleSections(),2);
  assert.equal(await evaluate('document.querySelector("#manualConfirmation").hidden'),true);
  await start(1);
  await click('[data-node=practice] .node-action');
  await waitFor('getComputedStyle(document.querySelector("#tutorialGuide")).visibility === "visible"');
  assert.ok(await evaluate('(()=>{const c=document.querySelector("#tutorialGuide").getBoundingClientRect();return [...document.querySelectorAll("#editor .op-row")].every(row=>{const r=row.getBoundingClientRect();return c.right<=r.left||c.left>=r.right||c.bottom<=r.top||c.top>=r.bottom})})()'),'the bubble does not hide the operation order or reorder controls');
  await click('#editor button[aria-label="在庫引当 上へ"]');
  await acknowledge();
  await start(2);
  await runBatch('Excellent');
  await acknowledge();
  await click('#manualProceed');
  await waitFor('document.querySelector("#storyDialog").open');
  assert.equal((await storage()).pendingClear,'00-03');
  await visit('?mode=story');
  assert.equal(await evaluate('document.querySelector("#tutorialManual").hidden'),true);
  await skip();
  await waitFor('location.search.includes("order-basics") && document.querySelector("#storyDialog")?.open');
  await skip();
  assert.equal((await storage()).currentStage,'01-01');
  const progress = await storage();
  await evaluate('if(document.querySelector("#assignmentDialog").open){document.querySelector(".assignment").click();document.querySelector("#closeAssignment").click()}document.querySelector("#openManual").click()');
  assert.equal(await evaluate('document.querySelectorAll(".tutorial-manual li button:disabled").length'),3,'main chapters can read the manual without changing exercises');
  assert.equal(await evaluate('[...document.querySelector("#manualContents").options].every(option=>!option.disabled)'),true,'opening the manual from the main story never locks every page');
  await evaluate('document.querySelector("#manualContents").value="1";document.querySelector("#manualContents").dispatchEvent(new Event("change"))');
  assert.match(await evaluate('document.querySelector("#manualHeading").textContent'),/遷移/,'the main story supports selecting a manual page');
  for (const [width,height] of [[320,568],[390,844],[800,375],[1500,844]]) {
    await call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<=800});
    await visit('?drill=tutorial-transition&fresh=1');
    await evaluate('document.querySelector("#manualNext").click()');
    assert.equal(await visibleSections(),3,'other topics can be read in full');
    await evaluate('document.querySelector("#manualCurrentPage").click()');
    await start(0);
    assert.ok(await evaluate('(()=>{const r=document.querySelector("#manualConfirmation").getBoundingClientRect();return r.left>=0&&r.top>=0&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1})()'),`${width}px: confirmation dock stays visible`);
    assert.ok(await evaluate('document.documentElement.scrollWidth<=innerWidth+1'));
    const shot=await call('Page.captureScreenshot',{format:'png'});
    await (await import('node:fs/promises')).writeFile(path.join(tmpdir(),`design-block-guide-${width}.png`),Buffer.from(shot.data,'base64'));
    await click('#manualConfirmation button:first-of-type');
    assert.equal(await evaluate('document.querySelector("#manualConfirmation").hidden'),true,'return cancels the guide without confirming it');
    if(width<=800){
      await start(1);
      await click('[data-node=stock] .node-action');
      await click('[data-route=success] .route-current button');
      await click('[data-route=success] [data-target=payment]');
      await waitFor('!document.querySelector("#confirmManual").disabled');
      assert.ok(await evaluate('document.querySelector("#blockDrawer").getBoundingClientRect().bottom <= document.querySelector("#manualConfirmation").getBoundingClientRect().top'),'mobile editor stays above the acknowledgement dock');
      await acknowledge();
    }
    assert.deepEqual(await storage(),progress,'free practice and reading preserve story progress');
  }
  // Replaying with saved confirmations still waits for an explicit progression action.
  await visit('');
  await click('#newStory');
  await waitFor('document.querySelector("#storyDialog").open');
  assert.equal(await evaluate('document.querySelector(".story-portrait[data-speaker=sales]").hidden'),false,'replaying the scene resets portrait visibility');
  await skip();
  assert.equal(await visibleSections(),3,'confirmed sections remain available on replay');
  assert.equal(await evaluate('document.querySelector("#manualNext").disabled'),true,'saved reading progress alone never advances the exercise');
  await click('#closeManual');
  await runBatch('Excellent');
  assert.ok(await evaluate('location.search.includes("tutorial-system")'),'successful replay remains on the current exercise until continuing');
  await click('#openManual');
  await click('#manualNext');
  await waitFor('location.search.includes("tutorial-transition") && document.querySelector("#storyDialog")?.open');
  await skip();
  assert.equal(await evaluate('document.querySelector("#manualContents").value'),'1');
  assert.match(await evaluate('document.querySelector("#manualHeading").textContent'),/遷移/);
  assert.deepEqual(errors,[]);
  console.log('PASS: real Step/block/route/reorder/batch clicks, progressive manual, explicit acknowledgement, deferred story clears, resume and 320/390/800/1500px guides');
} finally {
  socket?.close(); browser.kill(); server.closeAllConnections(); server.close();
}
