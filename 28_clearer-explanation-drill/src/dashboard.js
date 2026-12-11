'use strict';
window.DrillDashboard = (() => {
  const $ = id => document.getElementById(id);
  const storageKey = 'clearer-explanation-drill.sessions.v1';
  let initialized = false, visible = false, timer = null, generation = 0;
  let messages = [], messageIndex = 0, characters = 0, phase = 'typing', typing = null, history = [];
  function readHistory() {
    try {
      const value = JSON.parse(localStorage.getItem(storageKey) || '[]');
      history = Array.isArray(value) ? value.filter(item => item && typeof item.id === 'string' &&
        Number.isFinite(Date.parse(item.finishedAt)) && [5,10].includes(item.count) &&
        Number.isInteger(item.correct) && item.correct >= 0 && item.correct <= item.count).slice(-200) : [];
    } catch { history = []; }
  }
  function svgNode(tag, attributes = {}, text) {
    const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [key,value] of Object.entries(attributes)) node.setAttribute(key,value);
    if (text !== undefined) node.textContent = text;
    return node;
  }
  function renderHistory() {
    const chart = $('history-chart'), recent = history.slice(-10);
    const width = Math.max(200, chart.getBoundingClientRect().width || 400), height = 88;
    chart.setAttribute('viewBox',`0 0 ${width} ${height}`);
    chart.replaceChildren(svgNode('title',{}, recent.length ? '完了したコースの正答率。左から古い順。' : 'まだ業務記録はありません。'));
    for (const rate of [0,50,100]) {
      const y = 66 - rate * .54;
      chart.append(svgNode('line',{x1:29,y1:y,x2:width-8,y2:y,stroke:'#d6dace','stroke-dasharray':'3 4'}),
        svgNode('text',{x:23,y:y+3,'text-anchor':'end',fill:'#99988a','font-size':9},String(rate)));
    }
    const points = recent.map((item,i) => ({item,x:recent.length===1?(width+21)/2:33+i*(width-45)/(recent.length-1),y:66-(item.correct/item.count)*54}));
    if (points.length > 1) chart.append(svgNode('polyline',{points:points.map(p=>`${p.x},${p.y}`).join(' '),fill:'none',stroke:'#698768','stroke-width':2.5,'stroke-linejoin':'round'}));
    for (const {item,x,y} of points) {
      const date = new Date(item.finishedAt);
      const label = new Intl.DateTimeFormat('ja-JP',{timeZone:'Asia/Tokyo',month:'numeric',day:'numeric'}).format(date);
      const detail = `${new Intl.DateTimeFormat('ja-JP',{timeZone:'Asia/Tokyo',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'}).format(date)} · ${item.correct} / ${item.count}問（${Math.round(item.correct/item.count*100)}%）`;
      const point = svgNode('circle',{cx:x,cy:y,r:4,fill:'#698768',stroke:'#fffdf8','stroke-width':2,tabindex:0,'aria-label':detail});
      point.append(svgNode('title',{},detail));
      chart.append(point,svgNode('text',{x,y:83,'text-anchor':'middle',fill:'#8b8b80','font-size':9},label));
    }
    $('history-empty').hidden = !!recent.length;
    $('history-count').textContent = `${history.length}回の記録`;
    const latest = recent.at(-1);
    $('history-latest').textContent = latest ? `前回 ${latest.correct} / ${latest.count}問` : '';
  }
  function schedule(delay, callback) {
    const token = generation;
    timer = setTimeout(() => { timer = null; if (visible && token === generation) callback(); },delay);
  }
  function scrollTutorial() { const thread = document.querySelector('.tutorial-thread'); thread.scrollTop = thread.scrollHeight; }
  function clearTyping() { typing?.remove(); typing = null; }
  function showTyping(message) {
    clearTyping();typing = message.node.cloneNode(true);typing.hidden = false;
    typing.removeAttribute('data-tutorial-message');typing.classList.add('tutorial-typing');
    typing.setAttribute('role','status');typing.setAttribute('aria-label',`${message.name}が入力中`);
    const bubble = typing.querySelector('.speech');bubble.replaceChildren();bubble.classList.add('typing-speech');
    const label = document.createElement('span');label.className='typing-label';label.textContent='Typing';
    const dots=document.createElement('span');dots.className='typing-dots';dots.setAttribute('aria-hidden','true');
    for(let i=0;i<3;i++)dots.append(document.createElement('i'));
    bubble.append(label,dots);message.node.before(typing);scrollTutorial();
  }
  function runTutorial() {
    if (messageIndex >= messages.length) { phase='done';$('tutorial-hint').hidden=false;scrollTutorial();return; }
    const message=messages[messageIndex];
    if (phase === 'typing') {
      showTyping(message);
      schedule(messageIndex===1?500:700,()=>{phase='writing';runTutorial();});
    } else if (phase === 'writing') {
      clearTyping();message.node.hidden=false;message.p.classList.add('is-writing');
      characters=Math.min(message.letters.length,characters+1);
      message.p.textContent=message.letters.slice(0,characters).join('');scrollTutorial();
      if(characters===message.letters.length) {message.p.classList.remove('is-writing');phase='pause';schedule(450,runTutorial);}
      else schedule(/[。？！]/.test(message.letters[characters-1])?110:25,runTutorial);
    } else if (phase === 'pause') {
      messageIndex++;characters=0;phase='typing';runTutorial();
    }
  }
  function init() {
    if(initialized)return;initialized=true;readHistory();
    messages=[...document.querySelectorAll('.tutorial-thread > .conversation,.tutorial-thread > .outgoing-message')].map(node=>{
      const p=node.querySelector('.speech p'), text=[...p.childNodes].map(child=>child.nodeName==='BR'?'\n':child.textContent).join('');
      node.dataset.tutorialMessage='';node.hidden=true;p.textContent='';p.setAttribute('aria-label',text);
      return {node,p,text,letters:Array.from(text),name:node.querySelector('.speaker').textContent};
    });
    document.querySelector('.tutorial-hint').id='tutorial-hint';$('tutorial-hint').hidden=true;
    new ResizeObserver(renderHistory).observe($('history-chart'));
  }
  function show() {
    init();if(visible)return;visible=true;renderHistory();
    if(matchMedia('(prefers-reduced-motion: reduce)').matches) {
      clearTyping();for(const message of messages){message.node.hidden=false;message.p.textContent=message.text;message.p.classList.remove('is-writing');}
      messageIndex=messages.length;phase='done';$('tutorial-hint').hidden=false;
    } else runTutorial();
  }
  function hide() {visible=false;generation++;clearTimeout(timer);timer=null;clearTyping();}
  function record(id,count,correct) {
    init();if(!id || ![5,10].includes(count) || history.some(item=>item.id===id))return;
    history.push({id,finishedAt:new Date().toISOString(),count,correct});history=history.slice(-200);
    try{localStorage.setItem(storageKey,JSON.stringify(history));}catch{/* Keep the in-memory history available. */}
    renderHistory();
  }
  return {show,hide,record};
})();
