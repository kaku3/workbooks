// Calendar arithmetic uses local dates, including inclusive all-day end dates.
const models = new Set(['winter-tree','new-year','market','blossoms','autumn']);
const text = (value,max) => typeof value === 'string' && value.trim().length > 0 && value.length <= max;
const pad = value => String(value).padStart(2,'0');
export const dayKey = date => `${String(date.getFullYear()).padStart(4,'0')}-${pad(date.getMonth()+1)}-${pad(date.getDate())}`;
export function parseDay(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [year,month,day] = value.split('-').map(Number);
  const date = new Date(0); date.setFullYear(year,month-1,day); date.setHours(0,0,0,0);
  return year >= 1 && date.getFullYear() === year && date.getMonth() === month-1 && date.getDate() === day ? date : null;
}
export function nextDay(date) { const next=new Date(date);next.setDate(next.getDate()+1);return next; }
export function monthRange(date) {
  const start = new Date(date);start.setDate(1);start.setHours(0,0,0,0);
  const end = new Date(start);end.setMonth(end.getMonth()+1);return {start,end};
}
function minutes(value,end=false) {
  if(end&&value==='24:00')return 1440;
  if(typeof value!=='string'||!/^([01]\d|2[0-3]):[0-5]\d$/.test(value))return null;
  const [hour,minute]=value.split(':').map(Number);return hour*60+minute;
}
function validSchedule(schedule) {
  if (!schedule || typeof schedule !== 'object') return false;
  if (schedule.type === 'annual') return typeof schedule.start==='string'&&typeof schedule.end==='string'&&
    /^\d{2}-\d{2}$/.test(schedule.start)&&/^\d{2}-\d{2}$/.test(schedule.end)&&
    !!parseDay('2000-'+schedule.start)&&!!parseDay('2000-'+schedule.end);
  if (schedule.type === 'once') return !!parseDay(schedule.start)&&!!parseDay(schedule.end)&&schedule.end>=schedule.start;
  if (schedule.type === 'weekly') return Number.isInteger(schedule.weekday)&&schedule.weekday>=0&&schedule.weekday<=6&&
    minutes(schedule.start)!==null&&minutes(schedule.end,true)!==null&&minutes(schedule.start)!==minutes(schedule.end,true);
  return false;
}
export function validateCalendar(raw) {
  if(!raw||raw.version!==1||!Array.isArray(raw.events)||!Array.isArray(raw.updates))throw new Error('Invalid calendar data');
  const seen=new Set(),events=[],updates=[],errors=[];
  for(const event of raw.events){
    if(!event||!text(event.id,80)||!/^[a-z0-9-]+$/.test(event.id)||seen.has(event.id)||
      !text(event.title,100)||!text(event.description,500)||!['seasonal','community','special'].includes(event.kind)||
      !validSchedule(event.schedule)||(event.model!==undefined&&!models.has(event.model))){errors.push('event');continue;}
    seen.add(event.id);events.push({id:event.id,title:event.title,description:event.description,kind:event.kind,
      model:event.model,schedule:{...event.schedule}});
  }
  for(const update of raw.updates){
    if(!update||!text(update.id,80)||seen.has(update.id)||!text(update.title,100)||!text(update.description,500)||
      !parseDay(update.date)||!['release','update'].includes(update.kind)||
      (update.workbook!==undefined&&(!text(update.workbook,100)||!/^[a-z0-9-]+$/.test(update.workbook)))){errors.push('update');continue;}
    seen.add(update.id);updates.push({id:update.id,title:update.title,description:update.description,date:update.date,kind:update.kind,workbook:update.workbook});
  }
  return {version:1,events,updates,errors};
}

export function occurrences(event,from,to) {
  const result=[],schedule=event.schedule;
  function add(start,end){if(start&&end&&end>start&&start<to&&end>from)result.push({id:event.id,event,start,end});}
  if(schedule.type==='once')add(parseDay(schedule.start),nextDay(parseDay(schedule.end)));
  else if(schedule.type==='annual'){
    for(let year=from.getFullYear()-1;year<=to.getFullYear();year++){
      const lastYear=year+(schedule.end<schedule.start?1:0);
      const start=parseDay(`${String(year).padStart(4,'0')}-${schedule.start}`),end=parseDay(`${String(lastYear).padStart(4,'0')}-${schedule.end}`);
      if(start&&end)add(start,nextDay(end));
    }
  }else if(schedule.type==='weekly'){
    const day=new Date(from);day.setHours(0,0,0,0);day.setDate(day.getDate()-7);
    for(;day<to;day.setDate(day.getDate()+1)){
      if(day.getDay()!==schedule.weekday)continue;
      const begin=minutes(schedule.start),finish=minutes(schedule.end,true);
      const start=new Date(day),end=new Date(day);
      start.setMinutes(begin);end.setMinutes(finish);
      if(finish<=begin)end.setDate(end.getDate()+1);
      add(start,end);
    }
  }
  return result.sort((a,b)=>a.start-b.start||a.id.localeCompare(b.id));
}
export function eventsInRange(data,from,to) {
  return data.events.flatMap(event=>occurrences(event,from,to)).sort((a,b)=>a.start-b.start||a.id.localeCompare(b.id));
}
export function calendarSnapshot(data,date) {
  const from=new Date(date);from.setDate(from.getDate()-1);from.setHours(0,0,0,0);
  const end=nextDay(date);end.setHours(0,0,0,0);
  const active=eventsInRange(data,from,end).filter(occurrence=>occurrence.start<=date&&date<occurrence.end);
  const horizon=new Date(date);horizon.setFullYear(horizon.getFullYear()+5);
  const seen=new Set();
  const activeIds=new Set(active.map(occurrence=>occurrence.id));
  const upcoming=eventsInRange(data,date,horizon).filter(occurrence=>occurrence.start>date)
    .filter(occurrence=>!activeIds.has(occurrence.id))
    .filter(occurrence=>{if(seen.has(occurrence.id))return false;seen.add(occurrence.id);return true;}).slice(0,3);
  return {active,upcoming};
}
export function monthDays(data,date) {
  const {start,end}=monthRange(date),events=eventsInRange(data,start,end),days=[];
  for(let current=new Date(start);current<end;current=nextDay(current)){
    const next=nextDay(current),key=dayKey(current);
    days.push({date:new Date(current),key,events:events.filter(event=>event.start<next&&event.end>current),
      updates:data.updates.filter(update=>update.date===key)});
  }
  return days;
}
export function occurrenceLabel(occurrence) {
  const {start,end,event}=occurrence;
  const format=date=>date.toLocaleDateString('ja-JP',{year:'numeric',month:'numeric',day:'numeric'});
  if(event.schedule.type==='weekly'){
    const clock=date=>date.toLocaleTimeString('ja-JP',{hour:'2-digit',minute:'2-digit',hour12:false});
    return `${format(start)} ${clock(start)}〜${dayKey(start)===dayKey(end)?'':format(end)+' '}${clock(end)}`;
  }
  const last=new Date(end);last.setDate(last.getDate()-1);
  return dayKey(start)===dayKey(last)?format(start):`${format(start)}〜${format(last)}`;
}
