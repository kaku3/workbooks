import test from 'node:test';
import assert from 'node:assert/strict';
import {collectProgress, storedDate} from '../../docs/town/scripts/progress-adapters.js';
import {recentOpens, rememberOpen, resumeSuggestion, RECENT_KEY} from '../../docs/town/scripts/progress-history.js';
import {stages} from '../../docs/design-block-drill/story.mjs';
import {cases} from '../../docs/report-drill/data/content.mjs';

const ids = ['design-layer-drill','jyunban-drill','organize-drill','shiten-drill','zukai-drill','learn-with-ai',
  'think-lab-from-buggy-code','it-business-mail-typing','commu-checker','report-drill','design-block-drill'];
const items = ids.map(id => ({href: id + '/', title: id, image: 'image.png'}));
function store(value = {}) {
  const map = new Map(Object.entries(value).map(([key,value]) => [key, JSON.stringify(value)]));
  return {map, writes: [], getItem(key) { return map.get(key) ?? null; },
    setItem(key,value) { this.writes.push(key); map.set(key,value); }};
}
function result(id, storage) { return collectProgress(items, storage).find(record => record.id === id); }
function value(record, label) { return record.metrics.find(metric => metric.label === label)?.value; }

test('all eleven workbooks are represented; absent/default data is not a failed or unplayed result', () => {
  const storage = store({'design-layer-drill-career-v1': {points: 0, correctCount: 0, hasPlayed: false},
    'zukai-drill-progress-v1': {index: 0, progressByProblem: {p1: {selected: [], summary: '', scored: false}}},
    'design-block-drill.story.v1': {started: false, currentStage: '01-01', completedStages: []},
    'wage': 1000});
  const records = collectProgress(items, storage);
  assert.equal(records.length, 11);
  assert(records.every(record => !record.recorded && record.metrics.length === 0 && !record.lastPlayed));
  assert.equal(result('learn-with-ai', storage).status, 'unrecorded');
  assert.deepEqual(storage.writes, []);
});

test('session-based adapters use actual keys, weighted accuracy and independent career totals', () => {
  for (const [id,prefix] of [['design-layer-drill','design-layer-drill'],['jyunban-drill','junban-drill'],['organize-drill','organize-drill']]) {
    const storage = store({[`${prefix}-history-v1`]: [
      {count: 2, correct: 2, date: '2026-11-29T10:00:00Z'},
      {count: 8, correct: 1, date: '2026-11-30T12:00:00Z'},
      {count: null, correct: 99}, null],
    [`${prefix}-career-v1`]: {points: 420, correctCount: 21, hasPlayed: true}});
    const record = result(id, storage);
    assert.equal(record.recorded, true);
    assert.equal(value(record, '履歴内の回答'), 10);
    assert.equal(value(record, '履歴内の正答率'), 30);
    assert.equal(value(record, '累計ポイント'), 420);
    assert.equal(record.lastPlayed.time, Date.parse('2026-11-30T12:00:00Z'));
    assert.deepEqual(storage.writes, []);
  }
});

test('Shiten legacy records are merged without duplication or invented dates', () => {
  const record = result('shiten-drill', store({shiten_answered: [0,1,0], shiten_answered_sys2usr: [0,2],
    shiten_answered_usr2sys: [1], shiten_classified: [0,1], shiten_classified_results: {0:'correct',1:'wrong',2:'unknown'}}));
  assert.equal(value(record, 'システム→ユーザー'), 2);
  assert.equal(value(record, 'ユーザー→システム'), 1);
  assert.equal(value(record, '見分け問題の正答率'), 50);
  assert.equal(record.lastPlayed, null);
});

test('Zukai reports saved activities without treating scoring as a correct answer or clear', () => {
  const record = result('zukai-drill', store({'zukai-drill-progress-v1': {index: 2, progressByProblem: {
    one: {scored:true,selected:['a']}, two: {summary:'説明文'}, three: {revealed:true}, empty: {selected:[]}
  }}}));
  assert.equal(value(record, '採点済み'), 1);
  assert.equal(value(record, '文章を記入'), 1);
  assert.equal(value(record, '解答を表示'), 1);
  assert(!record.metrics.some(metric => metric.label.includes('正答率')));
  assert.equal(record.lastPlayed, null);
});

test('ThinkLab uses timestamped problem logs, not the intro-visited flag', () => {
  assert.equal(result('think-lab-from-buggy-code', store({'thinklab-visited': true})).recorded, false);
  const record = result('think-lab-from-buggy-code', store({bug_platform_learning_log: {
    p1: {problemId:'p1', attempts:3, cleared:true, startTime:12345, lastAttemptTime:67890},
    p2: {problemId:'p2', attempts:1, cleared:false, lastAttemptTime:90000},
    invalid: {problemId:'wrong', attempts:999, cleared:true}
  }}));
  assert.equal(value(record, 'クリア済み'), 1);
  assert.equal(value(record, '実行回数'), 4);
  assert.equal(record.lastPlayed.time, 90000);
});

