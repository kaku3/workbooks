const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const puppeteer=require('puppeteer');
const root=path.resolve(__dirname,'../30_src'),artifacts=path.resolve(__dirname,'../../artifacts');
const baseline=process.argv.includes('--baseline');
if(baseline&&!['game.js','ruby.js','game-keyboard.js'].every(name=>fs.existsSync(path.join(artifacts,'mail-perf-before/scripts',name))))throw new Error('Save pre-change scripts in artifacts/mail-perf-before/scripts before running --baseline.');
const mime={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.png':'image/png','.jpg':'image/jpeg','.mp3':'audio/mpeg'};
const server=http.createServer((req,res)=>{
 const name=decodeURIComponent(new URL(req.url,'http://localhost').pathname).replace(/^\//,'')||'index.html';
 let file=path.resolve(root,name);
 if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return;}
 const old=path.resolve(artifacts,'mail-perf-before',name);
 if(baseline&&old.startsWith(artifacts+path.sep)&&fs.existsSync(old))file=old;
 if(!fs.existsSync(file)){res.writeHead(404).end();return;}
 res.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');fs.createReadStream(file).pipe(res);
});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
 try{
  browser=await puppeteer.launch({executablePath:process.env.TOWN_BROWSER||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,pipe:true});
  const page=await browser.newPage();await page.setViewport({width:1440,height:900});
  await page.evaluateOnNewDocument(()=>{
   localStorage.setItem('guide_shown','1');localStorage.setItem('typingGameVolumeSettings',JSON.stringify({bgm:0,se:0}));
  });
  await page.goto(`http://127.0.0.1:${server.address().port}/`,{waitUntil:'domcontentloaded'});
  await page.waitForSelector('.timecard-close',{visible:true});await page.click('.timecard-close');await page.click('#reply-btn');
  await page.waitForFunction(()=>document.activeElement.id==='input-area'&&!!window.gameKeyboard);
  await page._client.send('Emulation.setCPUThrottlingRate',{rate:4});
  await page.evaluate(()=>{
   const m=window.typingMetrics={handleMs:[],frames:[],rubyBuilds:0,previewAdds:0,keyboardAdds:0,maxKeyboardNodes:0,ripples:0,keyPresses:0};
   const handle=window.handleTyping;window.handleTyping=function(...args){const start=performance.now();const result=handle.apply(this,args);m.handleMs.push(performance.now()-start);return result;};
   const generate=window.generateGameLineWithRuby;window.generateGameLineWithRuby=function(...args){m.rubyBuilds++;return generate.apply(this,args);};
   for(const [name,count] of [['showKeyPress','keyPresses'],['createRippleEffect','ripples']]){
    const fn=window.gameKeyboard[name];window.gameKeyboard[name]=function(...args){m[count]++;return fn.apply(this,args);};
   }
   m.observers=[];
   for(const [id,key] of [['game-reply-body','previewAdds'],['game-keyboard-container','keyboardAdds']]){
    const observer=new MutationObserver(records=>{for(const r of records)m[key]+=r.addedNodes.length;});
    observer.observe(document.getElementById(id),{childList:true,subtree:true});m.observers.push(observer);
   }
   let last=performance.now();m.running=true;
   function frame(now){if(!m.running)return;m.frames.push(now-last);last=now;m.maxKeyboardNodes=Math.max(m.maxKeyboardNodes,document.querySelectorAll('#game-keyboard-container *').length);requestAnimationFrame(frame);}
   requestAnimationFrame(frame);
  });
  const before=(await page._client.send('Performance.getMetrics')).metrics;
  await page.keyboard.type('asdfghjkl'.repeat(8),{delay:65});
  const after=(await page._client.send('Performance.getMetrics')).metrics;
  const result=await page.evaluate(()=>{
   const m=window.typingMetrics;m.running=false;m.observers.forEach(o=>o.disconnect());
   const stats=values=>{const sorted=values.slice().sort((a,b)=>a-b);return{count:values.length,mean:values.reduce((s,v)=>s+v,0)/values.length,p95:sorted[Math.floor(sorted.length*.95)]||0,max:sorted.at(-1)||0};};
   return{handle:stats(m.handleMs),frames:stats(m.frames),rubyBuilds:m.rubyBuilds,previewAdds:m.previewAdds,keyboardAdds:m.keyboardAdds,maxKeyboardNodes:m.maxKeyboardNodes,ripples:m.ripples,keyPresses:m.keyPresses};
  });
  for(const name of ['ScriptDuration','LayoutDuration','RecalcStyleDuration','TaskDuration'])result[name]=(after.find(m=>m.name===name)?.value||0)-(before.find(m=>m.name===name)?.value||0);
  result.environment='Headless Edge; 1440x900; 4x CPU throttling; 72 physical key/input pairs, 65ms per key';
  fs.writeFileSync(path.join(artifacts,baseline?'mail-perf-before.json':'mail-perf-after.json'),JSON.stringify(result,null,2));
  console.log(JSON.stringify(result,null,2));
  if(!baseline){
   assert.equal(result.rubyBuilds,0,'Do not rebuild ruby markup on input');assert.equal(result.previewAdds,0,'Keep preview nodes stable');assert(result.maxKeyboardNodes<600,'Bound keyboard animation nodes');
   const state=await page.evaluate(()=>{
    const originalRuby=document.querySelector('#game-reply-body ruby');
    const originalSpans=Array.from(document.querySelector('.game-line.current').children);
    const startIndex=currentLineIndex;
    const set=value=>{inputArea.value=value;inputArea.dispatchEvent(new InputEvent('input',{bubbles:true,data:value}));};
    set(lines[startIndex].slice(0,5));const correct=accuracyEl.textContent;
    set('x'+lines[startIndex].slice(1,5));const wrong=accuracyEl.textContent;
    set(lines[startIndex].slice(0,2));const deleted=accuracyEl.textContent;
    inputArea.dispatchEvent(new CompositionEvent('compositionstart',{bubbles:true}));
    set(lines[startIndex]);
    inputArea.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',code:'Enter',isComposing:true,bubbles:true,cancelable:true}));
    const duringComposition=currentLineIndex;
    inputArea.dispatchEvent(new CompositionEvent('compositionend',{bubbles:true,data:inputArea.value}));
    const stableRuby=originalRuby===document.querySelector('#game-reply-body ruby');
    const stableSpans=originalSpans.every((node,index)=>document.querySelector('.game-line.current').children[index]===node);
    inputArea.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',code:'Enter',bubbles:true,cancelable:true}));
    return{correct,wrong,deleted,duringComposition,afterCommit:currentLineIndex,startIndex,stableRuby,stableSpans,currentCount:document.querySelectorAll('.game-line.current').length};
   });
   assert.equal(state.correct,'100');assert.equal(state.wrong,'80');assert.equal(state.deleted,'100');
   assert.equal(state.duringComposition,state.startIndex);assert.equal(state.afterCommit,state.startIndex+1);
   assert(state.stableRuby&&state.stableSpans);assert.equal(state.currentCount,1);
   console.log('PASS: correct/error/delete states, stable ruby nodes, IME Enter commits without advancing, subsequent Enter advances.');
  }
 }finally{if(browser)await browser.close();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
