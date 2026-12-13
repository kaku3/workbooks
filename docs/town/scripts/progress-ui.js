import {collectProgress, workbookId} from './progress-adapters.js';
import {recentOpens, resumeSuggestion, recentWorkbooks, compactDate} from './progress-history.js';

const statuses = {recorded: '記録あり', partial: '一部の記録を読み取れません', unreadable: '記録を読み取れません',
  empty: '未記録', unrecorded: '未記録', unavailable: '記録を読み取れません'};
function element(tag, className, value) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (value !== undefined) node.textContent = value;
  return node;
}
function dateLabel(date) {
  if (!date) return '未記録';
  if (date.precision === 'day') return date.day.replaceAll('-', '/');
  return new Date(date.time).toLocaleString('ja-JP', {year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit'});
}

export function createProgressPortal(content, contentURL, makeHelpButton) {
  const items = [...content.categories.flatMap(category => category.items.map(item => ({...item, category: category.title}))),
    ...content.pickups.map(item => ({...item, image: item.poster, category: 'Pick Up'}))];
  const knownIds = items.map(item => workbookId(item.href));
  const itemsById = new Map(items.map(item=>[workbookId(item.href),item]));
  const dialog = document.querySelector('#records');
  const list = document.querySelector('#records-list');
  const resume = document.querySelector('#records-resume');
  const summary = document.querySelector('#records-summary');
  let records = [], storage = null;

  function linkFor(record, className) {
    const link = element('a', className, record.resumeHref ? '続きへ' : '教材を開く');
    link.href = contentURL(record.resumeHref || record.href);
    link.dataset.workbookId = record.id;
    return link;
  }

  function refresh() {
    try { storage = localStorage; storage.getItem('workbooks-town:instructions-seen'); } catch { storage = null; }
    records = collectProgress(items, storage);
    const recent=document.querySelector('#catalog-recent'),recentItems=document.querySelector('#catalog-recent-items');
    const opened=recentWorkbooks(records,recentOpens(storage,knownIds));
    recent.hidden=opened.length===0;recentItems.replaceChildren();
    opened.forEach(({record,date,label,openedAt},index)=>{
      const card=element('article',`catalog-recent-entry${index===0?' catalog-recent-lead':''}`);
      card.dataset.recentId=record.id;card.dataset.openedAt=String(openedAt);
      const name=element(index===0?'h4':'strong','',record.title);
      const when=element('p','catalog-recent-date',`${label}：${compactDate(date)}`);
      const link=linkFor(record,index===0?'record-continue':'catalog-recent-link');
      if(index===0){link.textContent='もう一度開く';card.append(name,when,link);}
      else{link.replaceChildren(name,when);card.append(link);}
      card.append(makeHelpButton(itemsById.get(record.id),link));
      recentItems.append(card);
    });
    summary.textContent = storage ? 'このブラウザに保存されている記録です。記録のない教材も、いつでも遊べます。' :
      'このブラウザでは保存記録を読み取れません。教材はそのまま利用できます。';
    list.replaceChildren(); resume.replaceChildren();
    const suggestion = resumeSuggestion(records, recentOpens(storage, knownIds));
    resume.hidden = !suggestion;
    if (suggestion) {
      const labels = {opened: '最近、街から開いた教材', recorded: '最後に記録が残った教材', saved: '続きが保存されている教材'};
      resume.append(element('p', 'record-eyebrow', labels[suggestion.kind]),
        element('h3', '', suggestion.record.title));
      if (suggestion.date) resume.append(element('p', 'record-date', dateLabel(suggestion.date)));
      if (suggestion.kind === 'opened') resume.append(element('p', 'record-note', '街から開いた日時です。プレイ結果の記録とは別に表示しています。'));
      resume.append(linkFor(suggestion.record, 'record-continue'));
    }
    const groups = new Map();
    for (const record of records) {
      if (!groups.has(record.category)) {
        const section = element('section', 'record-category');
        section.append(element('h3', '', record.category));
        const grid = element('div', 'record-grid'); section.append(grid); list.append(section);
        groups.set(record.category, grid);
      }
      const card = element('article', 'record-card'); card.dataset.recordId = record.id;
      const heading = element('div', 'record-heading');
      const image = element('img'); image.src = contentURL(record.image); image.alt = ''; image.loading = 'lazy';
      const title = element('div'); title.append(element('h4', '', record.title), element('span', 'record-status', statuses[record.status]));
      heading.append(image, title); card.append(heading);
      const values = element('dl', 'record-values');
      for (const value of record.metrics) {
        const pair = element('div'); pair.append(element('dt', '', value.label), element('dd', '', `${value.value}${value.unit ? ` ${value.unit}` : ''}`));
        values.append(pair);
      }
      if (record.metrics.length) card.append(values);
      card.append(element('p', 'record-date', record.lastPlayed?`最終プレイ：${dateLabel(record.lastPlayed)}`:'プレイ日時：未記録'));
      if (record.note) card.append(element('p', 'record-note', record.note));
      card.append(linkFor(record, 'record-open'));
      groups.get(record.category).append(card);
    }
    const byId = new Map(records.map(record => [record.id,record]));
    document.querySelectorAll('.product[data-workbook-id]').forEach(product => {
      const record = byId.get(product.dataset.workbookId);
      let badge = product.querySelector('.progress-badge');
      if (!record?.recorded || !record.badge) { badge?.remove(); return; }
      if (!badge) { badge = element('span', 'progress-badge'); product.append(badge); }
      badge.textContent = record.badge;
      badge.setAttribute('aria-label', `記録：${record.badge}`);
      badge.title = record.status === 'partial' ? '一部の保存記録を読み取れません。学習記録で確認できます。' : record.badge;
    });
  }
  document.querySelector('#records-open').onclick = () => { refresh(); dialog.showModal(); };
  document.querySelector('#records-close').onclick = () => dialog.close();
  document.querySelector('#records-refresh').onclick = refresh;
  window.addEventListener('storage', refresh);
  window.addEventListener('focus', refresh);
  window.addEventListener('pageshow', refresh);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
  refresh();
  return {refresh,getRecords:()=>records};
}
