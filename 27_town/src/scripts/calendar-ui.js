import {createCalendarService} from './calendar-service.js';
import {dayKey,parseDay,monthRange,monthDays,occurrenceLabel} from './calendar.js';
import {workbookId} from './progress-adapters.js';

function node(tag,className,text){const element=document.createElement(tag);if(className)element.className=className;if(text!==undefined)element.textContent=text;return element;}
const dateLabel=date=>date.toLocaleDateString('ja-JP',{year:'numeric',month:'long',day:'numeric',weekday:'short'});
const sameArray=(a,b)=>JSON.stringify(a)===JSON.stringify(b);

export function createCalendarPortal(time,content,contentURL){
  const service=createCalendarService(time),dialog=document.querySelector('#park-board');
  const catalogue=new Map([...content.categories.flatMap(category=>category.items),...content.pickups].map(item=>[workbookId(item.href),item]));
  let displayed=monthRange(time.read().date).start,selected=dayKey(time.read().date),followToday=true;
  let previousData=null,previousKey=null;
  const grid=document.querySelector('#calendar-grid'),selection=document.querySelector('#calendar-selection');
  const status=document.querySelector('#calendar-status'),retry=document.querySelector('#calendar-retry');

  function eventCard(occurrence,date){
    const card=node('article','calendar-entry');
    const kind={seasonal:'季節の催し',community:'まちの催し',special:'特別な催し'}[occurrence.event.kind];
    const state=occurrence.start<=date&&date<occurrence.end?'開催中':occurrence.end<=date?'終了':'予定';
    card.append(node('span','calendar-kind',`${kind}・${state}`),node('h4','',occurrence.event.title),
      node('p','calendar-when',occurrenceLabel(occurrence)),node('p','calendar-description',occurrence.event.description));
    return card;
  }
  function updateCard(update,date){
    const card=node('article','calendar-entry calendar-update');
    const future=update.date>dayKey(date),label=(update.kind==='release'?'公開':'更新')+(future?'予定':'');
    card.append(node('span','calendar-kind',`教材の${label}`),node('h4','',update.title),
      node('p','calendar-when',dateLabel(parseDay(update.date))),node('p','calendar-description',update.description));
    const workbook=catalogue.get(update.workbook);
    if(workbook){const link=node('a','calendar-workbook','教材を見る');link.href=contentURL(workbook.href);link.dataset.workbookId=workbookId(workbook.href);card.append(link);}
    return card;
  }
  function fill(container,entries,empty){container.replaceChildren(...entries);if(!entries.length)container.append(node('p','calendar-empty',empty));}

  function render(focusKey){
    const snapshot=service.read(),data=snapshot.data;
    const focused=focusKey||(document.activeElement?.classList.contains('calendar-day')?document.activeElement.dataset.date:null);
    const today=dayKey(snapshot.date),days=monthDays(data,displayed);
    document.querySelector('#calendar-date').textContent=`${dateLabel(snapshot.date)}の公園だより`;
    const messages=[];
    if(snapshot.status==='loading')messages.push('予定を読み込んでいます。');
    if(snapshot.status==='error')messages.push('予定を読み込めませんでした。教材はいつでも利用できます。');
    if(data.errors.length)messages.push('一部のお知らせを表示できません。');
    if(snapshot.sceneErrors.length)messages.push('街の飾りを読み込めませんでした。カレンダーと教材は利用できます。');
    status.textContent=messages.join(' ');status.hidden=messages.length===0;retry.hidden=snapshot.status!=='error';
    fill(document.querySelector('#calendar-active'),snapshot.active.map(item=>eventCard(item,snapshot.date)),snapshot.status==='ready'?'今は、いつもの公園です。':'');
    fill(document.querySelector('#calendar-upcoming'),snapshot.upcoming.map(item=>eventCard(item,snapshot.date)),snapshot.status==='ready'?'次の催しは、まだ決まっていません。':'');
    const monthText=displayed.toLocaleDateString('ja-JP',{year:'numeric',month:'long'}),month=document.querySelector('#calendar-month');
    if(month.textContent!==monthText)month.textContent=monthText;
    const previous=document.querySelector('#calendar-prev'),next=document.querySelector('#calendar-next');
    previous.disabled=displayed.getFullYear()===1&&displayed.getMonth()===0;
    next.disabled=displayed.getFullYear()===9999&&displayed.getMonth()===11;
    grid.replaceChildren();
    for(const name of ['日','月','火','水','木','金','土'])grid.append(node('span','calendar-weekday',name));
    for(let blank=0;blank<displayed.getDay();blank++){const empty=node('span','calendar-blank');empty.setAttribute('aria-hidden','true');grid.append(empty);}
    for(const day of days){
      const button=node('button','calendar-day',String(day.date.getDate()));button.type='button';button.dataset.date=day.key;
      button.tabIndex=day.key===selected?0:-1;button.setAttribute('aria-pressed',String(day.key===selected));
      if(day.key===today){button.classList.add('is-today');button.setAttribute('aria-current','date');}
      if(day.events.length)button.classList.add('has-events');if(day.updates.length)button.classList.add('has-updates');
      button.setAttribute('aria-label',`${dateLabel(day.date)}、街のイベント${day.events.length}件、教材のお知らせ${day.updates.length}件`);
      button.onclick=()=>{selected=day.key;followToday=false;render(day.key);};grid.append(button);
    }
    selection.replaceChildren();
    const day=days.find(day=>day.key===selected);
    if(day){
      const events=day.key===today?day.events.filter(item=>!snapshot.active.some(active=>active.id===item.id&&+active.start===+item.start)):day.events;
      selection.append(node('h3','',dateLabel(day.date)),...events.map(item=>eventCard(item,snapshot.date)),...day.updates.map(item=>updateCard(item,snapshot.date)));
      if(day.key===today&&events.length<day.events.length)selection.append(node('p','calendar-empty','開催中の催しは「いまの広場」に掲載しています。'));
      if(!day.events.length&&!day.updates.length)selection.append(node('p','calendar-empty','この日の予定はありません。'));
    }
    const published=data.updates.filter(update=>update.date<=today).sort((a,b)=>b.date.localeCompare(a.date)).slice(0,3);
    const future=data.updates.filter(update=>update.date>today).sort((a,b)=>a.date.localeCompare(b.date)).slice(0,2);
    fill(document.querySelector('#calendar-updates'),[...published,...future].map(item=>updateCard(item,snapshot.date)),snapshot.status==='ready'?'現在、教材のお知らせはありません。':'');
    const boardButton=document.querySelector('#park-board-open');
    boardButton.setAttribute('aria-label',snapshot.active.length?`公園だより、開催中：${snapshot.active.map(item=>item.event.title).join('、')}`:'公園だより');
    const headline=document.querySelector('#catalog-park-open'),headlineSection=document.querySelector('#catalog-park');
    const news=data.updates.find(update=>update.date===today);
    headlineSection.hidden=snapshot.active.length===0&&!news;
    headline.textContent=snapshot.active.length?`${snapshot.active.map(item=>item.event.title).join('・')} 開催中`:news?.title||'';
    if(focused)grid.querySelector(`[data-date="${focused}"]`)?.focus({preventScroll:true});
  }
  function changeMonth(amount){
    displayed.setMonth(displayed.getMonth()+amount);selected=dayKey(displayed);followToday=false;render();
  }
  document.querySelector('#calendar-prev').onclick=()=>changeMonth(-1);
  document.querySelector('#calendar-next').onclick=()=>changeMonth(1);
  document.querySelector('#calendar-today').onclick=()=>{
    displayed=monthRange(service.read().date).start;selected=dayKey(service.read().date);followToday=true;render(selected);
  };
  retry.onclick=()=>service.reload();
  grid.addEventListener('keydown',event=>{
    const button=event.target.closest('.calendar-day');if(!button)return;
    const offsets={ArrowLeft:-1,ArrowRight:1,ArrowUp:-7,ArrowDown:7};
    let target=parseDay(button.dataset.date);
    if(event.key in offsets)target.setDate(target.getDate()+offsets[event.key]);
    else if(event.key==='Home')target.setDate(1);
    else if(event.key==='End'){target.setMonth(target.getMonth()+1,0);}
    else if(event.key==='PageUp'||event.key==='PageDown'){target=monthRange(target).start;target.setMonth(target.getMonth()+(event.key==='PageDown'?1:-1));}
    else return;
    event.preventDefault();
    if(target.getFullYear()<1||target.getFullYear()>9999)return;
    displayed=monthRange(target).start;selected=dayKey(target);followToday=false;render(selected);
  });
  service.subscribe(snapshot=>{
    const key=[snapshot.status,dayKey(snapshot.date),snapshot.active.map(item=>[item.id,+item.start]),
      snapshot.upcoming.map(item=>[item.id,+item.start]),snapshot.sceneErrors];
    if(snapshot.data===previousData&&sameArray(key,previousKey))return;
    previousData=snapshot.data;previousKey=key;
    if(followToday){displayed=monthRange(snapshot.date).start;selected=dayKey(snapshot.date);}
    render();
  });
  return {service,prepareOpen(){displayed=monthRange(service.read().date).start;selected=dayKey(service.read().date);followToday=true;render();dialog.scrollTop=0;dialog.querySelector('.park-notices').scrollTop=0;}};
}
