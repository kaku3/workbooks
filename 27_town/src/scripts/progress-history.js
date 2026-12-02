import {storedDate} from './progress-adapters.js';

export const RECENT_KEY = 'workbooks-town:recent-v1';

export function recentOpens(storage, knownIds) {
  try {
    const value = JSON.parse(storage.getItem(RECENT_KEY));
    if (!Array.isArray(value)) return [];
    const seen = new Set();
    return value.filter(record => record && knownIds.includes(record.id) &&
      typeof record.openedAt === 'number' && storedDate(record.openedAt))
      .sort((a,b) => b.openedAt - a.openedAt)
      .filter(record => { if (seen.has(record.id)) return false; seen.add(record.id); return true; })
      .slice(0, 5).map(({id,openedAt}) => ({id,openedAt}));
  } catch { return []; }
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
