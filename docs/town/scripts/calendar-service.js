import {validateCalendar,calendarSnapshot} from './calendar.js';

export function createCalendarService(time) {
  let status='loading',data={version:1,events:[],updates:[],errors:[]},date=time.read().date;
  let active=[],upcoming=[],sceneErrors=[],lastMinute='',requestVersion=0;
  const listeners=new Set();
  function read(){return {status,data,date:new Date(date),active,upcoming,sceneErrors};}
  function emit(){for(const listener of listeners)listener(read());}
  function update(force=false){
    date=time.read().date;
    const minute=date.toISOString().slice(0,16);
    if(!force&&minute===lastMinute)return;
    lastMinute=minute;
    if(status==='ready')({active,upcoming}=calendarSnapshot(data,date));
    emit();
  }
  async function reload(){
    const version=++requestVersion;status='loading';emit();
    try{
      const response=await fetch(new URL('../data/events.json',import.meta.url));
      if(!response.ok)throw new Error('Calendar unavailable');
      const next=validateCalendar(await response.json());
      if(version!==requestVersion)return;
      data=next;status='ready';update(true);
    }catch{
      if(version!==requestVersion)return;
      status='error';active=[];upcoming=[];emit();
    }
  }
  time.subscribe(()=>update());
  reload();
  return {read,reload,subscribe(listener){listeners.add(listener);listener(read());return()=>listeners.delete(listener);},
    setSceneErrors(ids){const next=[...new Set(ids)].sort();if(JSON.stringify(next)===JSON.stringify(sceneErrors))return;sceneErrors=next;emit();}};
}
