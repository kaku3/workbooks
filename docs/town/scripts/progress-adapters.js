// Read-only adapters. Keys and fields are verified against the published drills.
// Missing dates, unsaved results, and metrics from other games are never inferred.
const object = value => !!value && typeof value === 'object' && !Array.isArray(value);
const number = value => typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : null;
const count = value => Number.isSafeInteger(value) && value >= 0 ? value : null;
const text = value => typeof value === 'string' && value.trim().length > 0;
const ids = values => [...new Set(values.filter(value => count(value) !== null))];
const metric = (label, value, unit = '') => value === null ? null : {label, value, unit};

export function storedDate(value) {
  if (typeof value === 'number') return value > 0 && Number.isFinite(value) && !Number.isNaN(new Date(value).getTime()) ? {time: value, precision: 'time'} : null;
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}(T|$)/.test(value)) return null;
  const day = value.slice(0, 10), parsed = Date.parse(day + 'T00:00:00Z');
  if (!Number.isFinite(parsed) || new Date(parsed).toISOString().slice(0, 10) !== day) return null;
  const time = Date.parse(value.length === 10 ? value + 'T00:00:00Z' : value);
  return Number.isFinite(time) ? {time, precision: value.length === 10 ? 'day' : 'time', day} : null;
}
const latest = values => values.map(storedDate).filter(Boolean).sort((a,b) => b.time - a.time)[0] || null;

function reader(storage) {
  const errors = [];
  function json(key, shape) {
    let raw;
    try { raw = storage.getItem(key); } catch { errors.push(key); return null; }
    if (raw === null) return null;
    try {
      const value = JSON.parse(raw);
      if (!shape(value)) throw new Error('Unexpected saved shape');
      return value;
    } catch { errors.push(key); return null; }
  }
  return {
    errors,
    array: key => json(key, Array.isArray) || [],
    object: key => json(key, object) || {},
    integer(key) {
      try {
        const value = storage.getItem(key);
        return value !== null && /^\d+$/.test(value) && Number.isSafeInteger(Number(value)) ? Number(value) : null;
      } catch { errors.push(key); return null; }
    }
  };
}

function sessions(read, historyKey, careerKey) {
  const history = read.array(historyKey).filter(record => object(record) && count(record.count) > 0 &&
    count(record.correct) !== null && record.correct <= record.count);
  const career = read.object(careerKey);
  const answered = history.reduce((total, record) => total + record.count, 0);
  const correct = history.reduce((total, record) => total + record.correct, 0);
  const recorded = history.length > 0 || career.hasPlayed === true || number(career.points) > 0 || count(career.correctCount) > 0;
  return {
    recorded, lastPlayed: latest(history.map(record => record.date)),
    metrics: [metric('保存履歴', history.length, '回'), metric('履歴内の回答', answered, '問'),
      metric('履歴内の正答率', answered ? Math.round(correct / answered * 100) : null, '%'),
      metric('累計ポイント', number(career.points), 'pt'), metric('累計正解', count(career.correctCount), '問')],
    badge: number(career.points) !== null ? `${career.points} pt` : `${answered}問の回答`,
    note: '回答数・正答率は教材に保存されている履歴の範囲です。'
  };
}

function shiten(read) {
  const legacy = ids(read.array('shiten_answered'));
  const system = ids([...read.array('shiten_answered_sys2usr'), ...legacy.filter(id => id % 2 === 0)]);
  const user = ids([...read.array('shiten_answered_usr2sys'), ...legacy.filter(id => id % 2 !== 0)]);
  const results = read.object('shiten_classified_results');
  const answers = Object.entries(results).filter(([id,result]) => /^\d+$/.test(id) && ['correct','wrong'].includes(result));
  const classified = ids([...read.array('shiten_classified'), ...answers.map(([id]) => Number(id))]);
  const answered = system.length + user.length + classified.length;
  return {recorded: answered > 0, badge: `${answered}問の記録`,
    metrics: [metric('見分け問題', classified.length, '問'), metric('システム→ユーザー', system.length, '問'),
      metric('ユーザー→システム', user.length, '問'),
      metric('見分け問題の正答率', answers.length ? Math.round(answers.filter(([,result]) => result === 'correct').length / answers.length * 100) : null, '%')],
    note: '書き換え問題の正答率と日時は保存されていません。'};
}

function zukai(read) {
  const saved = read.object('zukai-drill-progress-v1');
  const entries = object(saved.progressByProblem) ? Object.values(saved.progressByProblem).filter(object) : [];
  const written = entry => text(entry.summary) || text(entry.findings);
  const revealed = entry => ['revealed','revealedReview','revealedCreate','revealedOnce'].some(key => entry[key] === true);
  const recorded = entries.some(entry => entry.scored === true || written(entry) || revealed(entry) ||
    (Array.isArray(entry.selected) && entry.selected.some(text)));
  const scored = entries.filter(entry => entry.scored === true).length;
  const writtenCount = entries.filter(written).length;
  const revealedCount = entries.filter(revealed).length;
  return {recorded, badge: scored ? `${scored}問採点済み` : writtenCount ? `${writtenCount}問記入済み` :
      revealedCount ? `解答表示 ${revealedCount}問` : '回答の下書き',
    metrics: [metric('採点済み', entries.filter(entry => entry.scored === true).length, '問'),
      metric('文章を記入', entries.filter(written).length, '問'), metric('解答を表示', entries.filter(revealed).length, '問')],
    note: '採点・記入・解答表示の保存状況です。正答率と日時は保存されていません。'};
}

