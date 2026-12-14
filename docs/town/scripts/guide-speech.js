import {validateDialogue,chooseLine,matchingLines,recordVisit} from './dialogue.js';

const fallback=validateDialogue({version:1,lines:[
  {id:'fallback-welcome',text:'ようこそ。街をのんびり散歩していってください。',weight:1},
  {id:'fallback-stroll',text:'今日はどちらへ？ 公園でひと休みもいいですね。',weight:1}
]});

export function createGuideSpeech(time,calendar,onChange){
  const bubble=document.createElement('div');bubble.id='guide-speech';bubble.hidden=true;bubble.dataset.noPan='true';
  const text=document.createElement('p');text.setAttribute('role','status');text.setAttribute('aria-live','polite');text.setAttribute('aria-atomic','true');
  const hint=document.createElement('small');hint.textContent='左右にドラッグ・スワイプして散策できます。';hint.hidden=true;
  bubble.append(text,hint);document.body.append(bubble);
  const button=document.createElement('button');button.id='guide-talk';button.type='button';button.hidden=true;
  button.setAttribute('aria-label','案内役と話す');button.title='案内役と話す';
  button.innerHTML='<svg viewBox="0 0 44 44" aria-hidden="true"><path d="M10 7h24a5 5 0 0 1 5 5v12a5 5 0 0 1-5 5H21l-9 7v-7h-2a5 5 0 0 1-5-5V12a5 5 0 0 1 5-5Z"/><circle class="talk-dot" cx="14" cy="18" r="2"/><circle class="talk-dot" cx="22" cy="18" r="2"/><circle class="talk-dot" cx="30" cy="18" r="2"/></svg>';
  button.dataset.noPan='true';button.setAttribute('aria-controls','guide-speech');button.setAttribute('aria-expanded','false');document.body.append(button);
  let storage;try{storage=localStorage;}catch{/* Optional history. */}
  const visit=recordVisit(storage,new Date(),time.read().source!=='debug');
  let lines=fallback,previous=null,current=null,timer=null,opening=true,interacted=false,disposed=false;
  let eventIds=[],moving=false,visible=false,loaded=false;
  function context(){
    const sample=time.read(),snapshot=calendar.read(),today=sample.date;
    const cutoff=new Date(today);cutoff.setDate(cutoff.getDate()-14);
    return {date:today,period:sample.lighting.id,visit,events:eventIds.filter(id=>snapshot.active.some(item=>item.id===id)),
      news:snapshot.status==='ready'&&snapshot.data.updates.some(update=>{
        const date=new Date(update.date+'T00:00:00');return date>=cutoff&&date<=today;
      })};
  }
  function hide(){clearTimeout(timer);timer=null;bubble.hidden=true;button.setAttribute('aria-expanded','false');onChange();}
  function say(){
    if(disposed||moving||document.hidden||document.querySelector('dialog[open]'))return false;
    let line=chooseLine(lines,context(),previous,Math.random,opening);
    if(!line)return false;
    let soundHint=false;try{soundHint=opening&&!storage?.getItem('workbooks-town:sound-hint-v1');if(soundHint)storage?.setItem('workbooks-town:sound-hint-v1','true');}catch{}
    if(soundHint)line={...line,text:line.text+' この街、音もあるんですよ。よかったら設定からどうぞ。'};
    hint.hidden=!(opening&&visit==='first');opening=false;current=line;previous=line.id;text.textContent=line.text;bubble.classList.remove('is-idle');bubble.hidden=false;button.setAttribute('aria-expanded','true');
    clearTimeout(timer);timer=setTimeout(hide,6500);onChange();return true;
  }
  button.onclick=()=>{interacted=true;say();};
  function revalidate(){if(current&&!bubble.hidden&&!matchingLines([current],context()).length)hide();}
  const unsubscribeTime=time.subscribe(revalidate),unsubscribeCalendar=calendar.subscribe(revalidate);
  const observer=new MutationObserver(()=>{if(document.querySelector('dialog[open]'))hide();});
  observer.observe(document.body,{subtree:true,attributes:true,attributeFilter:['open']});
  const onHidden=()=>{if(document.hidden)hide();};document.addEventListener('visibilitychange',onHidden);
  fetch(new URL('../data/dialogue.json',import.meta.url)).then(response=>{if(!response.ok)throw new Error('Dialogue unavailable');return response.json();})
    .then(raw=>{const next=validateDialogue(raw);if(next.length)lines=next;})
    .catch(()=>{/* The two built-in lines keep conversation available. */})
    .finally(()=>{loaded=true;if(!disposed&&!interacted&&!moving)say();});
  return {
    hide,
    sayLine(value){if(document.hidden||document.querySelector('dialog[open]'))return;current=null;text.textContent=value;hint.hidden=true;bubble.classList.add('is-idle');bubble.hidden=false;button.setAttribute('aria-expanded','true');clearTimeout(timer);timer=setTimeout(hide,6500);onChange();},
    talk(){interacted=true;return say();},
    update({travelling,events,point,width,height}){
      eventIds=events;revalidate();
      if(travelling){interacted=true;if(!moving)hide();}moving=travelling;
      visible=!travelling&&point.z>=-1&&point.z<=1&&point.x>12&&point.x<width-12&&point.y>150&&point.y<height-48;
      button.hidden=!visible;
      if(!visible){if(!bubble.hidden)hide();return;}
      // Anchor the conversation icon above the person's head.
      const x=Math.max(24,Math.min(width-24,point.x));
      button.style.left=x+'px';button.style.top=Math.max(116,Math.min(height-48,point.y-44))+'px';
      const bubbleWidth=Math.min(250,width-32),left=Math.max(16,Math.min(width-bubbleWidth-16,point.x-bubbleWidth/2));
      bubble.style.width=bubbleWidth+'px';bubble.style.left=left+'px';
      bubble.style.top=Math.max(150,point.y-bubble.offsetHeight-62)+'px';
    },
    snapshot:()=>({visit,loaded,visible:!bubble.hidden,line:current?.id??null,text:text.textContent}),
    dispose(){disposed=true;clearTimeout(timer);observer.disconnect();unsubscribeTime();unsubscribeCalendar();document.removeEventListener('visibilitychange',onHidden);bubble.remove();button.remove();}
  };
}
