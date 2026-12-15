import {dayKey} from './calendar.js';

// Elapsed time is supplied by the town renderer so hidden tabs pause the welcome.
export function arrivalAt(elapsed){
  const t=Math.max(0,elapsed),p=Math.min(1,t/2.2);
  return {trainX:4.65-29*(1-p)**3,title:t>=1.8&&t<4.7,arrived:t>=2.2,guide:t>=2.65,done:t>=5.3};
}

export function createArrival({enabled,requireTicket,reduced,guide,station,date,onDone,onArrive=()=>{},prepareAudio=()=>Promise.resolve(true)}){
  let active=enabled&&!reduced.matches,started=false,elapsed=0,walking=false,arrived=false,waitingForSound=false,startRequested=false;
  let resolveDone;
  const finished=new Promise(resolve=>{resolveDone=resolve;});
  if(!active)resolveDone(reduced.matches?'reduced':'disabled');
  let overlay=null,title=null,entry=null;
  if(active){
    overlay=document.createElement('section');overlay.id='town-arrival';overlay.setAttribute('aria-label','街への到着');
    title=document.createElement('div');title.className='arrival-title';title.setAttribute('role','status');
    const name=document.createElement('h1');name.textContent='WORKBOOKS TOWN';
    const copy=document.createElement('p');copy.textContent='読む、整理する、組み立てて、伝える。';
    title.append(name,copy);
    entry=document.createElement('div');entry.id='arrival-entry';entry.hidden=true;
    const enter=document.createElement('button');enter.id='arrival-enter';enter.type='button';enter.onclick=enterWithSound;
    enter.setAttribute('aria-label','Workbooks Town へ入る');
    const ticketType=document.createElement('span');ticketType.className='arrival-ticket-type';ticketType.textContent='乗車券';
    const ticket=document.createElement('span');ticket.className='arrival-ticket-copy';
    const issueDate=document.createElement('time');issueDate.className='arrival-ticket-date';issueDate.textContent=issueDate.dateTime=dayKey(date);
    const label=document.createElement('span');label.className='arrival-ticket-label';label.textContent='行先';
    const destination=document.createElement('span');destination.className='arrival-ticket-destination';destination.textContent='Workbooks Town';
    const edge=document.createElement('span');edge.className='arrival-ticket-edge';
    const stamp=document.createElement('span');stamp.className='arrival-ticket-stamp';
    const serial=document.createElement('span');serial.className='arrival-ticket-serial';serial.textContent=String(Math.floor(Math.random()*10000)).padStart(4,'0');
    const issueTime=document.createElement('time');issueTime.className='arrival-ticket-time';
    issueTime.textContent=issueTime.dateTime=date.toLocaleTimeString('ja-JP',{hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
    stamp.append(serial,issueTime);edge.append(stamp);
    ticket.append(issueDate,label,destination);enter.append(ticketType,ticket,edge);
    entry.append(enter);
    overlay.append(title,entry);document.body.append(overlay);document.body.classList.add('is-arriving');
    guide.model.visible=false;
  }
  function finish(reason='interaction'){
    if(!active)return;active=false;
    guide.cancelEntry();station?.door?.setOpen(0);overlay?.remove();document.body.classList.remove('is-arriving');
    for(const name of ['pointerdown','keydown','wheel'])document.removeEventListener(name,interact,true);
    document.removeEventListener('pointerup',activate,true);document.removeEventListener('keydown',activate,true);
    resolveDone(reason);onDone();
  }
  function begin(){
    if(!active||started)return;
    started=true;waitingForSound=false;entry.hidden=true;
    overlay.classList.add('is-running');
  }
  function waitForSound(){
    if(!active||arrived)return;
    started=false;elapsed=0;waitingForSound=true;entry.hidden=false;
    overlay.classList.remove('is-running');
    if(requireTicket)entry.querySelector('button').focus({preventScroll:true});
  }
  function enterWithSound(){prepareAudio();begin();}
  function activate(event){
    if(requireTicket||!waitingForSound||!event.isTrusted)return;
    // Let the ticket finish its native click before hiding it.
    if(entry.contains(event.target))return;
    if(event.type==='keydown'&&!['Enter',' '].includes(event.key))return;
    enterWithSound();
  }
  function interact(event){
    if(!started||!event.isTrusted)return;
    // A simple tap can unlock audio without skipping the arriving train.
    if(event.type==='pointerdown'&&!event.target.closest?.('button,a,input,select'))return;
    if(event.type==='keydown'&&!['Escape','ArrowLeft','ArrowRight'].includes(event.key))return;
    finish();
  }
  if(active)for(const name of ['pointerdown','keydown','wheel'])document.addEventListener(name,interact,{capture:true,passive:true});
  if(active){document.addEventListener('pointerup',activate,true);document.addEventListener('keydown',activate,true);}
  return {
    start(){
      if(!startRequested){
        startRequested=true;
        if(active&&requireTicket)waitForSound();
        else Promise.resolve(prepareAudio()).then(allowed=>{
          if(!active||started)return;
          if(allowed)begin();else waitForSound();
        }).catch(()=>begin());
      }
      return finished;
    },finish,finished,waitForSound,
    get active(){return active;},get walking(){return walking;},
    get cameraLift(){if(!active)return 0;const p=Math.max(0,Math.min(1,(elapsed-2.4)/2.3));return 1-p*p*(3-2*p);},
    update(dt){
      if(!active)return null;
      if(started)elapsed+=dt;
      if(reduced.matches||document.querySelector('dialog[open]')){finish('interaction');return null;}
      const state=arrivalAt(elapsed);title.classList.toggle('is-visible',state.title);
      if(state.arrived&&!arrived){arrived=true;onArrive();}
      if(state.guide&&!walking){walking=true;station?.door?.setOpen(1);if(station?.entrance)guide.exit(station.entrance,0);else guide.model.visible=true;}
      if(walking)station?.door?.setOpen(Math.max(0,1-(elapsed-3.8)/.7));
      if(state.done)finish('complete');
      return state.trainX;
    },
    snapshot:()=>({active,started,waitingForSound,elapsed,walking,...arrivalAt(elapsed)})
  };
}