function thinklab(read) {
  const entries = Object.entries(read.object('bug_platform_learning_log'))
    .filter(([id,value]) => object(value) && value.problemId === id && count(value.attempts) !== null).map(([,value]) => value);
  const cleared = entries.filter(value => value.cleared === true).length;
  return {recorded: entries.length > 0, badge: cleared ? `${cleared}問クリア` : '挑戦の記録あり',
    lastPlayed: latest(entries.flatMap(entry => [entry.lastAttemptTime, entry.clearTime, entry.startTime])),
    metrics: [metric('開始した問題', entries.length, '問'), metric('クリア済み', cleared, '問'),
      metric('実行回数', entries.reduce((sum,entry) => sum + entry.attempts, 0), '回')],
    note: '実行回数は正解数ではありません。'};
}

function typing(read) {
  const history = read.array('typingGameHistory').filter(record => object(record) && number(record.accuracy) !== null && record.accuracy <= 100);
  const playCount = read.integer('wage_play_count');
  const trainings = ['training_reactor_history','training_character_history',
    ...['easy','normal','hard'].map(level => `training_character_${level}_history`)]
    .flatMap(key => read.array(key)).filter(record => object(record) && number(record.score) !== null);
  const latestRecord = [...history].sort((a,b) => (storedDate(b.date)?.time || 0) - (storedDate(a.date)?.time || 0))[0];
  return {recorded: history.length > 0 || playCount > 0 || trainings.length > 0,
    badge: playCount > 0 || history.length ? `${playCount > 0 ? playCount : history.length}回プレイ` : `練習 ${trainings.length}回`,
    lastPlayed: latest([...history.map(record => record.date), ...trainings.map(record => record.timestamp || record.date)]),
    metrics: [metric('累計プレイ', playCount, '回'), metric('保存されたタイピング履歴', history.length, '回'),
      metric('履歴内の平均正確性', history.length ? Math.round(history.reduce((sum,r) => sum + r.accuracy, 0) / history.length) : null, '%'),
      metric('最新のランク', ['S','A','B','C','D','E'].includes(latestRecord?.rank) ? latestRecord.rank : null),
      metric('時給', read.integer('wage'), '円'), metric('トレーニング履歴', trainings.length, '回')],
    note: '平均正確性は保存されているタイピング履歴の平均です。'};
}

function commu(read) {
  const history = read.array('commu-checker-history').filter(record => object(record) && storedDate(record.date) && text(record.r));
  const training = read.object('commu-checker-training-history');
  const dates = Object.values(training).filter(object).flatMap(state => Object.values(state)
    .flatMap(entry => [...new Set(Array.isArray(entry) ? entry : [entry])]).filter(value => storedDate(value)?.precision === 'day'));
  return {recorded: history.length > 0 || dates.length > 0,
    badge: history.length ? `診断 ${history.length}回` : `練習 ${dates.length}件`,
    lastPlayed: latest([...history.map(record => record.date), ...dates]),
    metrics: [metric('保存された診断', history.length, '回'), metric('練習チェック', dates.length, '件'),
      metric('練習した日', new Set(dates).size, '日')], note: '診断に正答率はありません。練習はチェックした項目の件数です。'};
}

const chapters = ['watermark','approval-button','bulk-import'];
function report(read) {
  const cleared = new Set(read.array('report-drill.cleared-chapters.v1').filter(id => chapters.includes(id)));
  const saves = chapters.map(id => {
    const value = read.object(id === 'watermark' ? 'report-drill.pdf-incident.v1' : `report-drill.${id}.v1`);
    const valid = value.saveVersion === 1 && typeof value.phase === 'string' && (!value.caseId || value.caseId === id);
    const played = valid && (value.completed === true || value.phase === 'complete' ||
      (Array.isArray(value.history) && value.history.length > 0) || (Array.isArray(value.done) && value.done.length > 0) ||
      (Array.isArray(value.evidence) && value.evidence.length > 0) || (value.phase !== 'desk' && value.phase !== 'title'));
    if (valid && (value.completed === true || value.phase === 'complete')) cleared.add(id);
    return {id, value, played};
  });
  const firstUncleared = chapters.findIndex(id => !cleared.has(id));
  const ongoing = saves.find((save,index) => save.played && !cleared.has(save.id) &&
    save.value.phase !== 'gameover' && (firstUncleared === -1 || index <= firstUncleared));
  return {recorded: cleared.size > 0 || saves.some(save => save.played), badge: cleared.size ? `${cleared.size}章クリア` : '調査の記録あり',
    resumeHref: ongoing ? `report-drill/?case=${ongoing.id}&enter=1` : null,
    metrics: [metric('クリアした章', cleared.size, ' / 3章'), metric('進行記録のある章', saves.filter(save => save.played).length, '章')],
    note: '保存された章の状態を読み取っています。プレイ日時は保存されていません。'};
}

