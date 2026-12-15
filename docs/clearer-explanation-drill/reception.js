const drillAudio=import(new URL(location.pathname.includes('/src/')?'../../27_town/src/scripts/audio/drill-audio.js':'../town/scripts/audio/drill-audio.js',location.href)).then(module=>module.installDrillAudio({workbookId:'clearer-explanation-drill'})).catch(()=>null);
function soundCall(method,...args){const at=performance.now();void drillAudio.then(sound=>{if(method!=='playEvent'||performance.now()-at<300)sound?.[method](...args);}).catch(()=>{});}
'use strict';
const townCoinModule=import(new URL(location.pathname.includes('/src/')?'../../27_town/src/scripts/gacha-state.js':'../town/scripts/gacha-state.js',location.href)).then(module=>{
  module.configureCoinNotice({workbookId:'clearer-explanation-drill',townURL:new URL(location.pathname.includes('/src/')?'../../27_town/src/':'../town/',location.href)});return module;
}).catch(()=>null);
function rewardTownCoin(correct,count) {
  const date=new Date();
  return townCoinModule.then(module=>module?.rewardWorkbook('clearer-explanation-drill',{correct,count},date)).catch(()=>{/* A storage failure must not interrupt the drill. */});
}
const $ = id => document.getElementById(id);
let data, problem, current = 0, states = [];
let course = null;
let courseId = null;
const mobileLayout = matchMedia('(max-width: 760px)');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const workspace = document.querySelector('.source-and-chat');
const windowPanels = { source: $('source-panel'), chat: $('chat-panel') };
const windowIcons = Object.fromEntries([...document.querySelectorAll('[data-open-window]')]
  .map(icon => [icon.dataset.openWindow, icon]));
let mobilePanel = 'chat';

function updateWindowAccess() {
  const switchingPanels = mobileLayout.matches && !$('exercise').hidden;
  windowIcons.source.setAttribute('aria-label', mobileLayout.matches ? 'メモを開く' : windowIcons.source.title || '資料を開く');
  for (const [kind, panel] of Object.entries(windowPanels)) {
    const open = switchingPanels ? kind === mobilePanel : !panel.classList.contains('window-closed');
    if (switchingPanels && !open && panel.contains(document.activeElement)) {
      windowIcons[mobilePanel].focus({ preventScroll: true });
    }
    panel.inert = !open;
    panel.setAttribute('aria-hidden', String(!open));
    windowIcons[kind].setAttribute('aria-expanded', String(open));
  }
}

function slideToPanel(kind, animate = false) {
  const left = kind === 'source' ? 0 : workspace.scrollWidth - workspace.clientWidth;
  const behavior = animate && !reducedMotion.matches ? 'smooth' : 'instant';
  workspace.scrollTo({ left, behavior });
  if (behavior === 'instant') {
    mobilePanel = kind;
    updateWindowAccess();
  }
}

workspace.addEventListener('scroll', () => {
  if (!mobileLayout.matches || $('exercise').hidden) return;
  const kind = workspace.scrollLeft > (workspace.scrollWidth - workspace.clientWidth) / 2 ? 'chat' : 'source';
  if (kind === mobilePanel) return;
  mobilePanel = kind;
  updateWindowAccess();
}, { passive: true });

mobileLayout.addEventListener('change', () => {
  if (mobileLayout.matches && !$('exercise').hidden) slideToPanel(mobilePanel);
  else updateWindowAccess();
});

