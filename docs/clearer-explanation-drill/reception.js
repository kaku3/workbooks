'use strict';
const $ = id => document.getElementById(id);
let data, problem, current = 0, states = [];
let course = null, browseLevel = '', browseCharacter = '';
const HISTORY_KEY = 'clearer-explanation-drill.played.v1';
let played = new Set();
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
function animateWindowOpen(kind, scroll=false) {
  const panel=$(kind==='source'?'source-panel':'chat-panel');
  panel.classList.remove('app-opening','app-pending');
  if(scroll) panel.scrollIntoView({block:'start',behavior:'instant'});
  const target=panel.getBoundingClientRect(), origin=document.querySelector(`[data-open-window="${kind}"] svg`).getBoundingClientRect();
  panel.style.setProperty('--app-x',`${origin.left-target.left}px`);
  panel.style.setProperty('--app-y',`${origin.top-target.top}px`);
  panel.style.setProperty('--app-sx',String(origin.width/Math.max(1,target.width)));
  panel.style.setProperty('--app-sy',String(origin.height/Math.max(1,target.height)));
  void panel.offsetWidth;panel.classList.add('app-opening');
}
function setWindowOpen(kind, open, focus=true) {
  const panel=$(kind==='source'?'source-panel':'chat-panel'), icon=document.querySelector(`[data-open-window="${kind}"]`);
  panel.classList.toggle('window-closed',!open);panel.inert=!open;panel.setAttribute('aria-hidden',String(!open));
  icon.setAttribute('aria-expanded',String(open));
  if(!focus)return;
  if(open) {
    animateWindowOpen(kind,innerWidth<=760);
    const title=panel.querySelector('h2');title.tabIndex=-1;title.focus({preventScroll:true});
  } else icon.focus({preventScroll:true});
}
function loadHistory() {
  try {
    const saved = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]');
    const codes = new Set(data.problems.map(q => q.code));
    played = new Set(Array.isArray(saved) ? saved.filter(code => codes.has(code)) : []);
  } catch { played = new Set(); }
}
function markPlayed() {
  played.add(problem.code);
  try { localStorage.setItem(HISTORY_KEY, JSON.stringify([...played])); } catch { /* Keep this session usable when storage is unavailable. */ }
}
function canReview(q) { return played.has(q.code); }
function matchesCharacter(q) { return !browseCharacter || q.character === browseCharacter; }
const openThemes = new Set();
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
function renderFolders() {
  const folders = [...new Set(data.problems.map(q => q.theme))].map(theme => {
    const matches = data.problems.map((q,i) => ({q,i})).filter(({q}) => q.theme === theme && (!browseLevel || q.level === browseLevel) && matchesCharacter(q));
    if (!matches.length) return null;
    const folder = el('details','theme-folder'), summary = el('summary');
    folder.dataset.theme = theme; folder.open = openThemes.has(theme);
    const icon = el('span','folder-icon'); icon.setAttribute('aria-hidden','true');
    const available = matches.filter(({q}) => canReview(q)).length;
    summary.append(icon,el('span','folder-name',theme),el('span','folder-count',`${available} / ${matches.length}問`),el('span','folder-chevron','›'));
    const files = el('div','folder-files');
    for (const {q,i} of matches) {
      const button = el('button','question-file'); button.type = 'button'; button.dataset.question = i;
      button.disabled = !canReview(q);
      button.append(el('span','file-code',q.code),el('span','file-topic',q.topic),el('span',`level-tag level-${q.code[0]}`,q.level),el('span','file-person',q.recipient.name));
      if(button.disabled) button.append(el('span','unplayed-label','未プレイ'));
      files.append(button);
    }
    folder.addEventListener('toggle',()=>{ if(folder.open) openThemes.add(theme); else openThemes.delete(theme); });
    folder.append(summary,files); return folder;
  }).filter(Boolean);
  $('theme-folders').replaceChildren(...folders);
  const locked = played.size === 0;
  $('review-panel').inert = locked;
  $('review-panel').setAttribute('aria-disabled', String(locked));
  $('review-panel').classList.toggle('is-locked', locked);
  for(const button of $('difficulty-badges').children) button.setAttribute('aria-pressed',String(button.dataset.level===browseLevel));
  for(const button of $('character-filters').children) button.setAttribute('aria-pressed',String(button.dataset.filterCharacter===browseCharacter));
}
function showTitle(focus = true) {
  stopOpening();
  stopPlayback();
  if(problem) {state().detailsOpen=$('robot-details').open;state().scroll=$('chat-thread').scrollTop;}
  course=null;
  $('exercise').hidden=true; $('exercise-heading').hidden=true; $('desktop-dock').hidden=true; $('course-result').hidden=true; $('title-screen').hidden=false;
  $('course-progress').hidden=true;
  transitionRoom('title',focus);
  document.title='もっと伝わる説明ドリル'; renderFolders();
  if(focus) {window.scrollTo(0,0);$('title-heading').focus({preventScroll:true});}
}
function startPractice(index) {
  if(!data.problems[index] || !canReview(data.problems[index]) || !matchesCharacter(data.problems[index])) return;
  if(problem) {state().detailsOpen=$('robot-details').open;state().scroll=$('chat-thread').scrollTop;}
  problem=null; states[index]={};
  course=null;
  $('level-filter').value=browseLevel; $('theme-filter').value=data.problems[index].theme;
  openExercise(index);
}
function startCourse(count) {
  const pool=data.problems.map((_,i)=>i);
  for(let i=pool.length-1;i>0;i--) {const j=Math.floor(Math.random()*(i+1));[pool[i],pool[j]]=[pool[j],pool[i]];}
  if(problem) {state().detailsOpen=$('robot-details').open;state().scroll=$('chat-thread').scrollTop;}
  problem=null; course=pool.slice(0,count);
  for(const index of course) states[index]={};
  openExercise(course[0]);
}
function openExercise(index) {
  $('title-screen').hidden=true; $('course-result').hidden=true; $('exercise-heading').hidden=false; $('exercise').hidden=false;
  $('desktop-dock').hidden=false;
  $('problem-nav').hidden=!!course; $('course-progress').hidden=!course;
  renderProblem(index);startOpening(transitionRoom('game'));window.scrollTo(0,0);$('chat-title').tabIndex=-1;$('back-title').focus({preventScroll:true});
}
function showCourseResult() {
  stopOpening();
  stopPlayback();$('exercise').hidden=true;$('exercise-heading').hidden=true;$('desktop-dock').hidden=true;$('course-result').hidden=false;
  $('course-progress').hidden=true;
  const correct=course.filter(i=>states[i].chosen===data.problems[i].answer).length;
  $('result-heading').textContent=`${course.length}問の練習が終わりました`;
  $('result-score').textContent=`${course.length}問中 ${correct}問、伝わったようです。`;
  $('result-list').replaceChildren(...course.map(i=>{
    const q=data.problems[i], row=el('div','result-row');
    row.append(el('span',states[i].chosen===q.answer?'correct':'review',states[i].chosen===q.answer?'○':'△'),el('span','file-code',q.code),el('span','file-topic',q.topic));return row;
  }));
  document.title='練習の結果 | もっと伝わる説明ドリル';window.scrollTo(0,0);$('result-heading').focus({preventScroll:true});
}
function filteredIndices() {
  if(course) return course;
  return data.problems.map((q, i) => ({ q, i })).filter(({ q }) => canReview(q) && matchesCharacter(q) &&
    (!$('level-filter').value || q.level === $('level-filter').value) &&
    (!$('theme-filter').value || q.theme === $('theme-filter').value)).map(({ i }) => i);
}
function updateCatalog() {
  if(!course) {
    for(const option of $('level-filter').options) option.disabled = !!option.value && !data.problems.some(q => canReview(q) && matchesCharacter(q) && q.level === option.value);
    if($('level-filter').selectedOptions[0]?.disabled) $('level-filter').value='';
  }
  for (const option of $('theme-filter').options) option.disabled = !!option.value && !data.problems.some(q =>
    (course || canReview(q)) && matchesCharacter(q) && q.theme === option.value && (!$('level-filter').value || q.level === $('level-filter').value));
  if (!filteredIndices().length) $('theme-filter').value = '';
  const indices = filteredIndices();
  $('problem-select').replaceChildren(...indices.map(i => {
    const q = data.problems[i], option = el('option', '', `${q.code} ${q.topic} · ${q.recipient.name}`);
    option.value = i; return option;
  }));
  $('problem-select').value = current;
  $('question-count').textContent = `${indices.indexOf(current) + 1} / ${indices.length}問`;
}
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
  $('memo-title').textContent = `日報_${yesterday.replaceAll('-', '')}.md`;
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
    if (focus && !$('profile-dialog').open) {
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
  const selected = state();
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
  $('options').replaceChildren(...problem.options.map(option => {
    const label = el('label', 'option'), input = document.createElement('input');
    input.type = 'radio'; input.name = 'reply'; input.value = option.id; input.required = true; input.checked = selected.chosen === option.id;
    label.append(input, el('span', 'option-text', option.text));
    return label;
  }));
  $('submit').disabled = !selected.chosen;
  updateCatalog();
  if(course) $('course-progress').textContent=`${course.length===5?'さっくり':'じっくり'}${course.length}問 · ${course.indexOf(current)+1} / ${course.length}問`;
  if (selected.sentAt) showFeedback(false);
  $('chat-thread').scrollTop = selected.scroll || 0;
}
$('answer-form').addEventListener('change', event => {
  if (openingActive || state().sentAt || event.target.name !== 'reply') return;
  state().chosen = event.target.value; $('submit').disabled = false;
});
$('answer-form').addEventListener('submit', event => {
  event.preventDefault(); if (openingActive || !state().chosen || state().sentAt) return;
  state().sentAt = new Date().toISOString();
  if(course) markPlayed();
  showFeedback();
});
$('retry').addEventListener('click', () => {
  states[current] = {};
  // Clear the visible details state before renderProblem captures it.
  $('robot-details').open = false; $('chat-thread').scrollTop = 0;
  renderProblem(current);
  $('options').querySelector('input').focus({ preventScroll: true });
  $('source-panel').scrollIntoView({ block: 'start', behavior: 'instant' });
});
$('next-problem').addEventListener('click', () => {
  if(openingActive)return;
  const indices = filteredIndices();
  if(course && current===course.at(-1)) {showCourseResult();return;}
  navigateToProblem(indices[(indices.indexOf(current) + 1) % indices.length]);
});
$('difficulty-badges').addEventListener('click',event=>{
  const button=event.target.closest('[data-level]');if(!button)return;
  browseLevel=button.dataset.level;renderFolders();
});
$('theme-folders').addEventListener('click',event=>{
  const button=event.target.closest('[data-question]');if(button)startPractice(Number(button.dataset.question));
});
$('character-filters').addEventListener('click',event=>{
  const button=event.target.closest('[data-filter-character]');if(!button)return;
  browseCharacter=browseCharacter===button.dataset.filterCharacter?'':button.dataset.filterCharacter;renderFolders();
});
document.querySelectorAll('[data-course]').forEach(button=>button.addEventListener('click',()=>startCourse(Number(button.dataset.course))));
$('back-title').addEventListener('click',()=>showTitle());
$('desktop-dock').addEventListener('click',event=>{
  const icon=event.target.closest('[data-open-window]');if(icon)setWindowOpen(icon.dataset.openWindow,true);
});
document.querySelectorAll('[data-close-window]').forEach(button=>button.addEventListener('click',()=>setWindowOpen(button.dataset.closeWindow,false)));
$('result-title').addEventListener('click',()=>showTitle());
$('another-course').addEventListener('click',()=>startCourse(course.length));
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
$('problem-select').addEventListener('change', event => renderProblem(Number(event.target.value)));
for (const id of ['level-filter', 'theme-filter']) $(id).addEventListener('change', () => {
  updateCatalog();
  const indices = filteredIndices();
  renderProblem(indices.includes(current) ? current : indices[0]);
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
  loadHistory();
  for (let i = 0; i < reports.length; i++) data.problems[i].markdown = reports[i];
  states = data.problems.map(() => ({}));
  for(const character of ['saeki','mita','orihara','makabe']) {
    const person=data.characters[character], button=el('button','character-filter'), img=document.createElement('img');
    button.type='button';button.dataset.filterCharacter=character;button.setAttribute('aria-pressed','false');
    button.setAttribute('aria-label',`${person.name}の問題で絞り込む`);button.title=`${person.name}（もう一度押すと解除）`;
    img.src=`assets/${person.image}-portrait-176.png`;img.alt='';img.width=50;img.height=50;
    button.append(img,el('span','character-filter-name',person.name));$('character-filters').append(button);
  }
  for (const theme of new Set(data.problems.map(q => q.theme))) {
    const option = el('option', '', theme); option.value = theme; $('theme-filter').append(option);
  }
  $('load-status').hidden = true; showTitle(false);
}).catch(() => { $('load-status').textContent = '問題を読み込めませんでした。Webサーバー経由で開き、再読み込みしてください。'; });
