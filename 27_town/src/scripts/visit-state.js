import {dayKey,parseDay} from './calendar.js';
import {LEFT_EDGE} from './movement.js';

export const DAILY_KEY='workbooks-town:visit-day-v1';
export const DEPARTURE_KEY='workbooks-town:departure-v1';
export const VIEW_KEY='workbooks-town:view-v1';

export function browserStorage(name) { try { return globalThis[name]; } catch { return null; } }
function read(storage,key) { try { return JSON.parse(storage?.getItem(key)||'null'); } catch { return null; } }
export function saveView(storage,key,value) { try { storage?.setItem(key,JSON.stringify(value)); } catch { /* Navigation works without storage. */ } }

// Use real local dates, independently of the town's authoring time preview.
export function beginVisit(storage,date=new Date(),returning=false) {
  const today=dayKey(date),saved=read(storage,DAILY_KEY),legacy=read(storage,'workbooks-town:visit-v1');
  let previous=saved?.version===1&&parseDay(saved.day)?saved.day:null;
  if(!previous&&typeof legacy?.lastVisit==='string') {
    const last=new Date(legacy.lastVisit);
    if(Number.isFinite(+last)&&last<=date)previous=dayKey(last);
  }
  if(!previous)try { if(storage?.getItem('workbooks-town:instructions-seen'))previous=today; } catch {}
  const welcomePending=!previous||saved?.welcomePending===true;
  const autoGacha=!welcomePending&&!returning;
  saveView(storage,DAILY_KEY,{version:1,day:today,welcomePending});
  return {first:!previous,welcomePending,autoGacha,today};
}

export function acknowledgeWelcome(storage) {
  const saved=read(storage,DAILY_KEY);
  if(saved?.welcomePending===true)saveView(storage,DAILY_KEY,{...saved,welcomePending:false});
}

export function cleanView(value,knownIds,shopCount) {
  if(value?.version!==1||!['street','catalog','records','park-board'].includes(value.screen)||
    !Number.isFinite(value.position)||value.position<LEFT_EDGE||value.position>(shopCount-1)*12)return null;
  return {version:1,screen:value.screen,position:value.position,
    catalogOpen:value.catalogOpen===true,query:typeof value.query==='string'?value.query.slice(0,200):'',
    scroll:Number.isFinite(value.scroll)?Math.max(0,Math.min(value.scroll,100000)):0,
    focusId:knownIds.includes(value.focusId)?value.focusId:null,
    day:parseDay(value.day)?value.day:null};
}
export function readView(storage,key,knownIds,shopCount) { return cleanView(read(storage,key),knownIds,shopCount); }
export function saveDeparture(storage,view,id,knownIds,shopCount) {
  const state=cleanView(view,knownIds,shopCount);
  if(state&&knownIds.includes(id))saveView(storage,DEPARTURE_KEY,{...state,id});
}
export function takeDeparture(storage,source,back,knownIds,shopCount) {
  const value=read(storage,DEPARTURE_KEY),state=cleanView(value,knownIds,shopCount);
  if(!state||!knownIds.includes(value.id))return null;
  // An explicit return from another workbook must never reuse this departure.
  if(source?source!==value.id:!back)return null;
  try { storage?.removeItem(DEPARTURE_KEY); } catch {}
  return {...state,id:value.id};
}
