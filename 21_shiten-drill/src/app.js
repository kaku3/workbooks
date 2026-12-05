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
const QUESTION_TITLES=['ログイン認証','必須項目入力','セッションタイムアウト','商品検索','売上レポート','ファイルアップロード','在庫更新','権限による機能表示','読み込みタイムアウト','パスワード保護','注文の二重登録防止','情報のキャッシュ表示','同時更新の競合','CSV文字化け防止','権限チェック','在庫の自動同期','決済完了の反映','返金処理','あいまい検索','障害時の問い合わせ'];
function storeSession(){save(sessionKey,{mode:activeListTab,current,clCurrent,drafts,choices});}
function writeAnsweredSet(){return activeListTab==='sys2usr'?answeredSys2Usr:answeredUsr2Sys;}
function draftKey(){return activeListTab+':'+current;}
function levelLabel(n){return ['','入門','入門','標準','応用','挑戦'][n]||'標準';}
function icon(kind){return kind==='system'?'<svg viewBox="0 0 40 40" aria-hidden="true"><rect x="5" y="7" width="30" height="21" rx="4"/><path d="M13 34h14M20 28v6M12 15h7m-7 6h15"/></svg>':'<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="12" r="6"/><path d="M8 34v-4a12 12 0 0 1 24 0v4M14 27v7m12-7v7"/></svg>';}
function caption(kind,text){return '<span class="perspective-icon">'+icon(kind)+'</span><span>'+text+'</span>';}
function setListTab(tab){
 activeListTab=tab;
 document.querySelectorAll('[data-list-tab]').forEach(button=>{
  const selected=button.dataset.listTab===tab;
  button.classList.toggle('active',selected);button.setAttribute('aria-selected',String(selected));button.tabIndex=selected?0:-1;
 });
 $('writeChallenge').classList.toggle('hidden',tab==='classify');
 $('classifyChallenge').classList.toggle('hidden',tab!=='classify');
 $('listModeLabel').textContent=modeNames[tab];
 if(tab==='classify')renderClassifyQuestion();else renderWriteQuestion();
 renderQuestionList();updateProgress();
}
function progressHeader(card,index,total,id){
 document.querySelector('#'+card+' .cl-mini-label').textContent=QUESTION_TITLES[index];
 $(id).innerHTML='<span class="progress-current">'+String(index+1).padStart(2,'0')+'</span><span class="progress-slash">/</span><span>'+total+'</span>';
}
function updatePreviews(prefix,index,total,ready){
 const prev=$(prefix+'PrevPreview'),next=$(prefix+'NextPreview');
 prev.hidden=index===0;next.hidden=index===total-1;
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
 const item=DRILL_ITEMS[current],toUser=activeListTab==='sys2usr',input=$('answerInput');
 $('qtag').innerHTML=caption(toUser?'system':'user',toUser?'システムの説明':'利用者の説明');
 $('writePrompt').innerHTML=caption(toUser?'user':'system',toUser?'利用者に伝えるなら？':'システムの処理として書くなら？');
 $('given').textContent=toUser?item.sys:item.usr;
 $('writeCard').dataset.target=toUser?'user':'system';
 $('writePremise').textContent=item.context;
 document.querySelector('.task-premise').open=false;
 input.value=typeof drafts[draftKey()]==='string'?drafts[draftKey()]:'';
 const revealed=writeAnsweredSet().has(current);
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
 writeAnsweredSet().add(current);
 save(activeListTab==='sys2usr'?'shiten_answered_sys2usr':'shiten_answered_usr2sys',[...writeAnsweredSet()]);
 drafts[draftKey()]=$('answerInput').value;storeSession();renderWriteAnswer();
 $('answerBox').classList.add('open');focusFeedback($('answerBox'));
 updatePreviews('wr',current,20,true);updateProgress();renderQuestionList();updateCompleteNavs();
}
function renderClassifyQuestion(){
 $('classifyPrompt').innerHTML=caption('system','利用者の説明に混ざった、内部処理はどれ？');
 const meta=DRILL_CLASSIFY[clCurrent],list=$('clSentences');list.innerHTML='';
 meta.bad.forEach((text,i)=>{
  const button=document.createElement('button');button.type='button';button.className='cl-sentence';button.dataset.index=i;
  button.innerHTML='<span class="sentence-num">'+String.fromCharCode(65+i)+'</span><span>'+escapeHtml(text)+'</span><span class="sentence-mark" aria-hidden="true">→</span>';
  button.onclick=()=>answerClassify(i);list.append(button);
 });
 $('clExplain').classList.remove('open');$('classifyWhy').open=false;$('clAnswerStatus').hidden=true;
 if(clAnswered.has(clCurrent))showClassifyResult(choices[clCurrent],false);
 progressHeader('clCard',clCurrent,20,'clProgressDots');updatePreviews('cl',clCurrent,20,clAnswered.has(clCurrent));updateCompleteNavs();animateCard('clCard');
}
function showClassifyResult(chosen,focus=true){
 const meta=DRILL_CLASSIFY[clCurrent],correct=clResults[clCurrent]==='correct';
 const known=Number.isInteger(chosen)&&chosen>=0&&chosen<3;
 document.querySelectorAll('.cl-sentence').forEach((button,i)=>{
  button.classList.toggle('correct',i===meta.wrong);button.classList.toggle('wrong',!correct&&known&&i===chosen);
  button.classList.toggle('selected',known&&i===chosen);
  button.setAttribute('aria-pressed',String(known&&i===chosen));
  button.querySelector('.sentence-mark').innerHTML=icon(i===meta.wrong?'system':'user')+'<span>'+(i===meta.wrong?'内部処理':known&&i===chosen?'選択':'利用者')+'</span>';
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
 document.body.classList.add('practice-started');
 const meta=DRILL_CLASSIFY[clCurrent];
 choices[clCurrent]=chosen;clResults[clCurrent]=chosen===meta.wrong?'correct':'wrong';clAnswered.add(clCurrent);
 save('shiten_classified_results',clResults);save('shiten_classified',[...clAnswered]);storeSession();
 showClassifyResult(chosen);updatePreviews('cl',clCurrent,20,true);updateProgress();renderQuestionList();updateCompleteNavs();
}
function focusFeedback(node){node.tabIndex=-1;node.focus({preventScroll:true});node.scrollIntoView({block:'nearest',behavior:'auto'});}
function updateProgress(){
 const done=Object.values(clResults).filter(v=>v==='correct').length+answeredSys2Usr.size+answeredUsr2Sys.size;
 $('sidebarSolved').textContent=done;$('sidebarTotal').textContent=60;$('sidebarStatus').textContent=done===0?'未着手':done===60?'完了':'進行中';
 $('overallFill').style.width=done/60*100+'%';$('overallProgress').setAttribute('aria-valuenow',String(done));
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
 if(activeListTab==='classify'){clCurrent=index;renderClassifyQuestion();}else{current=index;renderWriteQuestion();}
 storeSession();renderQuestionList();scrollToQuestionCard(activeListTab==='classify'?'clCard':'writeCard');
}
function scrollToQuestionCard(id){requestAnimationFrame(()=>{$(id).scrollIntoView({block:'start',behavior:'auto'});});}
function animateCard(id){const card=$(id);card.classList.remove('perspective-enter');void card.offsetWidth;card.classList.add('perspective-enter');}
function goWriteQuestion(index){if(!validIndex(index))return;current=index;renderWriteQuestion();storeSession();renderQuestionList();scrollToQuestionCard('writeCard');}
function goClassifyQuestion(index){if(!validIndex(index))return;clCurrent=index;renderClassifyQuestion();storeSession();renderQuestionList();scrollToQuestionCard('clCard');}
function switchTabAndScroll(tab){document.body.classList.add('practice-started');setListTab(tab);storeSession();scrollToQuestionCard(tab==='classify'?'clCard':'writeCard');}
$('answerInput').oninput=()=>{drafts[draftKey()]=$('answerInput').value;storeSession();if($('answerBox').classList.contains('open'))renderWriteAnswer();};
$('checkBtn').onclick=markWriteAnswered;
$('wrPrevPreview').onclick=()=>goWriteQuestion(current-1);$('wrNextPreview').onclick=()=>goWriteQuestion(current+1);
$('clPrevPreview').onclick=()=>goClassifyQuestion(clCurrent-1);$('clNextPreview').onclick=()=>goClassifyQuestion(clCurrent+1);
document.querySelectorAll('[data-list-tab]').forEach(button=>{
 button.onclick=()=>switchTabAndScroll(button.dataset.listTab);
 button.onkeydown=event=>{
  const index=modes.indexOf(button.dataset.listTab);
  const next=event.key==='ArrowRight'?(index+1)%3:event.key==='ArrowLeft'?(index+2)%3:event.key==='Home'?0:event.key==='End'?2:null;
  if(next===null)return;event.preventDefault();switchTabAndScroll(modes[next]);document.querySelector('[data-list-tab="'+modes[next]+'"]').focus({preventScroll:true});
 };
});
$('toSys2UsrFromClassify').onclick=()=>switchTabAndScroll('sys2usr');$('toUsr2SysFromSys2Usr').onclick=()=>switchTabAndScroll('usr2sys');$('toClassifyFromUsr2Sys').onclick=()=>switchTabAndScroll('classify');
setListTab(activeListTab);
