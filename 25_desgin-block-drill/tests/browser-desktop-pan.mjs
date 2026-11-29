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
  await call('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
  const touch=(type,points)=>call('Input.dispatchTouchEvent',{type,touchPoints:points});
  const visit=async drill=>{
    await call('Page.navigate',{url:url+'?drill='+drill});
    await waitFor('!document.documentElement.classList.contains("booting")&&Boolean(document.querySelector(".node"))');
    assert.ok(await evaluate('(()=>{const d=document.querySelector("#assignmentDialog");if(!d.open)return true;const r=d.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight&&d.scrollWidth<=d.clientWidth+1;})()'),'assignment overview fits the phone viewport');
    await evaluate('if(document.querySelector("#assignmentDialog").open){document.querySelector(".assignment").click();document.querySelector("#closeAssignment").click();}document.querySelector(".canvas-viewport").scrollIntoView({block:"center"})');
    await evaluate('document.querySelector("#closeTestDrawer").click();document.querySelector(".canvas-viewport").scrollIntoView({block:"center"})');
    await delay(300);
    assert.ok(await evaluate('document.documentElement.scrollWidth<=document.documentElement.clientWidth+1'),'game page stays within the phone width');
  };
  const positions=()=>evaluate('[...document.querySelectorAll("#nodes .node")].map(n=>({id:n.dataset.node,x:n.style.left,y:n.style.top}))');
  for(const width of [1024,1440]){
    await call('Emulation.setDeviceMetricsOverride',{width,height:900,deviceScaleFactor:1,mobile:false});
    await visit('order-system');
    await evaluate('document.querySelector(".node-action").click();document.querySelector("#cases>.case").click();document.querySelector("#drawerSizes [data-size=fit]").click();const canvas=document.querySelector("#canvas"),node=document.querySelector("#nodes").lastElementChild;node.style.left=`${canvas.offsetWidth-210}px`');
    const desktopNodes=await positions();
    assert.ok(await evaluate('document.querySelector("#nodes").lastElementChild.getBoundingClientRect().right>document.querySelector("#testDrawer").getBoundingClientRect().left'),'right-side panel initially covers the rightmost block');
    const start=await evaluate('(()=>{const v=document.querySelector(".canvas-viewport").getBoundingClientRect();for(let y=Math.min(v.bottom,innerHeight)-70;y>v.top+50;y-=30)for(let x=Math.min(v.right,document.querySelector("#testDrawer").getBoundingClientRect().left)-24;x>v.left+20;x-=30){const hit=document.elementFromPoint(x,y);if(hit?.closest(".canvas-viewport")&&!hit.closest(".node,.token,button"))return {x,y};}throw new Error("No empty desktop canvas area");})()');
    for(let drag=0;drag<2;drag++){
      await call('Input.dispatchMouseEvent',{type:'mouseMoved',...start});
      await call('Input.dispatchMouseEvent',{type:'mousePressed',...start,button:'left',clickCount:1});
      for(let step=1;step<=8;step++){await call('Input.dispatchMouseEvent',{type:'mouseMoved',x:start.x-280*step/8,y:start.y,buttons:1});await delay(16);}
      await call('Input.dispatchMouseEvent',{type:'mouseReleased',x:start.x-280,y:start.y,button:'left',clickCount:1});
    }
    await delay(100);
    assert.ok(await evaluate('(()=>{const node=document.querySelector("#nodes").lastElementChild.getBoundingClientRect(),panel=document.querySelector("#testDrawer").getBoundingClientRect();return Number(document.querySelector(".canvas-viewport").dataset.canvasZoom)===1&&new DOMMatrix(getComputedStyle(document.querySelector("#canvas")).transform).e<-500&&node.right<panel.left;})()'),`mouse drag reveals the rightmost block without zooming at ${width}px`);
    assert.deepEqual(await positions(),desktopNodes,'desktop panning preserves block coordinates');
  }
  assert.deepEqual(errors,[]);
  console.log('PASS: desktop canvas pans at normal zoom to reveal blocks behind right panels without changing block coordinates');
}finally{if(socket)socket.close();browser.kill();server.close();}
