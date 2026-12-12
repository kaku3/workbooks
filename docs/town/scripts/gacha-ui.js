import {audioManager} from './audio/audio-manager.js';
import {PRIZE_CATEGORIES,RARITIES} from './prize-catalog.js';
import {prizeIcon} from './prize-icons.js';
import {GACHA_KEY,PRIZES,REWARD_WORKBOOKS,localDay,workbookRewardInfo,readGacha,transactGacha} from './gacha-state.js';

export function createGacha(ui,shops,goTo,contentURL){
  const dialog=document.createElement('dialog');dialog.id='gacha';dialog.dataset.noPan='true';
  dialog.setAttribute('aria-labelledby','gacha-title');
  dialog.innerHTML='<div class="gacha-topbar"><div class="gacha-head"><div><small>WORKBOOKS TOWN / 駅前</small><h2 id="gacha-title">まちのカプセルガチャ</h2></div><button type="button" aria-label="街へ戻る">×</button></div><div class="gacha-tabs"><button type="button" data-tab="draw">ガチャ</button><button type="button" data-tab="collection">図鑑</button><button type="button" data-tab="history">履歴</button></div></div><div class="gacha-layout"><div class="gacha-viewport"><div class="gacha-stage" aria-label="カプセルガチャの3D演出"><p class="gacha-stage-loading">駅前のガチャをのぞいています……</p></div><div class="gacha-balance"></div><div class="gacha-speech"><p class="gacha-line" role="status"></p></div></div><div class="gacha-paper"><div class="gacha-content"></div><p class="gacha-error" role="alert"></p></div></div>';
  document.body.append(dialog);
  new ResizeObserver(entries=>dialog.style.setProperty('--gacha-bar-height',entries[0].contentRect.height+'px')).observe(dialog.querySelector('.gacha-topbar'));
  const coin=document.querySelector('#town-coins'),balance=dialog.querySelector('.gacha-balance'),line=dialog.querySelector('.gacha-line'),body=dialog.querySelector('.gacha-content'),error=dialog.querySelector('.gacha-error');
  const paper=dialog.querySelector('.gacha-paper'),stageHost=dialog.querySelector('.gacha-stage'),layout=dialog.querySelector('.gacha-layout'),viewport=dialog.querySelector('.gacha-viewport');
  const panelCount=document.createElement('strong');panelCount.id='gacha-coin-count';panelCount.textContent='—';
  balance.append(coin.querySelector('svg').cloneNode(true),panelCount);
  const coinUnit=document.createElement('span');coinUnit.className='sr-only';coinUnit.textContent='枚';balance.append(coinUnit);balance.setAttribute('role','img');
  let state=null,tab='draw',busy=false,result=null,opening=false,presentation=null,stage=null,stagePromise=null,session=0,selectedId=null,category='all',historyFilter='all',historyLimit=30;
  async function ensureStage(){
    if(!presentation?.model){stageHost.hidden=true;layout.classList.add('without-stage');return null;}
    if(!stagePromise)stagePromise=import('./gacha-stage.js').then(({createGachaStage})=>{
      stage=createGachaStage(stageHost);stageHost.querySelector('.gacha-stage-loading')?.remove();layout.classList.remove('without-stage');
      if(dialog.open&&tab!=='history')stage.setVisible(true);return stage;
    }).catch(()=>{stageHost.hidden=true;layout.classList.add('without-stage');return null;});
    return stagePromise;
  }
  const selectedDetail=element('section','collection-selected');selectedDetail.setAttribute('aria-label','選択中のモデル');selectedDetail.hidden=true;viewport.append(selectedDetail);
  const subscribers=new Set();
  function accept(value){
    state=value;
    ui.refreshCoinRewards(state);
    coin.querySelector('#town-coin-count').textContent=String(state.coins);
    coin.setAttribute('aria-label',`コイン残高 ${state.coins}枚。ガチャを開く`);
    panelCount.textContent=String(state.coins);
    balance.setAttribute('aria-label',`コイン ${state.coins}枚`);
    for(const fn of subscribers)fn(state);render();
  }
  function report(reason){error.textContent=reason?.message||'保存できませんでした。もう一度お試しください。';}
  async function refresh(){try{const value=await transactGacha({type:'visit'});accept(value.state);error.textContent='';}catch(e){report(e);}}
  function button(text,fn,parent=body){const node=document.createElement('button');node.type='button';node.textContent=text;node.onclick=fn;parent.append(node);return node;}
  function paragraph(text,parent=body){const node=document.createElement('p');node.textContent=text;parent.append(node);return node;}
  function see(prize,parent=body){
    if(prize.category==='vehicles'){
      if(presentation?.visitVehicle)button('走る姿を見る',()=>{dialog.close();presentation.visitVehicle(prize.id);},parent);
      return;
    }
    if(prize.shop!==undefined)button('見に行く',()=>{dialog.close();goTo(prize.shop,prize.position);},parent);
  }
  function categoryName(id){return PRIZE_CATEGORIES.find(category=>category.id===id)?.name||'街の風景';}
  function catalogNumber(id){return String(PRIZES.findIndex(prize=>prize.id===id)+1).padStart(2,'0');}
  function element(tag,className,text){const node=document.createElement(tag);node.className=className;if(text!==undefined)node.textContent=text;return node;}
  function rarityBadge(prize){const badge=element('span','prize-rarity',prize.rarity);badge.dataset.rarity=prize.rarity;badge.setAttribute('aria-label',`レアリティ ${prize.rarity}`);return badge;}
  function renderCollection(){
    const available=PRIZES.filter(prize=>category==='all'||prize.category===category);
    if(!selectedId||!state.owned[selectedId])selectedId=available.find(prize=>state.owned[prize.id])?.id??null;
    showCollectionModel();
    const collected=PRIZES.filter(prize=>state.owned[prize.id]).length;
    const header=element('div','collection-header');
    const title=element('div','collection-title');title.append(element('small','','TOWN MINIATURES'),element('h3','','まちの図鑑'));
    const count=element('p','collection-count');count.append(element('strong','',String(collected)),document.createTextNode(` / ${PRIZES.length}`));header.append(title,count);
    const progress=document.createElement('progress');progress.max=PRIZES.length;progress.value=collected;progress.setAttribute('aria-label',`入手済み ${collected} / ${PRIZES.length}種類`);header.append(progress);
    header.append(element('p','collection-message',collected===PRIZES.length?'コンプリート！ 街のかけらが、すべてそろいました。':'小さな出会いを、ひとつずつ。カードを選ぶと3Dで眺められます。'));
    const filters=element('div','collection-filters');filters.setAttribute('aria-label','景品の種類');
    for(const group of PRIZE_CATEGORIES){
      const all=PRIZES.filter(prize=>group.id==='all'||prize.category===group.id),count=all.filter(prize=>state.owned[prize.id]).length;
      const filter=button(`${group.name} ${count}/${all.length}`,()=>{category=group.id;selectedId=null;paper.scrollTop=0;render();},filters);filter.dataset.category=group.id;filter.setAttribute('aria-pressed',String(category===group.id));
    }
    header.append(filters);
    body.append(header);
    const selected=PRIZES.find(prize=>prize.id===selectedId);
    if(selected){
      selectedDetail.hidden=false;
      const heading=element('div','collection-selected-heading'),title=element('div','');
      title.append(element('small','',`NO. ${catalogNumber(selected.id)} / ${categoryName(selected.category)}`),element('h3','',selected.name));
      title.prepend(rarityBadge(selected));
      const actions=element('div','collection-selected-actions');see(selected,actions);heading.append(title,actions);
      selectedDetail.append(heading,element('p','',selected.description));
      selectedDetail.append(element('p','collection-place',`${selected.place} · 所持 ${state.owned[selected.id]}個`));
    }
    const matches=element('p','collection-matches');matches.setAttribute('role','status');
    const grid=element('div','gacha-grid collection-grid');body.append(matches,grid);
    const empty=element('p','gacha-empty','該当するモデルがありません。条件を変えてみてください。');body.append(empty);
    function populate(){
      grid.replaceChildren();const shown=available;
      matches.textContent=`${shown.length}種類を表示`;empty.hidden=shown.length>0;
      for(const prize of shown){
        const owned=state.owned[prize.id]||0,card=element('article','gacha-card collection-card');card.dataset.prizeId=prize.id;card.classList.toggle('is-selected',selectedId===prize.id);card.classList.toggle('is-locked',!owned);
        const tile=document.createElement('button');tile.type='button';tile.className='collection-tile';tile.disabled=!owned;tile.setAttribute('aria-pressed',String(selectedId===prize.id));
        tile.setAttribute('aria-label',owned?`${prize.name}、所持 ${owned}個。モデルを見る`:`番号 ${catalogNumber(prize.id)}、未入手`);
        const image=owned?prizeIcon(prize):element('span','collection-question','？');image.setAttribute('aria-hidden','true');
        tile.append(element('small','collection-number',`NO. ${catalogNumber(prize.id)}`),image,element('strong','collection-name',owned?prize.name:'未入手'),element('span','collection-owned',owned?`× ${owned}`:''));
        tile.prepend(rarityBadge(prize));
        tile.onclick=()=>{const scroll=paper.scrollTop;selectedId=prize.id;render();paper.scrollTop=scroll;};
        card.append(tile);grid.append(card);
      }
    }
    populate();
  }
  function renderHistory(){
    const total=state.history.length,first=state.history.filter(entry=>entry.first).length;
    const header=element('div','history-header');header.append(element('small','','YOUR CAPSULE LOG'),element('h3','','ガチャの履歴'));
    const stats=element('div','history-stats');
    for(const [name,count] of [['回した回数',total],['初入手',first],['ダブり',total-first]]){const item=element('div','');item.append(element('strong','',String(count)),element('span','',name));stats.append(item);}header.append(stats);
    const filters=element('div','history-filters');
    for(const [id,name] of [['all','すべて'],['first','初入手'],['duplicate','ダブり']]){const filter=button(name,()=>{historyFilter=id;historyLimit=30;paper.scrollTop=0;render();},filters);filter.dataset.historyFilter=id;filter.setAttribute('aria-pressed',String(historyFilter===id));}
    header.append(filters);body.append(header);
    const records=state.history.map((entry,index)=>({entry,number:total-index})).filter(({entry})=>historyFilter==='all'||(historyFilter==='first'?entry.first:!entry.first));
    if(!records.length){body.append(element('div','gacha-empty',total?'この条件の履歴はまだありません。':'まだガチャを回していません。最初のカプセルとの出会いを、ここに残します。'));return;}
    let previousDay=null,list=null;
    for(const {entry,number} of records.slice(0,historyLimit)){
      const date=new Date(entry.at),valid=Number.isFinite(date.getTime()),day=valid?date.toLocaleDateString('ja-JP'):'日時不明';
      if(day!==previousDay){const group=element('section','history-day');group.append(element('h4','',valid?date.toLocaleDateString('ja-JP',{year:'numeric',month:'long',day:'numeric',weekday:'short'}):day));list=element('ol','history-list');group.append(list);body.append(group);previousDay=day;}
      const prize=PRIZES.find(prize=>prize.id===entry.id),row=element('li','history-entry');
      const icon=element('div','history-miniature');if(prize)icon.append(prizeIcon(prize));row.append(icon);
      const content=element('div','history-copy'),top=element('div','history-entry-head');
      const name=button(prize?.name||entry.id,()=>{if(!prize)return;selectedId=prize.id;category='all';tab='collection';paper.scrollTop=0;render();},top);name.className='history-model-link';name.disabled=!prize;
      top.append(element('span','history-kind'+(entry.first?' is-new':''),entry.first?'初入手':'ダブり'));content.append(top);
      if(prize)top.prepend(rarityBadge(prize));
      const meta=element('p','history-meta');const time=document.createElement('time');if(valid)time.dateTime=entry.at;time.textContent=valid?date.toLocaleTimeString('ja-JP',{hour:'2-digit',minute:'2-digit',hour12:false}):'—';
      meta.append(time,document.createTextNode(` · 所持 ${entry.count??'—'}個 · #${String(number).padStart(3,'0')}`));content.append(meta);row.append(content);list.append(row);
    }
    if(records.length>historyLimit){const more=button(`さらに表示（残り ${records.length-historyLimit}回）`,()=>{const scroll=paper.scrollTop;historyLimit+=30;render();paper.scrollTop=scroll;});more.className='history-more';}
    paragraph('このブラウザで回した記録を、新しい順に表示しています。');
  }
  async function showCollectionModel(){
    const id=selectedId,view=await ensureStage();
    if(!view||!dialog.open||tab!=='collection'||id!==selectedId)return;
    if(view.snapshot().phase==='collection'&&view.snapshot().previewId===id)return;
    const prize=PRIZES.find(prize=>prize.id===id);
    try{view.preview(prize?presentation.model(id):null,{id,name:prize?.name||''});}
    catch(reason){report(reason);}
  }
  function render(){
    body.replaceChildren();selectedDetail.replaceChildren();selectedDetail.hidden=true;
    dialog.querySelectorAll('[data-tab]').forEach(node=>{node.setAttribute('aria-pressed',String(node.dataset.tab===tab));node.disabled=busy;});
    layout.classList.toggle('is-list',tab==='history');
    layout.classList.toggle('is-collection',tab==='collection');
    if(stage){stage.setVisible(dialog.open&&tab!=='history');if(tab==='draw'&&stage.snapshot().phase==='collection'){if(result)stage.showResult(presentation.model(result.id),result);else stage.reset();}}
    if(!state){paragraph('保存データを利用できません。');return;}
    if(tab==='collection'){renderCollection();}
    else if(tab==='history'){renderHistory();}
    else{
      if(result){const prize=PRIZES.find(p=>p.id===result.id);const heading=document.createElement('h3');heading.className='gacha-result-name';heading.textContent=prize.name;body.append(rarityBadge(prize),heading);paragraph(`${result.first?'初入手！':'これ、持ってるやつだ……'}　所持数 ${state.owned[result.id]}`);
        if(result.first)paragraph(prize.added?(prize.category==='vehicles'?`${prize.name}が、街の近くから車道へ合流します。`:`${prize.place}に、${prize.name}が増えました。`):'図鑑に登録しました。');
      }
      const draw=button('３枚で回す',async()=>{
        if(busy||opening)return;busy=true;result=null;const drawSession=session;render();error.textContent='';
        try{
          const view=await ensureStage();
          const value=await transactGacha({type:'draw'});accept(value.state);line.textContent='';
          if(drawSession===session&&dialog.open)audioManager.effect('coin_insert');
          if(drawSession!==session||!dialog.open)return;
          if(view){try{await view.play(presentation.model(value.result.id),value.result);}catch{view.finish();stageHost.hidden=true;layout.classList.add('without-stage');}}
          if(drawSession===session&&dialog.open){result=value.result;if(!view)audioManager.effect(value.result.rarity==='N'?'item_get':'rare_get');}
        }
        catch(e){report(e);try{const latest=readGacha(localStorage);if(latest)accept(latest);}catch{/* Keep the last confirmed balance. */}}
        finally{busy=false;render();}
      });draw.disabled=busy||opening||state.coins<3;draw.className='gacha-draw';
      const rates=document.createElement('details');rates.className='gacha-rates';
      const summary=element('summary','','排出率');rates.append(summary);
      for(const rarity of RARITIES){const row=element('p','');row.append(rarityBadge({rarity:rarity.id}),document.createTextNode(` ${(rarity.rate*100).toFixed(0)}%（${PRIZES.filter(prize=>prize.rarity===rarity.id).length}種類）`));rates.append(row);}
      paragraph('同じレアリティ内は等確率。初回のみ「工事中の一角」が確定で出ます。',rates);body.append(rates);
      if(busy){paragraph('ハンドルを回すと、どれかひとつ出てきます。');return;}
      if(state.coins<3)paragraph(`あと${3-state.coins}枚。教材の練習や章のクリアでコインがもらえます。`);
      const heading=document.createElement('h3');heading.className='gacha-workbooks-title';heading.textContent='コインがもらえるドリル';body.append(heading);
      const list=document.createElement('ul');list.className='gacha-workbooks';list.setAttribute('aria-label','コイン対応教材');body.append(list);
      for(const id of REWARD_WORKBOOKS){const item=shops.flatMap(s=>s.items).find(item=>item.href?.replace(/\/$/,'')===id);if(!item)continue;
        const row=document.createElement('li');row.className='gacha-workbook-row';list.append(row);
        const link=document.createElement('a');link.textContent=item.title;link.href=contentURL(`${item.href.replace(/\/$/,'')}/`);link.dataset.workbookId=id;link.className='gacha-workbook';
        const info=workbookRewardInfo(state,id);
        const status=document.createElement('span');status.className='gacha-reward-status';status.textContent=info.status;link.classList.toggle('is-received',info.received);
        link.append(status);row.append(link);
        const help=document.createElement('button');help.type='button';help.className='gacha-reward-help-button';help.textContent='?';help.setAttribute('aria-label',`${item.title}のコイン入手条件`);
        const bubble=document.createElement('div');bubble.id=`gacha-reward-help-${id}`;bubble.className='gacha-reward-help';bubble.setAttribute('popover','auto');bubble.setAttribute('role','note');
        const title=document.createElement('strong');title.textContent=item.title;
        const rule=document.createElement('p');rule.textContent=info.detail;bubble.append(title,rule);
        help.setAttribute('popovertarget',bubble.id);row.append(help,bubble);
        bubble.addEventListener('toggle',event=>{
          if(event.newState!=='open')return;
          const rect=help.getBoundingClientRect(),width=bubble.getBoundingClientRect().width,height=bubble.getBoundingClientRect().height;
          const left=Math.max(12,Math.min(innerWidth-width-12,rect.right-width));
          const above=rect.bottom+height+20>innerHeight;
          bubble.classList.toggle('is-above',above);bubble.style.left=`${left}px`;
          bubble.style.top=`${Math.max(12,above?rect.top-height-10:rect.bottom+10)}px`;
          bubble.style.setProperty('--arrow-left',`${Math.max(16,Math.min(width-16,rect.left+rect.width/2-left))}px`);
        });
      }
    }
  }
  async function open(){
    if(opening||dialog.open)return;opening=true;const openSession=++session;result=null;selectedId=null;category='all';historyFilter='all';historyLimit=30;tab='draw';line.textContent='';error.textContent='';
    document.querySelector('#nav').classList.remove('map-open');document.querySelector('#map-open').setAttribute('aria-expanded','false');
    try{
      if(presentation?.approach&&await presentation.approach()===false)return;
      if(openSession!==session)return;
      dialog.showModal();stage?.reset();ensureStage();
      const value=await transactGacha({type:'open'});accept(value.state);
      line.textContent=[value.result.intro?'１回コイン３枚……。ふとポケットを見ると、見慣れないコインが２枚入っていた。':'',value.result.bonus?'あれ、コインが一枚増えている？':''].filter(Boolean).join(' ');
    }catch(e){if(!dialog.open)dialog.showModal();report(e);}finally{opening=false;render();}
  }
  coin.onclick=open;dialog.querySelector('.gacha-head button').onclick=()=>dialog.close();
  dialog.addEventListener('close',()=>{session++;stage?.setVisible(false);stage?.finish();presentation?.leave?.();});
  function closeRewardHelp(){dialog.querySelectorAll('.gacha-reward-help:popover-open').forEach(bubble=>bubble.hidePopover());}
  paper.addEventListener('scroll',closeRewardHelp,true);addEventListener('resize',closeRewardHelp);
  dialog.querySelectorAll('[data-tab]').forEach(node=>node.onclick=()=>{if(tab!==node.dataset.tab)audioManager.effect('ui_click');tab=node.dataset.tab;line.textContent='';paper.scrollTop=0;render();});
  addEventListener('storage',event=>{if(event.key===GACHA_KEY||event.key===null)refresh();});
  addEventListener('pageshow',()=>refresh());
  addEventListener('focus',()=>refresh());
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh();});
  let displayedDay=localDay();
  setInterval(()=>{const day=localDay();if(day!==displayedDay){displayedDay=day;refresh();}},1000);
  refresh();
  return {open,setPresentation(value){presentation=value;},presentationSnapshot:()=>stage?.snapshot()??null,subscribe(fn){subscribers.add(fn);if(state)fn(state);return()=>subscribers.delete(fn);},read:()=>state};
}
