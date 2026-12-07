import {storedDate} from './progress-adapters.js';
import {dayKey,parseDay} from './calendar.js';

export const RECENT_KEY = 'workbooks-town:recent-v1';

export function recentOpens(storage, knownIds) {
  try {
    const saved = JSON.parse(storage.getItem(RECENT_KEY));
    const value = Array.isArray(saved) ? saved : saved&&typeof saved==='object'?[saved]:[];
    const seen = new Set();
    return value.filter(record => record && knownIds.includes(record.id) &&
      typeof record.openedAt === 'number' && storedDate(record.openedAt))
      .sort((a,b) => b.openedAt - a.openedAt)
      .filter(record => { if (seen.has(record.id)) return false; seen.add(record.id); return true; })
      .slice(0, 5).map(({id,openedAt}) => ({id,openedAt}));
  } catch { return []; }
}

export function recentWorkbooks(records,opens,limit=3) {
  const byId=new Map(opens.map(open=>[open.id,open]));
  return records.filter(record=>byId.has(record.id)||record.lastPlayed)
    .map(record=>{
      const open=byId.get(record.id),played=record.lastPlayed;
      return {record,openedAt:open?.openedAt??played.time,
        date:played||{time:open.openedAt,precision:'time'},label:played?'最終プレイ':'前回開いた日時'};
    }).sort((a,b)=>b.openedAt-a.openedAt).slice(0,limit);
}

export function compactDate(date,now=new Date()) {
  const value=date.precision==='day'&&date.day?parseDay(date.day):new Date(date.time);
  const yesterday=new Date(now);yesterday.setDate(yesterday.getDate()-1);
  const day=dayKey(value),prefix=day===dayKey(now)?'今日':day===dayKey(yesterday)?'昨日':
    `${value.getFullYear()===now.getFullYear()?'':value.getFullYear()+'/'}${value.getMonth()+1}/${value.getDate()}`;
  return prefix+(date.precision==='time'?` ${String(value.getHours()).padStart(2,'0')}:${String(value.getMinutes()).padStart(2,'0')}`:'');
}

// This is an opening event, not evidence that a problem was answered.
// Only this town-owned key is written; the drills' keys are never migrated.
export function rememberOpen(storage, knownIds, id, openedAt = Date.now()) {
  if (!knownIds.includes(id) || !storedDate(openedAt)) return;
  try {
    const records = recentOpens(storage, knownIds).filter(record => record.id !== id);
    storage.setItem(RECENT_KEY, JSON.stringify([{id,openedAt}, ...records].slice(0,5)));
  } catch { /* Following a workbook link must work without browser storage. */ }
}

export function resumeSuggestion(records, opens) {
  const dated = records.filter(record => record.recorded && record.lastPlayed)
    .sort((a,b) => b.lastPlayed.time - a.lastPlayed.time)[0];
  const opened = opens.find(open => records.some(record => record.id === open.id));
  if (opened && (!dated || opened.openedAt >= dated.lastPlayed.time)) {
    return {kind: 'opened', record: records.find(record => record.id === opened.id),
      date: {time: opened.openedAt, precision: 'time'}};
  }
  if (dated) return {kind: 'recorded', record: dated, date: dated.lastPlayed};
  const resumable = records.find(record => record.recorded && record.resumeHref);
  return resumable ? {kind: 'saved', record: resumable, date: null} : null;
}
