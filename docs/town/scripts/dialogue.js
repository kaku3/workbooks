import {dayKey} from './calendar.js';

export const VISIT_KEY='workbooks-town:visit-v1';
const periods=['morning','day','evening','night','deep'];
const visits=['first','returning','same-day','long-away'];
const conditions={period:value=>periods.includes(value),visit:value=>visits.includes(value),
  weekday:value=>Number.isInteger(value)&&value>=0&&value<=6,month:value=>Number.isInteger(value)&&value>=1&&value<=12,
  event:value=>typeof value==='string'&&/^[a-z0-9-]+$/.test(value)};

export function validateDialogue(raw){
  if(!raw||raw.version!==1||!Array.isArray(raw.lines))throw new Error('Invalid dialogue data');
  const ids=new Set();
  return raw.lines.filter(line=>{
    if(!line||typeof line.id!=='string'||!/^[a-z0-9-]+$/.test(line.id)||ids.has(line.id)||
      typeof line.text!=='string'||!line.text.trim()||line.text.length>140||
      !Number.isFinite(line.weight)||line.weight<=0||line.weight>20)return false;
    const when=line.when??{};
    if(typeof when!=='object'||Array.isArray(when)||!Object.entries(when).every(([key,value])=>
      key==='news'?typeof value==='boolean':conditions[key]&&Array.isArray(value)&&value.length>0&&value.every(conditions[key])))return false;
    ids.add(line.id);return true;
  }).map(line=>({...line,when:{...line.when}}));
}

export function matchingLines(lines,context){
  return lines.filter(line=>Object.entries(line.when??{}).every(([key,values])=>{
    if(key==='news')return values===context.news;
    if(key==='event')return values.some(id=>context.events.includes(id));
    const value=key==='weekday'?context.date.getDay():key==='month'?context.date.getMonth()+1:context[key];
    return values.includes(value);
  }));
}

export function chooseLine(lines,context,previous,random=Math.random,opening=false){
  let candidates=matchingLines(lines,context);
  if(opening){const greetings=candidates.filter(line=>line.when.visit);if(greetings.length)candidates=greetings;}
  if(candidates.some(line=>line.id!==previous))candidates=candidates.filter(line=>line.id!==previous);
  if(!candidates.length)return null;
  const total=candidates.reduce((sum,line)=>sum+line.weight,0);
  let choice=Math.max(0,Math.min(.999999999,random()))*total;
  for(const line of candidates){choice-=line.weight;if(choice<0)return line;}
  return candidates.at(-1);
}

// Visit history always uses the real device date, never a preview date.
export function recordVisit(storage,now=new Date(),persist=true){
  let last=null;
  try{
    const saved=JSON.parse(storage?.getItem(VISIT_KEY)||'null');
    if(saved?.version===1&&typeof saved.lastVisit==='string'){
      const date=new Date(saved.lastVisit);
      if(Number.isFinite(+date)&&date.toISOString()===saved.lastVisit&&date<=now)last=date;
    }
  }catch{/* Visits still work when storage is unavailable or malformed. */}
  const kind=!last?'first':dayKey(last)===dayKey(now)?'same-day':now-last>=30*86400000?'long-away':'returning';
  if(persist)try{storage?.setItem(VISIT_KEY,JSON.stringify({version:1,lastVisit:now.toISOString()}));}catch{/* Optional history. */}
  return kind;
}
