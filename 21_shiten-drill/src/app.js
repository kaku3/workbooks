const drillAudio=import(new URL(location.pathname.includes('/src/')?'../../27_town/src/scripts/audio/drill-audio.js':'../town/scripts/audio/drill-audio.js',location.href)).then(module=>module.installDrillAudio({workbookId:'shiten-drill'})).catch(()=>null);
void import(new URL(location.pathname.includes('/src/')?'../../27_town/src/scripts/room-scene.js':'../town/scripts/room-scene.js',location.href)).then(module=>module.mountRoomScene({profile:'cafe'})).catch(()=>{/* The lesson remains available without WebGL. */});
function soundCall(method,...args){const at=performance.now();void drillAudio.then(sound=>{if(method!=='playEvent'||performance.now()-at<300)sound?.[method](...args);}).catch(()=>{});}
const townCoinModule=import(new URL(location.pathname.includes('/src/')?'../../27_town/src/scripts/gacha-state.js':'../town/scripts/gacha-state.js',location.href)).then(module=>{
  module.configureCoinNotice({workbookId:'shiten-drill',townURL:new URL(location.pathname.includes('/src/')?'../../27_town/src/':'../town/',location.href)});return module;
}).catch(()=>null);
function rewardTownCoin(correct,count){const date=new Date();townCoinModule.then(module=>module?.rewardWorkbook('shiten-drill',{correct,count},date)).catch(()=>{});}
const drillData=window.SHITEN_DRILL_DATA;
const DRILL_ITEMS=drillData.DATA,DRILL_CLASSIFY=drillData.CLASSIFY_DATA;
const $=id=>document.getElementById(id);
const escapeHtml=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function read(key,fallback){try{return JSON.parse(localStorage.getItem(key))??fallback;}catch{return fallback;}}
function save(key,value){try{localStorage.setItem(key,JSON.stringify(value));}catch{}}
const legacyAnswered=new Set(read('shiten_answered',[]));
const answeredSys2Usr=new Set(read('shiten_answered_sys2usr',[])),answeredUsr2Sys=new Set(read('shiten_answered_usr2sys',[]));
legacyAnswered.forEach(i=>(i%2===0?answeredSys2Usr:answeredUsr2Sys).add(i));
const clAnswered=new Set(read('shiten_classified',[])),clResults=read('shiten_classified_results',{});
const sessionKey='shiten-practice-state-v1',saved=read(sessionKey,{});
const modes=['classify','sys2usr','usr2sys'],modeNames={classify:'見分ける',sys2usr:'利用者へ',usr2sys:'システムへ'};
const validIndex=n=>Number.isInteger(n)&&n>=0&&n<20;
let activeListTab=modes.includes(saved.mode)?saved.mode:'classify';
let current=validIndex(saved.current)?saved.current:0;
let clCurrent=validIndex(saved.clCurrent)?saved.clCurrent:Math.max(0,DRILL_CLASSIFY.findIndex((_,i)=>!clAnswered.has(i)));
const drafts=saved.drafts&&typeof saved.drafts==='object'?saved.drafts:{};
const choices=saved.choices&&typeof saved.choices==='object'?saved.choices:{};
const positions={sys2usr:validIndex(saved.positions?.sys2usr)?saved.positions.sys2usr:activeListTab==='sys2usr'?current:0,usr2sys:validIndex(saved.positions?.usr2sys)?saved.positions.usr2sys:activeListTab==='usr2sys'?current:0};
const runs={};
for(const mode of modes){
 const run=saved.runs?.[mode];
 if(run&&Array.isArray(run.ids)&&[5,10].includes(run.ids.length)&&run.ids.every(validIndex)&&new Set(run.ids).size===run.ids.length&&Number.isInteger(run.position)&&run.position>=0&&run.position<run.ids.length){
  runs[mode]={...run,answers:run.answers&&typeof run.answers==='object'?run.answers:{},drafts:run.drafts&&typeof run.drafts==='object'?run.drafts:{},choices:run.choices&&typeof run.choices==='object'?run.choices:{}};
 }
}
const QUESTION_TITLES=['ログイン認証','必須項目入力','セッションタイムアウト','商品検索','売上レポート','ファイルアップロード','在庫更新','権限による機能表示','読み込みタイムアウト','パスワード保護','注文の二重登録防止','情報のキャッシュ表示','同時更新の競合','CSV文字化け防止','権限チェック','在庫の自動同期','決済完了の反映','返金処理','あいまい検索','障害時の問い合わせ'];
function storeSession(){save(sessionKey,{mode:activeListTab,current,clCurrent,drafts,choices,positions,runs});}
function activeRun(){const run=runs[activeListTab];return run&&!run.suspended?run:null;}
function isRunLocked(){const run=activeRun();return Boolean(run&&!run.complete);}
function currentIndex(){return activeListTab==='classify'?clCurrent:current;}
function setModeIndex(index){if(activeListTab==='classify')clCurrent=index;else{current=index;positions[activeListTab]=index;}}
function answeredHere(index=currentIndex()){
 const run=activeRun();
 return run?Object.hasOwn(run.answers,index):activeListTab==='classify'?clAnswered.has(index):writeAnsweredSet().has(index);
}
function getDraft(){const run=activeRun();return (run?run.drafts[current]:drafts[draftKey()])||'';}
function keepDraft(){drafts[draftKey()]=$('answerInput').value;const run=activeRun();if(run)run.drafts[current]=$('answerInput').value;}
function startRun(count,ids){
 soundCall('startSession');
 const order=ids||Array.from({length:20},(_,i)=>i).sort((a,b)=>{
  const rank=i=>activeListTab==='classify'?(clResults[i]==='correct'?2:clResults[i]==='wrong'?1:0):(writeAnsweredSet().has(i)?1:0);
  return rank(a)-rank(b)||a-b;
 }).slice(0,count);
 runs[activeListTab]={ids:order,position:0,answers:{},drafts:{},choices:{},complete:false,suspended:false};
 setModeIndex(order[0]);document.body.classList.add('practice-started');setListTab(activeListTab);storeSession();scrollToQuestionCard(activeListTab==='classify'?'clCard':'writeCard');
}
function updateRunUI(){
 const run=activeRun();
 $('runLabel').textContent=run?(run.complete?'今回の練習は完了しました。':modeNames[activeListTab]+' · '+run.ids.length+'問の練習中（モード固定）'):'全20題から選んで復習できます。';
 const locked=isRunLocked();
 document.querySelectorAll('[data-list-tab]').forEach(button=>{
  button.disabled=locked&&button.dataset.listTab!==activeListTab;
  button.title=button.disabled?'練習を終えるか、中断すると変更できます。':'';
 });
 $('shortPractice').disabled=locked;$('longPractice').disabled=locked;
 $('pausePractice').hidden=!locked;
 $('resumeRun').hidden=!(runs[activeListTab]?.suspended&&!runs[activeListTab].complete);
 const complete=Boolean(run?.complete);
 $('practiceResult').hidden=!complete;
 $('writeChallenge').classList.toggle('hidden',complete||activeListTab==='classify');
 $('classifyChallenge').classList.toggle('hidden',complete||activeListTab!=='classify');
 if(complete){
  const answers=Object.values(run.answers),total=run.ids.length;
  $('practiceResultTitle').textContent=total+'問の練習、おつかれさまでした。';
  $('practiceResultSummary').textContent=activeListTab==='classify'?'回答 '+answers.length+'/'+total+'問 · 正解 '+answers.filter(value=>value==='correct').length+'/'+total+'問':'解答例を確認 '+answers.length+'/'+total+'問';
 }
}
function moveQuestion(delta){
 const run=activeRun();
 if(run){
  if(delta>0&&run.position===run.ids.length-1){
   if(!run.complete&&activeListTab==='classify'&&run.ids.every(id=>Object.hasOwn(run.answers,id))){
    rewardTownCoin(run.ids.filter(id=>run.answers[id]==='correct').length,run.ids.length);
   }
   if(!run.complete)soundCall('completeSession');
   run.complete=true;updateRunUI();storeSession();focusFeedback($('practiceResultTitle'));return;
  }
  const next=run.position+delta;if(next<0||next>=run.ids.length)return;
  run.position=next;setModeIndex(run.ids[next]);
 }else{const next=currentIndex()+delta;if(!validIndex(next))return;setModeIndex(next);}
 if(activeListTab==='classify')renderClassifyQuestion();else renderWriteQuestion();
 storeSession();renderQuestionList();scrollToQuestionCard(activeListTab==='classify'?'clCard':'writeCard');
}
function writeAnsweredSet(){return activeListTab==='sys2usr'?answeredSys2Usr:answeredUsr2Sys;}
function draftKey(){return activeListTab+':'+current;}
function levelLabel(n){return ['','入門','入門','標準','応用','挑戦'][n]||'標準';}
function icon(kind){return kind==='system'?'<svg viewBox="0 0 40 40" aria-hidden="true"><rect x="5" y="7" width="30" height="21" rx="4"/><path d="M13 34h14M20 28v6M12 15h7m-7 6h15"/></svg>':'<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="12" r="6"/><path d="M8 34v-4a12 12 0 0 1 24 0v4M14 27v7m12-7v7"/></svg>';}
function caption(kind,text){return '<span class="perspective-icon">'+icon(kind)+'</span><span>'+text+'</span>';}
function setListTab(tab){
 if(tab!==activeListTab&&isRunLocked())return;
 if(activeListTab!=='classify')positions[activeListTab]=current;
 activeListTab=tab;
 if(tab!=='classify')current=positions[tab];
 const run=activeRun();if(run)setModeIndex(run.ids[run.position]);
 document.querySelectorAll('[data-list-tab]').forEach(button=>{
  const selected=button.dataset.listTab===tab;
  button.classList.toggle('active',selected);button.setAttribute('aria-selected',String(selected));button.tabIndex=selected?0:-1;
 });
 $('writeChallenge').classList.toggle('hidden',tab==='classify');
 $('classifyChallenge').classList.toggle('hidden',tab!=='classify');
 $('listModeLabel').textContent=modeNames[tab];
 if(tab==='classify')renderClassifyQuestion();else renderWriteQuestion();
 renderQuestionList();updateProgress();updateRunUI();
}
function progressHeader(card,index,total,id){
 const run=activeRun();const position=run?run.position:index;
 if(run)total=run.ids.length;
 document.querySelector('#'+card+' .cl-mini-label').textContent=QUESTION_TITLES[index];
 $(id).innerHTML='<span class="progress-current">'+String(position+1).padStart(2,'0')+'</span><span class="progress-slash">/</span><span>'+total+'</span>';
}
function updatePreviews(prefix,index,total,ready){
 const run=activeRun();if(run){index=run.position;total=run.ids.length;}
 const prev=$(prefix+'PrevPreview'),next=$(prefix+'NextPreview');
 prev.hidden=index===0;next.hidden=!run&&index===total-1;
 next.querySelector('.side-q-label').textContent=run&&index===total-1?'結果を見る →':'次の問題 →';
 prev.classList.remove('is-empty');next.classList.remove('is-empty');
 $(prefix+'PrevPreviewNum').textContent='';$(prefix+'NextPreviewNum').textContent='';
 next.classList.toggle('awaiting-answer',!ready);
}
function updateCompleteNavs(){
 $('classifyCompleteNav').hidden=!(activeListTab==='classify'&&clAnswered.size>=20);
 $('writeCompleteNav').hidden=!(activeListTab!=='classify'&&writeAnsweredSet().size>=20);
 $('toUsr2SysFromSys2Usr').hidden=activeListTab!=='sys2usr';
 $('toClassifyFromUsr2Sys').hidden=activeListTab!=='usr2sys';
}
function renderWriteQuestion(){
 dispatchEvent(new CustomEvent('workbook:room-question'));
 const item=DRILL_ITEMS[current],toUser=activeListTab==='sys2usr',input=$('answerInput');
 $('qtag').innerHTML=caption(toUser?'system':'user',toUser?'システム目線':'利用者目線');
 $('writePrompt').innerHTML=caption(toUser?'user':'system',toUser?'利用者目線で書くなら？':'システム目線で書くなら？');
 $('given').textContent=toUser?item.sys:item.usr;
 $('writeCard').dataset.target=toUser?'user':'system';
 $('writePremise').textContent=item.context;
 document.querySelector('.task-premise').open=false;
 input.value=getDraft();
 const revealed=answeredHere();
 $('answerBox').classList.toggle('open',revealed);
 document.querySelector('#answerBox details').open=false;
 if(revealed)renderWriteAnswer();
 progressHeader('writeCard',current,20,'wrProgressDots');updatePreviews('wr',current,20,revealed);updateCompleteNavs();animateCard('writeCard');
}
function renderWriteAnswer(){
 const item=DRILL_ITEMS[current];
 $('modelAnswer').textContent=activeListTab==='sys2usr'?item.usr:item.sys;
 $('tip').textContent=item.tip;
 const text=$('answerInput').value.trim();
 $('yourWrite').hidden=!text;$('yourWriteText').textContent=text;
}
function markWriteAnswered(){
 if(activeRun()?!Object.hasOwn(activeRun().answers,current):!writeAnsweredSet().has(current))soundCall('playEvent','answer.accepted');
 writeAnsweredSet().add(current);
 save(activeListTab==='sys2usr'?'shiten_answered_sys2usr':'shiten_answered_usr2sys',[...writeAnsweredSet()]);
 keepDraft();const run=activeRun();if(run)run.answers[current]='checked';storeSession();renderWriteAnswer();
 $('answerBox').classList.add('open');focusFeedback($('answerBox'));
 updatePreviews('wr',current,20,true);updateProgress();renderQuestionList();updateCompleteNavs();
}
function renderClassifyQuestion(){
 dispatchEvent(new CustomEvent('workbook:room-question'));
 $('classifyPrompt').innerHTML=caption('system','利用者目線の説明に混ざった、内部処理はどれ？');
 const meta=DRILL_CLASSIFY[clCurrent],list=$('clSentences');list.innerHTML='';
 meta.bad.forEach((text,i)=>{
  const button=document.createElement('button');button.type='button';button.className='cl-sentence';button.dataset.index=i;
  button.innerHTML='<span class="sentence-num">'+String.fromCharCode(65+i)+'</span><span>'+escapeHtml(text)+'</span><span class="sentence-mark" aria-hidden="true">→</span>';
  button.onclick=()=>answerClassify(i);list.append(button);
 });
 $('clExplain').classList.remove('open');$('classifyWhy').open=false;$('clAnswerStatus').hidden=true;
 if(answeredHere())showClassifyResult(activeRun()?.choices[clCurrent]??choices[clCurrent],false);
 progressHeader('clCard',clCurrent,20,'clProgressDots');updatePreviews('cl',clCurrent,20,answeredHere());updateCompleteNavs();animateCard('clCard');
}
function showClassifyResult(chosen,focus=true){
 const meta=DRILL_CLASSIFY[clCurrent],correct=(activeRun()?.answers[clCurrent]??clResults[clCurrent])==='correct';
 const known=Number.isInteger(chosen)&&chosen>=0&&chosen<3;
 document.querySelectorAll('.cl-sentence').forEach((button,i)=>{
  button.classList.toggle('correct',i===meta.wrong);button.classList.toggle('wrong',!correct&&known&&i===chosen);
  button.classList.toggle('selected',known&&i===chosen);
  button.setAttribute('aria-pressed',String(known&&i===chosen));
  button.querySelector('.sentence-mark').innerHTML=icon(i===meta.wrong?'system':'user')+'<span>'+(i===meta.wrong?'システム':known&&i===chosen?'あなたの選択':'利用者')+'</span>';
 });
 const status=$('clAnswerStatus');
 status.hidden=false;status.className='cl-answer-status '+(correct?'correct':'wrong');
 const symbol=correct?'<circle cx="20" cy="20" r="13"/>':'<path d="m10 10 20 20m0-20L10 30"/>';
 status.innerHTML='<i class="shiten-outcome-icon" aria-hidden="true"><svg viewBox="0 0 40 40">'+symbol+'</svg></i><div><strong>'+(correct?'正解！':'不正解。もう一歩！')+'</strong><span>'+escapeHtml(meta.reason)+'</span></div>';
 $('chosenSentence').hidden=correct||!known;
 $('chosenSentence').textContent=known?'あなたが選んだ文章：'+meta.bad[chosen]:'';
 $('clBefore').textContent=meta.bad[meta.wrong];$('clAfter').textContent=meta.fixed;
 $('clExplainText').textContent=meta.explain;
 $('clExplain').classList.add('open');$('clBeforeAfter').classList.add('open');
 if(focus)focusFeedback(status);
}
function answerClassify(chosen){
 const previousChoice=activeRun()?activeRun().choices[clCurrent]:choices[clCurrent];
 document.body.classList.add('practice-started');
 const meta=DRILL_CLASSIFY[clCurrent];
 if(previousChoice!==chosen)soundCall('playEvent',chosen===meta.wrong?'answer.correct':'answer.incorrect');
 choices[clCurrent]=chosen;clResults[clCurrent]=chosen===meta.wrong?'correct':'wrong';clAnswered.add(clCurrent);
 const run=activeRun();if(run){run.answers[clCurrent]=clResults[clCurrent];run.choices[clCurrent]=chosen;}
 save('shiten_classified_results',clResults);save('shiten_classified',[...clAnswered]);storeSession();
 showClassifyResult(chosen);updatePreviews('cl',clCurrent,20,true);updateProgress();renderQuestionList();updateCompleteNavs();
}
function focusFeedback(node){node.tabIndex=-1;node.focus({preventScroll:true});node.scrollIntoView({block:'nearest',behavior:'auto'});}
function updateProgress(){
 const done=Object.values(clResults).filter(v=>v==='correct').length+answeredSys2Usr.size+answeredUsr2Sys.size;
 $('sidebarSolved').textContent=done;$('sidebarTotal').textContent=60;$('sidebarStatus').textContent=done===0?'未着手':done===60?'完了':'進行中';
 $('overallFill').style.width=done/60*100+'%';$('overallProgress').setAttribute('aria-valuenow',String(done));
 const counts={classify:Object.values(clResults).filter(v=>v==='correct').length,sys2usr:answeredSys2Usr.size,usr2sys:answeredUsr2Sys.size};
 document.querySelectorAll('[data-list-tab]').forEach(button=>{
  const mode=button.dataset.listTab;
  button.innerHTML='<span>'+modeNames[mode]+'</span><span class="mode-count">'+counts[mode]+'/20</span>';
  button.setAttribute('aria-label',modeNames[mode]+'、'+(mode==='classify'?'正解':'確認済み')+counts[mode]+'/20');
 });
 $('listModeLabel').textContent=modeNames[activeListTab]+' '+counts[activeListTab]+'/20';
}
function renderQuestionList(){
 $('allList').innerHTML='';
 DRILL_ITEMS.forEach((item,i)=>{
  const state=activeListTab==='classify'?(clResults[i]==='correct'?'ok':clResults[i]==='wrong'?'review':'unanswered'):(writeAnsweredSet().has(i)?'ok':'unanswered');
  const label=state==='ok'?(activeListTab==='classify'?'正解':'確認済み'):state==='review'?'要復習':'未回答';
  const button=document.createElement('button');button.type='button';button.className='review-card status-'+state;
  button.setAttribute('aria-current',String(i===(activeListTab==='classify'?clCurrent:current)));
  button.innerHTML='<div class="review-card-header"><span class="review-badge">Q'+String(i+1).padStart(2,'0')+'</span><span class="level-badge lv'+item.level+'">'+levelLabel(item.level)+'</span></div><div class="review-title">'+QUESTION_TITLES[i]+'</div><span class="review-state '+state+'">'+label+'</span>';
  button.onclick=()=>selectQuestionFromMap(i);$('allList').append(button);
 });
}
function selectQuestionFromMap(index){
 document.body.classList.add('practice-started');
 const run=activeRun();if(run)run.suspended=true;
 setModeIndex(index);if(activeListTab==='classify')renderClassifyQuestion();else renderWriteQuestion();
 storeSession();renderQuestionList();updateRunUI();scrollToQuestionCard(activeListTab==='classify'?'clCard':'writeCard');
}
function scrollToQuestionCard(id){requestAnimationFrame(()=>{$(id).scrollIntoView({block:'start',behavior:'auto'});});}
function animateCard(id){const card=$(id);card.classList.remove('perspective-enter');void card.offsetWidth;card.classList.add('perspective-enter');}
function switchTabAndScroll(tab){if(tab===activeListTab||isRunLocked())return;document.body.classList.add('practice-started');setListTab(tab);storeSession();requestAnimationFrame(()=>document.querySelector('.mode-switch').scrollIntoView({block:'nearest',behavior:'auto'}));}
$('answerInput').oninput=()=>{keepDraft();storeSession();if($('answerBox').classList.contains('open'))renderWriteAnswer();};
$('checkBtn').onclick=markWriteAnswered;
$('wrPrevPreview').onclick=()=>moveQuestion(-1);$('wrNextPreview').onclick=()=>moveQuestion(1);
$('clPrevPreview').onclick=()=>moveQuestion(-1);$('clNextPreview').onclick=()=>moveQuestion(1);
$('shortPractice').onclick=()=>startRun(5);$('longPractice').onclick=()=>startRun(10);
$('repeatPractice').onclick=()=>{const ids=[...activeRun().ids];startRun(ids.length,ids);};
$('resumeRun').onclick=()=>{runs[activeListTab].suspended=false;setListTab(activeListTab);storeSession();scrollToQuestionCard(activeListTab==='classify'?'clCard':'writeCard');};
$('pausePractice').onclick=()=>{const run=activeRun();if(!run||run.complete)return;run.suspended=true;setListTab(activeListTab);storeSession();$('resumeRun').focus({preventScroll:true});};
document.querySelectorAll('[data-list-tab]').forEach(button=>{
 button.onclick=()=>switchTabAndScroll(button.dataset.listTab);
 button.onkeydown=event=>{
  const index=modes.indexOf(button.dataset.listTab);
  if(isRunLocked())return;
  const next=event.key==='ArrowRight'?(index+1)%3:event.key==='ArrowLeft'?(index+2)%3:event.key==='Home'?0:event.key==='End'?2:null;
  if(next===null)return;event.preventDefault();switchTabAndScroll(modes[next]);document.querySelector('[data-list-tab="'+modes[next]+'"]').focus({preventScroll:true});
 };
});
$('toSys2UsrFromClassify').onclick=()=>switchTabAndScroll('sys2usr');$('toUsr2SysFromSys2Usr').onclick=()=>switchTabAndScroll('usr2sys');$('toClassifyFromUsr2Sys').onclick=()=>switchTabAndScroll('classify');
setListTab(activeListTab);
