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
  button.textContent='案内役と話す';button.dataset.noPan='true';button.setAttribute('aria-controls','guide-speech');document.body.append(button);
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
  function hide(){clearTimeout(timer);timer=null;bubble.hidden=true;onChange();}
  function say(){
    if(disposed||moving||document.hidden||document.querySelector('dialog[open]'))return false;
    const line=chooseLine(lines,context(),previous,Math.random,opening);
    if(!line)return false;
    hint.hidden=!(opening&&visit==='first');opening=false;current=line;previous=line.id;text.textContent=line.text;bubble.hidden=false;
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
    talk(){interacted=true;return say();},
    update({travelling,events,point,width,height}){
      eventIds=events;revalidate();
      if(travelling){interacted=true;if(!moving)hide();}moving=travelling;
      visible=!travelling&&point.z>=-1&&point.z<=1&&point.x>12&&point.x<width-12&&point.y>150&&point.y<height-48;
      button.hidden=!visible;
      if(!visible){if(!bubble.hidden)hide();return;}
      // Keep the label beside the person and inside the viewport.
      const x=Math.max(70,Math.min(width-70,point.x+76));
      button.style.left=x+'px';button.style.top=Math.min(height-42,point.y+36)+'px';
      const bubbleWidth=Math.min(250,width-32),left=Math.max(16,Math.min(width-bubbleWidth-16,point.x-bubbleWidth/2));
      bubble.style.width=bubbleWidth+'px';bubble.style.left=left+'px';
      bubble.style.top=Math.max(150,point.y-bubble.offsetHeight-18)+'px';
    },
    snapshot:()=>({visit,loaded,visible:!bubble.hidden,line:current?.id??null,text:text.textContent}),
    dispose(){disposed=true;clearTimeout(timer);observer.disconnect();unsubscribeTime();unsubscribeCalendar();document.removeEventListener('visibilitychange',onHidden);bubble.remove();button.remove();}
  };
}