let currentRoom='title', roomAnimations=[];
function transitionRoom(target, animate=true) {
  if(currentRoom===target) return 0;
  for(const animation of roomAnimations) animation.cancel();
  const outgoing=$(`${currentRoom}-room`), incoming=$(`${target}-room`), direction=target==='game'?1:-1;
  currentRoom=target;outgoing.classList.remove('is-current');incoming.classList.add('is-current');
  roomAnimations=[];
  if(!animate || matchMedia('(prefers-reduced-motion: reduce)').matches) return 0;
  const timing={duration:650,easing:'cubic-bezier(.22,.61,.36,1)'};
  roomAnimations=[
    outgoing.animate([{opacity:1,transform:'translateX(0)',filter:'blur(0)'},{opacity:0,transform:`translateX(${-direction*110}px)`,filter:'blur(14px)'}],timing),
    incoming.animate([{opacity:0,transform:`translateX(${direction*110}px)`,filter:'blur(14px)'},{opacity:1,transform:'translateX(0)',filter:'blur(0)'}],timing)
  ];
  for(const animation of roomAnimations) animation.onfinish=()=>animation.cancel();
  return timing.duration;
}
function animateWindowOpen(kind) {
  const panel=windowPanels[kind];
  panel.classList.remove('app-opening','app-pending');
  if (mobileLayout.matches) return;
  const target=panel.getBoundingClientRect(), origin=windowIcons[kind].querySelector('svg').getBoundingClientRect();
  panel.style.setProperty('--app-x',`${origin.left-target.left}px`);
  panel.style.setProperty('--app-y',`${origin.top-target.top}px`);
  panel.style.setProperty('--app-sx',String(origin.width/Math.max(1,target.width)));
  panel.style.setProperty('--app-sy',String(origin.height/Math.max(1,target.height)));
  void panel.offsetWidth;panel.classList.add('app-opening');
}
function setWindowOpen(kind, open, focus=true) {
  const panel=windowPanels[kind], icon=windowIcons[kind];
  panel.classList.toggle('window-closed',!open);
  updateWindowAccess();
  if(!focus)return;
  if(open) {
    animateWindowOpen(kind);
    const title=panel.querySelector('h2');title.tabIndex=-1;title.focus({preventScroll:true});
  } else icon.focus({preventScroll:true});
}
const REPLY_TIMING = { typing: 350, reaction: 1800, arrival: 2700, ai: 3100 };
const OPENING_TIMING = { source: 80, chat: 540, typing: 1040, request: 2240, options: 2600, optionStep: 180, ready: 3200 };
const NEXT_TIMING = { source: 80, typing: 440, request: 1340, options: 1640, optionStep: 180, ready: 2240 };
let openingTimers = [], openingGeneration = 0, openingActive = false;
function stopOpening() {
  for(const timer of openingTimers) clearTimeout(timer);
  openingTimers=[];openingGeneration++;openingActive=false;
  for(const id of ['source-panel','chat-panel']) $(id).classList.remove('app-pending','app-opening','report-closing');
  $('chat-thread').classList.remove('chat-switch-out','chat-switch-in');$('next-problem').disabled=false;
  $('exercise').classList.remove('is-opening','choices-arriving');$('exercise').setAttribute('aria-busy','false');
  $('answer-form').inert=false;$('request').hidden=false;$('typing-indicator').hidden=true;
  for(const option of $('options').children) option.classList.remove('choice-pending','choice-arriving');
}
function startOpening(delay=0, mode='apps') {
  stopOpening();openingActive=true;
  const timing=mode==='apps'?OPENING_TIMING:NEXT_TIMING;
  const generation=openingGeneration, selected=state();
  const later=(offset,action)=>openingTimers.push(setTimeout(()=>{
    if(generation===openingGeneration && state()===selected) action();
  },delay+offset));
  $('exercise').classList.add('is-opening');$('exercise').setAttribute('aria-busy','true');$('answer-form').inert=true;
  $('request').hidden=true;makeTypingIndicator();
  $('source-panel').classList.add('app-pending');
  if(mode==='apps') $('chat-panel').classList.add('app-pending');
  if(mode==='switch') $('chat-thread').classList.add('chat-switch-in');
  const scrollChat=()=>{
    const thread=$('chat-thread');
    if(thread.classList.contains('has-history')) {
      const padding=parseFloat(getComputedStyle(thread).paddingTop);
      thread.scrollTop += $('active-turn').getBoundingClientRect().top-thread.getBoundingClientRect().top-padding;
    } else thread.scrollTop=thread.scrollHeight;
  };
  if(mode!=='apps')scrollChat();
  for(const option of $('options').children) option.classList.add('choice-pending');
  const openApp=id=>animateWindowOpen(id==='source-panel'?'source':'chat');
  later(timing.source,()=>openApp('source-panel'));
  if(mode==='apps')later(timing.chat,()=>openApp('chat-panel'));
  later(timing.typing,()=>{$('typing-indicator').hidden=false;scrollChat();});
  later(timing.request,()=>{$('typing-indicator').hidden=true;$('request').hidden=false;scrollChat();});
  [...$('options').children].forEach((option,i)=>later(timing.options+i*timing.optionStep,()=>{
    $('exercise').classList.add('choices-arriving');option.classList.remove('choice-pending');option.classList.add('choice-arriving');
  }));
  later(timing.ready,()=>{
    openingActive=false;openingTimers=[];$('exercise').classList.remove('is-opening','choices-arriving');
    $('exercise').setAttribute('aria-busy','false');$('answer-form').inert=false;
  });
}
function captureThreadHistory() {
  const messages=[...$('conversation-history').children,...['request','sent','reaction','robot-entry'].map($)].filter(node=>!node.hidden);
  return messages.map(node=>{
    const copy=node.cloneNode(true);
    copy.querySelectorAll('.question-actions').forEach(actions=>actions.remove());
    copy.querySelectorAll('#player-face').forEach(face=>face.classList.add('history-player-face'));
    for(const element of [copy,...copy.querySelectorAll('*')]) {
      element.removeAttribute('id');element.removeAttribute('aria-labelledby');element.removeAttribute('tabindex');
    }
    return copy;
  });
}
function navigateToProblem(index) {
  if(openingActive)return;
  const samePerson=problem.character===data.problems[index].character;
  if(!states[index].sentAt) {
    states[index].history=samePerson?captureThreadHistory():[];
    states[index].requestAt=new Date().toISOString();
  }
  stopOpening();stopPlayback();openingActive=true;
  $('answer-form').inert=true;$('next-problem').disabled=true;$('exercise').setAttribute('aria-busy','true');
  $('source-panel').classList.remove('app-opening');$('source-panel').classList.add('report-closing');
  if(!samePerson)$('chat-thread').classList.add('chat-switch-out');
  const generation=openingGeneration;
  const duration=matchMedia('(prefers-reduced-motion: reduce)').matches?0:180;
  openingTimers.push(setTimeout(()=>{
    if(generation!==openingGeneration)return;
    renderProblem(index);
    if(state().sentAt)animateWindowOpen('source');
    else startOpening(0,samePerson?'continue':'switch');
    $('chat-title').tabIndex=-1;$('chat-title').focus({preventScroll:true});
  },duration));
}
let playbackTimer = null, playbackGeneration = 0, visiblePhase = -1;
const state = () => states[current];
function showTitle(focus = true) {
  soundCall('setMusicCue', 'title');
  stopOpening();
  stopPlayback();
  if(problem) {state().detailsOpen=$('robot-details').open;state().scroll=$('chat-thread').scrollTop;}
  course=null;
  $('exercise').hidden=true; $('desktop-dock').hidden=true; $('course-result').hidden=true; $('title-screen').hidden=false;
  $('course-progress').hidden=true;
  transitionRoom('title',focus);
  document.title='もっと伝わる説明ドリル';
  DrillDashboard.show();
  if(focus) {window.scrollTo(0,0);$('title-heading').focus({preventScroll:true});}
}
function startCourse(count, exclude=[]) {
  courseId=crypto.randomUUID?crypto.randomUUID():`${Date.now()}-${Math.random()}`;
  const pool=data.problems.map((_,i)=>i).filter(i=>!exclude.includes(i));
  for(let i=pool.length-1;i>0;i--) {const j=Math.floor(Math.random()*(i+1));[pool[i],pool[j]]=[pool[j],pool[i]];}
  if(problem) {state().detailsOpen=$('robot-details').open;state().scroll=$('chat-thread').scrollTop;}
  problem=null; course=pool.slice(0,count);
  for(const index of course) states[index]={};
  openExercise(course[0]);
}
function openExercise(index) {
  DrillDashboard.hide();
  $('title-screen').hidden=true; $('course-result').hidden=true; $('exercise').hidden=false;
  $('desktop-dock').hidden=false;
  $('attendance-icon').hidden=true;$('attendance-icon').setAttribute('aria-expanded','false');
  $('course-progress').hidden=!course;
  renderProblem(index);startOpening(transitionRoom('game'));window.scrollTo(0,0);$('chat-title').tabIndex=-1;$('back-title').focus({preventScroll:true});
}
function showCourseResult() {
  stopOpening();
  stopPlayback();
  $('exercise').hidden=true;$('desktop-dock').hidden=false;$('course-result').hidden=false;
  setWindowOpen('source',false,false);setWindowOpen('chat',false,false);
  $('attendance-icon').hidden=false;$('attendance-icon').setAttribute('aria-expanded','true');
  $('course-progress').hidden=true;
  const correct=course.filter(i=>states[i].chosen===data.problems[i].answer).length;
  DrillDashboard.record(courseId,course.length,correct);
  rewardTownCoin(correct,course.length);
  $('result-heading').textContent='業務終了';
  const now=new Date();$('attendance-time').dateTime=now.toISOString();
  $('attendance-time').textContent=new Intl.DateTimeFormat('ja-JP',{timeZone:'Asia/Tokyo',month:'long',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false}).format(now);
  $('result-score').textContent=`${course.length}問中 ${correct}問、伝わったようです。`;
  $('result-list').replaceChildren(...course.map(i=>{
    const q=data.problems[i], row=el('div','result-row');
    row.append(el('span',states[i].chosen===q.answer?'correct':'review',states[i].chosen===q.answer?'○':'△'),el('span','file-code',q.code),el('span','file-topic',q.topic));return row;
  }));
  document.title='練習の結果 | もっと伝わる説明ドリル';window.scrollTo(0,0);$('result-heading').focus({preventScroll:true});
}
function filteredIndices() { return course || data.problems.map((_, i) => i); }
function el(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text) node.textContent = text;
  return node;
}
function face(character) {
  const person = data.characters[character], frame = el('button', 'portrait character-icon'), img = document.createElement('img');
  frame.type = 'button'; frame.dataset.character = character;
  frame.setAttribute('aria-label', `${person.name}のプロフィールを開く`); frame.title = `${person.name}のプロフィール`;
  img.src = `assets/${person.image}-portrait-88.png`;
  img.srcset = `assets/${person.image}-portrait-88.png 1x, assets/${person.image}-portrait-176.png 2x, assets/${person.image}-portrait-264.png 3x`;
  img.width = 40; img.height = 40; img.alt = '';
  frame.append(img); return frame;
}
function datesInTokyo(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tokyo', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now);
  const part = kind => parts.find(item => item.type === kind).value;
  const today = `${part('year')}-${part('month')}-${part('day')}`;
  const midnight = Date.UTC(Number(part('year')), Number(part('month')) - 1, Number(part('day')));
  return { today, yesterday: new Date(midnight - 86400000).toISOString().slice(0, 10), tomorrow: new Date(midnight + 86400000).toISOString().slice(0, 10) };
}
function clockTime(date) {
  return new Intl.DateTimeFormat('ja-JP', { timeZone: 'Asia/Tokyo', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(date);
}
function setTime(node, text, dateTime = text) { node.textContent = text; node.dateTime = dateTime; }
function conversation(id, text, timestamp = '09:40', dateTime = timestamp) {
  const body = el('div', 'message-body'), meta = el('div', 'message-meta'), time = el('time');
  setTime(time, timestamp, dateTime);
  meta.append(el('span', 'speaker', problem.recipient.name), time);
  const bubble = el('div', 'speech'); bubble.append(el('p', 'dialogue', text));
  body.append(meta, bubble); $(id).replaceChildren(face(problem.character), body);
}
function renderReport(now = new Date()) {
  const { today, yesterday, tomorrow } = datesInTokyo(now);
  const sourceDocument=problem.document||{label:'日報',fileName:'日報_{{dateCompact}}.md',caption:'あなたの日報'};
  const fileName=sourceDocument.fileName.replaceAll('{{dateCompact}}',yesterday.replaceAll('-','')).replaceAll('{{date}}',yesterday);
  $('memo-title').textContent=fileName;$('memo-title').title=fileName;
  $('source-caption').textContent=sourceDocument.caption;
  const launcher=document.querySelector('[data-open-window="source"]'), close=document.querySelector('[data-close-window="source"]');
  launcher.title=`${sourceDocument.label}を開く`;
  launcher.setAttribute('aria-label',mobileLayout.matches?'メモを開く':launcher.title);
  close.setAttribute('aria-label',`${sourceDocument.label}を閉じる`);close.title=`${sourceDocument.label}を閉じる`;
  const source = problem.markdown.replaceAll('{{date}}', yesterday).replaceAll('{{today}}', today).replaceAll('{{tomorrow}}', tomorrow);
  $('report-source').replaceChildren(...source.trimEnd().split('\n').map(line => {
    const cls = line.startsWith('#') ? 'md-heading' : line.startsWith('- ') ? 'md-item' : 'md-line';
    return el('span', cls, `${line}\n`);
  }));
}
function stopPlayback() {
  clearTimeout(playbackTimer); playbackTimer = null; playbackGeneration++;
}
function makeTypingIndicator() {
  const body = el('div', 'message-body'), bubble = el('div', 'speech typing-speech');
  const label = el('span', 'typing-label', 'Typing'), dots = el('span', 'typing-dots');
  label.setAttribute('aria-hidden', 'true'); dots.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < 3; i++) dots.append(el('i'));
  bubble.append(label, dots); body.append(bubble);
  $('typing-indicator').setAttribute('aria-label', `${problem.recipient.name}が入力中`);
  $('typing-indicator').replaceChildren(face(problem.character), body);
}
function advancePlayback(focus) {
  const selected = state(), elapsed = Date.now() - Date.parse(selected.sentAt);
  const phase = elapsed < REPLY_TIMING.typing ? 0 : elapsed < REPLY_TIMING.reaction ? 1 : elapsed < REPLY_TIMING.arrival ? 2 : elapsed < REPLY_TIMING.ai ? 3 : 4;
  $('typing-indicator').hidden = phase !== 1;
  $('reaction').hidden = phase < 2; $('robot-entry').hidden = phase < 3; $('feedback').hidden = phase < 4;
  if (phase !== visiblePhase) {
    visiblePhase = phase;
    const thread = $('chat-thread');
    if (phase === 4) thread.scrollTop += $('robot-entry').getBoundingClientRect().top - thread.getBoundingClientRect().top - 12;
    else thread.scrollTop = thread.scrollHeight;
    if (focus && !$('profile-dialog').open && (!mobileLayout.matches || mobilePanel === 'chat')) {
      if (phase === 4) $('outcome').focus({ preventScroll: true });
      const bounds = thread.getBoundingClientRect();
      if (bounds.top < 0 || bounds.bottom > innerHeight) $('chat-panel').scrollIntoView({ block: 'start', behavior: 'instant' });
    }
  }
  const next = Object.values(REPLY_TIMING).find(delay => delay > elapsed);
  if (next !== undefined) {
    const generation = playbackGeneration;
    playbackTimer = setTimeout(() => {
      playbackTimer = null;
      if (generation === playbackGeneration && state() === selected) advancePlayback(focus);
    }, Math.max(1, next - elapsed));
  }
}
function showFeedback(focus = true) {
  stopPlayback(); visiblePhase = -1;
  const selected = state(), option = problem.options.find(item => item.id === selected.chosen), correct = selected.chosen === problem.answer;
  const date = new Date(selected.sentAt), timestamp = clockTime(date);
  const reactionDate = new Date(date.getTime() + REPLY_TIMING.reaction), aiDate = new Date(date.getTime() + REPLY_TIMING.ai);
  setTime($('sent-time'), timestamp, selected.sentAt); setTime($('ai-time'), clockTime(aiDate), aiDate.toISOString());
  $('sent-text').textContent = option.text;
  $('sent').hidden = false;
  $('answer-form').hidden = true; $('chat-panel').classList.add('is-sent');
  conversation('reaction', option.reaction, clockTime(reactionDate), reactionDate.toISOString());
  makeTypingIndicator();
  for (const input of $('options').querySelectorAll('input')) input.disabled = true;
  $('submit').disabled = true;
  $('outcome').textContent = correct ? '○ 伝わったようです。' : '△ 伝わらなかったようです。';
  $('outcome').className = correct ? 'correct' : 'review';
  $('perspective-title').hidden = correct;
  $('reason').textContent = option.reason; $('perspective').textContent = option.perspective;
  $('better').hidden = correct; $('recommended').textContent = problem.options.find(item => item.id === problem.answer).text;
  $('takeaway').textContent = problem.takeaway;
  $('robot-details').open = selected.detailsOpen;
  const indices = filteredIndices();
  $('next-problem').textContent = current === indices.at(-1) ? (course ? '結果を見る →' : '最初の問題へ →') : '次の問題へ →';
  if (focus) $('sent-title').focus({ preventScroll: true });
  advancePlayback(focus);
}
function renderProblem(index) {
  stopOpening();
  setWindowOpen('source',true,false);setWindowOpen('chat',true,false);
  stopPlayback();
  if (problem) { state().detailsOpen = $('robot-details').open; state().scroll = $('chat-thread').scrollTop; }
  current = index; problem = data.problems[index];
  soundCall('setMusicCue', problem.theme);
  const selected = state();
  if(!selected.optionOrder) {
    selected.optionOrder=problem.options.map(option=>option.id);
    for(let i=selected.optionOrder.length-1;i>0;i--) {
      const j=Math.floor(Math.random()*(i+1));
      [selected.optionOrder[i],selected.optionOrder[j]]=[selected.optionOrder[j],selected.optionOrder[i]];
    }
  }
  document.title = `${problem.topic} | もっと伝わる説明ドリル`;
  $('chat-title').textContent = `${problem.recipient.name}とのチャット`;
  $('chat-role').textContent = problem.recipient.role;
  $('chat-thread').setAttribute('aria-label', `${problem.recipient.name}とのやりとり`);
  $('conversation-history').replaceChildren(...(selected.history||[]).map(node=>node.cloneNode(true)));
  $('chat-thread').classList.toggle('has-history',!!selected.history?.length);
  const requestDate=selected.requestAt?new Date(selected.requestAt):null;
  conversation('request', problem.request,requestDate?clockTime(requestDate):'09:40',selected.requestAt||'09:40'); $('player-face').replaceChildren(face('player'));
  renderReport();
  $('chat-panel').classList.remove('is-sent'); $('answer-form').hidden = false;
  for (const id of ['sent', 'reaction', 'feedback', 'robot-entry', 'typing-indicator']) $(id).hidden = true;
  $('robot-details').open = false;
  for (const id of ['sent-time', 'ai-time']) { $(id).textContent = ''; $(id).removeAttribute('datetime'); }
  $('options').replaceChildren(...selected.optionOrder.map(id => {
    const option=problem.options.find(item=>item.id===id);
    const label = el('label', 'option'), input = document.createElement('input');
    input.type = 'radio'; input.name = 'reply'; input.value = option.id; input.required = true; input.checked = selected.chosen === option.id;
    label.append(input, el('span', 'option-text', option.text));
    return label;
  }));
  $('submit').disabled = !selected.chosen;
  if(course) $('course-progress').textContent=`${course.length===5?'さっくり':'じっくり'}${course.length}問 · ${course.indexOf(current)+1} / ${course.length}問`;
  if (selected.sentAt) showFeedback(false);
  $('chat-thread').scrollTop = selected.scroll || 0;
  if (mobileLayout.matches && !$('exercise').hidden) slideToPanel('chat');
}
$('answer-form').addEventListener('change', event => {
  if (openingActive || state().sentAt || event.target.name !== 'reply') return;
  state().chosen = event.target.value; $('submit').disabled = false;
});
$('answer-form').addEventListener('submit', event => {
  event.preventDefault(); if (openingActive || !state().chosen || state().sentAt) return;
  soundCall('playEvent',state().chosen===problem.answer?'answer.correct':'answer.incorrect');
  state().sentAt = new Date().toISOString();
  showFeedback();
});
$('retry').addEventListener('click', () => {
  states[current] = {};
  // Clear the visible details state before renderProblem captures it.
  $('robot-details').open = false; $('chat-thread').scrollTop = 0;
  renderProblem(current);
  $('options').querySelector('input').focus({ preventScroll: true });
  windowPanels[mobileLayout.matches ? 'chat' : 'source'].scrollIntoView({ block: 'start', behavior: 'instant' });
});
$('next-problem').addEventListener('click', () => {
  if(openingActive)return;
  const indices = filteredIndices();
  if(course && current===course.at(-1)) {showCourseResult();return;}
  navigateToProblem(indices[(indices.indexOf(current) + 1) % indices.length]);
});
document.querySelectorAll('[data-course]').forEach(button=>button.addEventListener('click',()=>startCourse(Number(button.dataset.course))));
$('back-title').addEventListener('click',()=>showTitle());
$('desktop-dock').addEventListener('click',event=>{
  const icon=event.target.closest('[data-open-window]');
  if(icon) {
    if(!$('course-result').hidden) {
      $('course-result').hidden=true;$('exercise').hidden=false;
      $('attendance-icon').setAttribute('aria-expanded','false');
    }
    if (mobileLayout.matches) {
      setWindowOpen(icon.dataset.openWindow,true,false);
      slideToPanel(icon.dataset.openWindow,true);
    } else setWindowOpen(icon.dataset.openWindow,true);
  }
});
$('attendance-icon').addEventListener('click',showCourseResult);
document.querySelectorAll('[data-close-window]').forEach(button=>button.addEventListener('click',()=>{
  const kind = button.dataset.closeWindow;
  if (mobileLayout.matches) slideToPanel(kind === 'chat' ? 'source' : 'chat', true);
  else setWindowOpen(kind,false);
}));
$('result-title').addEventListener('click',()=>showTitle());
$('another-course').addEventListener('click',()=>startCourse(course.length,course));
$('robot-details').querySelector('summary').addEventListener('click', () => {
  const selected = state();
  requestAnimationFrame(() => {
    const details = $('robot-details');
    if (state() !== selected || !details.open || $('feedback').hidden || $('profile-dialog').open) return;
    const thread = $('chat-thread'), summary = details.querySelector('summary');
    thread.scrollTo({ top: thread.scrollTop + summary.getBoundingClientRect().top - thread.getBoundingClientRect().top - 12,
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  });
});
function openProfile(character) {
  const profile = data.characters[character]; if (!profile) return;
  $('profile-art').style.backgroundImage = profile.background ? `url("${profile.background}")` : '';
  $('profile-affiliation').textContent = profile.affiliation; $('profile-name').textContent = profile.name;
  $('profile-role').textContent = profile.role; $('profile-about').textContent = profile.about;
  $('profile-hints').replaceChildren(...profile.hints.map(text => el('li', '', text)));
  if (profile.image) {
    const image = document.createElement('img'); image.src = `assets/${profile.image}.png`; image.alt = profile.name;
    $('profile-art').replaceChildren(image);
  } else {
    const art = document.querySelector('.robot-face svg').cloneNode(true); $('profile-art').replaceChildren(art);
  }
  $('profile-dialog').showModal();
}
document.addEventListener('click', event => {
  const button = event.target.closest('[data-character]');
  if (button && data) openProfile(button.dataset.character);
});
$('profile-close').addEventListener('click', () => $('profile-dialog').close());
$('profile-dialog').addEventListener('click', event => {
  if (event.target !== $('profile-dialog')) return;
  const box = $('profile-dialog').getBoundingClientRect();
  if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) $('profile-dialog').close();
});
fetch('data/reception.json').then(response => {
  if (!response.ok) throw new Error('Failed to load questions'); return response.json();
}).then(async value => {
  const reports = await Promise.all(value.problems.map(async item => {
    const response = await fetch(`data/${item.report}`);
    if (!response.ok) throw new Error('Failed to load report'); return response.text();
  }));
  data = value;
  for (let i = 0; i < reports.length; i++) data.problems[i].markdown = reports[i];
  states = data.problems.map(() => ({}));
  $('load-status').hidden = true; showTitle(false);
}).catch(() => { $('load-status').textContent = '問題を読み込めませんでした。Webサーバー経由で開き、再読み込みしてください。'; });