const blockDrills = ['order-basics','cancel-consistency','shared-stock','order-system',
  'approval-basics','approval-return','approval-retry','approval-system',
  'security-login','security-lock','security-session','security-system'];
const blockStages = ['00-01','00-02','00-03',...blockDrills.map((_,index) => `${String(Math.floor(index/4)+1).padStart(2,'0')}-0${index%4+1}`)];
const allBlockDrills=[...blockDrills,'tutorial-system','tutorial-transition','tutorial-processing'];
function blocks(read) {
  const story = read.object('design-block-drill.story.v1');
  const cleared = new Set((Array.isArray(story.completedStages) ? story.completedStages : []).filter(id => blockStages.includes(id)));
  const started = story.started === true || cleared.size > 0;
  // Match the game's read-only normalization for saves from the old two-chapter ending.
  const currentStage = story.currentStage === '02-04' && cleared.has('02-04') && !story.pendingClear ? '03-01' : story.currentStage;
  const drafts = allBlockDrills.filter(id => {
    const graph = read.object(`design-block-drill.v2.${id}`);
    return Array.isArray(graph.nodes) && graph.nodes.length > 0 && object(graph.entries) &&
      graph.nodes.every(node => object(node) && text(node.id) && Number.isFinite(node.x) && Number.isFinite(node.y) && Array.isArray(node.operations));
  });
  return {recorded: started || drafts.length > 0, badge: started ? `${cleared.size}ステージクリア` : `設計図 ${drafts.length}件`,
    resumeHref: started ? 'design-block-drill/?mode=story' : null,
    metrics: [metric('ストーリーのクリア', cleared.size, ` / ${blockStages.length}ステージ`),
      metric('現在のステージ', started && blockStages.includes(currentStage) ? currentStage : null),
      metric('保存した設計図', drafts.length, '件')],
    note: '設計図の保存件数はクリア数ではありません。プレイ日時は保存されていません。'};
}

function explanation(read) {
  const history=read.array('clearer-explanation-drill.sessions.v1').filter(record=>object(record)&&text(record.id)&&
    storedDate(record.finishedAt)&&[5,10].includes(record.count)&&count(record.correct)!==null&&record.correct<=record.count);
  const answered=history.reduce((total,record)=>total+record.count,0),correct=history.reduce((total,record)=>total+record.correct,0);
  return {recorded:history.length>0,lastPlayed:latest(history.map(record=>record.finishedAt)),badge:`${history.length}回の業務記録`,
    metrics:[metric('完了した業務',history.length,'回'),metric('履歴内の回答',answered,'問'),
      metric('履歴内の正答率',answered?Math.round(correct/answered*100):null,'%')],
    note:'回答数・正答率は教材に保存されている業務記録の範囲です。'};
}

const adapters = {
  'clearer-explanation-drill': explanation,
  'design-layer-drill': read => sessions(read, 'design-layer-drill-history-v1','design-layer-drill-career-v1'),
  'jyunban-drill': read => sessions(read, 'junban-drill-history-v1','junban-drill-career-v1'),
  'organize-drill': read => sessions(read, 'organize-drill-history-v1','organize-drill-career-v1'),
  'shiten-drill': shiten, 'zukai-drill': zukai, 'think-lab-from-buggy-code': thinklab,
  'it-business-mail-typing': typing, 'commu-checker': commu, 'report-drill': report, 'design-block-drill': blocks
};

export function workbookId(href) { return href.split(/[?#]/)[0].replace(/\/+$/, ''); }

export function collectProgress(items, storage) {
  return items.map(item => {
    const id = workbookId(item.href), adapter = adapters[id];
    const result = {...item, id, recorded: false, metrics: [], lastPlayed: null, badge: '', resumeHref: null};
    if (!adapter) return {...result, status: 'unrecorded', note: id === 'learn-with-ai' ?
      'この教材には進捗を保存する機能がありません。' : 'この教材の保存記録にはまだ対応していません。'};
    if (!storage) return {...result, status: 'unavailable', note: 'このブラウザでは保存記録を読み取れません。'};
    const read = reader(storage);
    try {
      Object.assign(result, adapter(read));
      result.metrics = result.recorded ? result.metrics.filter(Boolean) : [];
      result.status = read.errors.length ? (result.recorded ? 'partial' : 'unreadable') : result.recorded ? 'recorded' : 'empty';
    } catch {
      result.status = 'unreadable';
      result.metrics = []; result.recorded = false; result.badge = '';
    }
    return result;
  });
}