test('Typing and communication retain their distinct metrics and training records', () => {
  const storage = store({typingGameHistory: [{accuracy:90,rank:'A',date:'2026-11-30T09:00:00Z'}],
    training_character_easy_history: [{score:40,date:'2026-12-01'}], wage_play_count: 7, wage: 1200,
    'commu-checker-history': [{date:'2026-11-29T08:00:00Z',r:'encoded',name:'not displayed'}],
    'commu-checker-training-history': {d1: {'week1-0':['2026-12-01','2026-12-01'], 'week1-1':'2026-11-30'}}});
  // These values are stored as decimal strings by the typing game, not quoted JSON strings.
  storage.map.set('wage_play_count','7'); storage.map.set('wage','1200');
  const typing = result('it-business-mail-typing', storage), commu = result('commu-checker', storage);
  assert.equal(value(typing, '累計プレイ'), 7);
  assert.equal(value(typing, '履歴内の平均正確性'), 90);
  assert.equal(value(typing, 'トレーニング履歴'), 1);
  assert.equal(typing.lastPlayed.precision, 'day');
  assert.equal(value(commu, '保存された診断'), 1);
  assert.equal(value(commu, '練習チェック'), 2);
  assert(!JSON.stringify(commu).includes('not displayed'));
  assert(!commu.metrics.some(metric => metric.label.includes('正答率')));
});

test('Report recognizes legacy chapter clears and constructs only known, unlocked resume routes', () => {
  const record = result('report-drill', store({
    'report-drill.pdf-incident.v1': {saveVersion:1,caseId:'watermark',phase:'complete',completed:true},
    'report-drill.approval-button.v1': {saveVersion:1,caseId:'approval-button',phase:'desk',history:[{time:540}]},
    'report-drill.bulk-import.v1': {saveVersion:1,caseId:'bulk-import',phase:'report',history:[{time:600}]}
  }));
  assert.equal(value(record, 'クリアした章'), 1);
  assert.equal(record.resumeHref, 'report-drill/?case=approval-button&enter=1');
  assert.equal(record.lastPlayed, null); // Scenario clocks are not real-world play times.
  const allCleared = result('report-drill', store({'report-drill.cleared-chapters.v1': Object.keys(cases)}));
  assert.equal(value(allCleared, 'クリアした章'), Object.keys(cases).length);
  assert.equal(allCleared.resumeHref, null);
  assert.equal(result('report-drill', store({'report-drill.pdf-incident.v1': {saveVersion:1,phase:'desk',settings:{instant:true}}})).recorded, false);
});

test('Design-block story stages match the published game; drafts are not treated as clears', () => {
  const record = result('design-block-drill', store({
    'design-block-drill.story.v1': {started:true,completedStages:[...stages.map(stage => stage.id),'invalid','01-01'],currentStage:'03-04'},
    'design-block-drill.v2.order-basics': {entries:{order:'a'},nodes:[{id:'a',x:0,y:0,operations:[]}]}
  }));
  assert.equal(value(record, 'ストーリーのクリア'), stages.length);
  assert.equal(value(record, '保存した設計図'), 1);
  assert.equal(record.resumeHref, 'design-block-drill/?mode=story');
  assert.equal(record.lastPlayed, null);
  const legacy = result('design-block-drill', store({'design-block-drill.story.v1': {
    started:true,completedStages:['02-04'],currentStage:'02-04',pendingClear:null
  }}));
  assert.equal(value(legacy, '現在のステージ'), '03-01');
});

test('malformed, partial and denied storage degrade independently and are never repaired or deleted', () => {
  const storage = store({'design-layer-drill-career-v1': {hasPlayed:true,points:25}});
  storage.map.set('design-layer-drill-history-v1','{bad JSON');
  storage.map.set('shiten_classified','{}');
  const before = [...storage.map];
  const records = collectProgress(items, storage);
  assert.equal(records[0].status, 'partial');
  assert.equal(value(records[0], '累計ポイント'), 25);
  assert.equal(records.find(record => record.id === 'shiten-drill').status, 'unreadable');
  assert.deepEqual([...storage.map], before);
  assert.deepEqual(storage.writes, []);
  assert(collectProgress(items, null).every(record => !record.recorded));
  assert.doesNotThrow(() => collectProgress(items, {getItem() { throw new Error('Denied'); }}));
  assert.equal(storedDate('2026-02-31'), null);
  assert.equal(storedDate('not-a-date'), null);
  assert.equal(storedDate(-1), null);
});

test('recent links are recorded separately, bounded and validated; suggestions do not invent play dates', () => {
  const storage = store({'design-block-drill.story.v1': {started:true,currentStage:'01-01',completedStages:[]}});
  let records = collectProgress(items, storage);
  assert.equal(resumeSuggestion(records, []).kind, 'saved');
  const before = storage.getItem('design-block-drill.story.v1');
  rememberOpen(storage, ids, 'report-drill', 100000);
  rememberOpen(storage, ids, 'report-drill', 200000);
  rememberOpen(storage, ids, 'https://evil.example', 300000);
  assert.deepEqual(storage.writes, [RECENT_KEY,RECENT_KEY]);
  assert.equal(storage.getItem('design-block-drill.story.v1'), before);
  assert.equal(recentOpens(storage, ids).length, 1);
  assert.equal(resumeSuggestion(records, recentOpens(storage, ids)).kind, 'opened');
  assert.equal(result('report-drill', storage).recorded, false);
  storage.map.set('design-layer-drill-history-v1', JSON.stringify([{count:1,correct:1,date:'2026-12-01T12:00:00Z'}]));
  records = collectProgress(items, storage);
  assert.equal(resumeSuggestion(records, recentOpens(storage, ids)).kind, 'recorded');
  assert.doesNotThrow(() => rememberOpen(null, ids, 'report-drill'));
});
