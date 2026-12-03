const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const puppeteer=require('puppeteer');
const root=path.resolve(__dirname,'../30_src');
const mime={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.png':'image/png','.jpg':'image/jpeg','.mp3':'audio/mpeg'};
const server=http.createServer((req,res)=>{
 const file=path.resolve(root,decodeURIComponent(new URL(req.url,'http://localhost').pathname).replace(/^\//,'')||'index.html');
 if(!file.startsWith(root+path.sep)||!fs.existsSync(file)){res.writeHead(404).end();return;}
 res.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');fs.createReadStream(file).pipe(res);
});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
 try{
  browser=await puppeteer.launch({executablePath:process.env.TOWN_BROWSER||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,pipe:true});
  const page=await browser.newPage();
  await page.evaluateOnNewDocument(()=>{localStorage.setItem('guide_shown','1');localStorage.setItem('typingGameVolumeSettings',JSON.stringify({bgm:0,se:0}));});
  for(const width of [1440,1366,1280]){
   await page.setViewport({width,height:900});await page.goto(`http://127.0.0.1:${server.address().port}/`,{waitUntil:'domcontentloaded'});
   await page.waitForSelector('.timecard-close',{visible:true});await page.click('.timecard-close');await page.click('#reply-btn');
   const results=await page.evaluate(()=>{
    const result=[];
    for(const id of [1,6,18]){
     showGameModal(window.questions.find(q=>q.id===id));
     const input=document.querySelector('#input-area'),style=getComputedStyle(input);
     const contentWidth=input.clientWidth-parseFloat(style.paddingLeft)-parseFloat(style.paddingRight);
     const mirror=document.createElement('div');
     for(const property of ['fontFamily','fontSize','fontWeight','lineHeight','letterSpacing','wordSpacing','whiteSpace','overflowWrap','wordBreak','lineBreak','fontKerning','fontVariantLigatures','tabSize'])mirror.style[property]=style[property];
     Object.assign(mirror.style,{position:'fixed',left:'-10000px',top:'0',width:contentWidth+'px',padding:'0',border:'0',boxSizing:'content-box'});document.body.append(mirror);
     function starts(nodes){
      const output=[];let previous=-Infinity,index=0;
      for(const node of nodes)for(let i=0;i<node.length;i++){
       const range=document.createRange();range.setStart(node,i);range.setEnd(node,i+1);const rect=range.getBoundingClientRect();
       if(rect.top-previous>16){output.push(index);previous=rect.top;}index++;
      }
      return output;
     }
     const candidates=Array.from(document.querySelectorAll('.game-line')).map((row,index)=>({row,index,text:lines[index]})).filter(item=>item.text.length>45).slice(0,8);
     for(const {row,index,text} of candidates){
      const nodes=Array.from(row.children,span=>span.querySelector('ruby')?.firstChild||span.firstChild).filter(node=>node?.nodeType===Node.TEXT_NODE);
      if(nodes.map(node=>node.data).join('')!==text)continue;
      input.value=text;mirror.textContent=text;
      const rowStyle=getComputedStyle(row),rowWidth=row.clientWidth-parseFloat(rowStyle.paddingLeft)-parseFloat(rowStyle.paddingRight);
      result.push({id,index,contentWidth,rowWidth,preview:starts(nodes),input:starts([mirror.firstChild])});
     }
     mirror.remove();
    }
    return result;
   });
   assert(results.length>0);
   assert(results.some(r=>r.preview.length>1),'Include a line that actually wraps');
   for(const r of results){assert(Math.abs(r.contentWidth-r.rowWidth)<1,JSON.stringify(r));assert.deepEqual(r.preview,r.input,JSON.stringify(r));}
   console.log(`PASS ${width}: matching content widths and wrap positions for ${results.length} long ruby lines`);
  }
 }finally{if(browser)await browser.close();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
