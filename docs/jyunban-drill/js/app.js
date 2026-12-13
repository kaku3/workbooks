void import(new URL(location.pathname.includes('/src/')?'../../27_town/src/scripts/atelier-tickets.js':'../town/scripts/atelier-tickets.js',location.href)).catch(()=>{});
const drillAudio=import(new URL(location.pathname.includes('/src/')?'../../27_town/src/scripts/audio/drill-audio.js':'../town/scripts/audio/drill-audio.js',location.href)).then(module=>module.installDrillAudio({workbookId:'jyunban-drill'})).catch(()=>null);
void import(new URL(location.pathname.includes('/src/')?'../../27_town/src/scripts/room-scene.js':'../town/scripts/room-scene.js',location.href))
  .then(module=>module.mountRoomScene({profile:'atelier'})).catch(()=>{});
function soundCall(method,...args){const at=performance.now();void drillAudio.then(sound=>{if(method!=='playEvent'||performance.now()-at<300)sound?.[method](...args);}).catch(()=>{});}
(() => {
  'use strict';
// The town module owns its own save; workbook progress stays independent.
const townCoinModule=import(new URL(location.pathname.includes('/src/')?'../../27_town/src/scripts/gacha-state.js':'../town/scripts/gacha-state.js',location.href)).then(module=>{
  module.configureCoinNotice({workbookId:'jyunban-drill',townURL:new URL(location.pathname.includes('/src/')?'../../27_town/src/':'../town/',location.href)});return module;
}).catch(()=>null);
function rewardTownCoin(correct,count){const date=new Date();townCoinModule.then(module=>module?.rewardWorkbook('jyunban-drill',{correct,count},date)).catch(()=>{/* A storage failure must not interrupt a lesson. */});}

  const STORAGE_KEY = 'junban-drill-history-v1';
  const CAREER_STORAGE_KEY = 'junban-drill-career-v1';
  const ATTENDANCE_STORAGE_KEY = 'junban-drill-attendance-v1';
  const ADAPTIVE_STORAGE_KEY = 'junban-drill-adaptive-v1';
  let adaptive;
  try { adaptive=JunbanAdaptive.normalize(JSON.parse(localStorage.getItem(ADAPTIVE_STORAGE_KEY)||'null')); } catch { adaptive=JunbanAdaptive.normalize(); }
  function saveAdaptive(){try{localStorage.setItem(ADAPTIVE_STORAGE_KEY,JSON.stringify(adaptive));}catch{}}
  const $ = (selector) => document.querySelector(selector);
  const $$ = (selector) => [...document.querySelectorAll(selector)];
  const state = { problems: [], careerConfig: null, attendanceDays: [], calendarYear: new Date().getFullYear(), calendarMonth: new Date().getMonth(), category: 'すべて', count: 5, questions: [], index: 0, startedAt: 0, questionStartedAt: 0, timerId: null, order: [], answers: [], dragIndex: null, finished: false, sessionType: 'practice', sessionId: '', dailyDate: '', earnedPoints: 0, earnedMilestones: [], hintsUsed: 0, hintUsed: false };
  let board, navigation;
  state.collection=adaptive.preferredCollection;state.workProblems=[];state.everydayProblems=[];state.targetCount=5;state.selectionMode='adaptive';state.sessionCollection=state.collection;
  state.pausedAt=0;state.pausedMs=0;state.answered=false;
  const views = { start: $('#start-view'), quiz: $('#quiz-view'), result: $('#result-view') };
  const descriptions = {
    '説明の順番': ['説明の順番を整える', '目的から詳細へ。読み手が迷わない説明の流れを考えます。'],
    '文章の順番': ['文章の流れを整える', '出来事や処理のつながりを読み取り、自然な順番を考えます。']
  };

  function shuffle(items) {
    const result = [...items];
    for (let i = result.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [result[i], result[j]] = [result[j], result[i]]; }
    return result;
  }
  function formatTime(seconds) { const s = Math.max(0, Math.floor(seconds)); return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; }
  function elapsed() { return ((state.pausedAt || Date.now()) - state.startedAt - state.pausedMs) / 1000; }
  function getHistory() { try { const value = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]'); return Array.isArray(value) ? value : []; } catch { return []; } }
  function saveHistory(record) { const history = getHistory(); history.unshift(record); try { localStorage.setItem(STORAGE_KEY, JSON.stringify(history.slice(0, 100))); } catch {} }
  function correctOnlyAverage(record) {
    if (Array.isArray(record.answers)) {
      const durations = record.answers.filter(answer => answer.correct && Number.isFinite(answer.duration)).map(answer => answer.duration);
      return durations.length ? Math.round(durations.reduce((sum, duration) => sum + duration, 0) / durations.length) : null;
    }
    return Number.isFinite(record.average) ? record.average : null;
  }
  function saveCareer(career) { try { localStorage.setItem(CAREER_STORAGE_KEY, JSON.stringify(career)); } catch { /* Keep the drill usable when storage is unavailable. */ } }
  function getCareer() {
    try {
      const stored = JSON.parse(localStorage.getItem(CAREER_STORAGE_KEY) || 'null');
      if (stored && stored.version === 1) return {
        version: 1, points: Number(stored.points) || 0, correctCount: Number(stored.correctCount) || 0,
        milestones: Array.isArray(stored.milestones) ? stored.milestones : [],
        processedEvents: Array.isArray(stored.processedEvents) ? stored.processedEvents : [],
        dailyCompletedDates: Array.isArray(stored.dailyCompletedDates) ? stored.dailyCompletedDates : [],
        hasPlayed: Boolean(stored.hasPlayed)
      };
    } catch { /* Initialize from any intact history below. */ }
    const history = getHistory();
    const correctCount = history.reduce((sum, record) => sum + (Array.isArray(record.answers) ? record.answers.filter(answer => answer.correct).length : 0), 0);
    const milestones = state.careerConfig ? state.careerConfig.rewards.milestones.filter(item => correctCount >= item.correct).map(item => item.correct) : [];
    const points = correctCount * (state.careerConfig?.rewards.practiceCorrect || 0) + (state.careerConfig?.rewards.milestones.filter(item => milestones.includes(item.correct)).reduce((sum, item) => sum + item.bonus, 0) || 0);
    const migrated = { version: 1, points, correctCount, milestones, processedEvents: [], dailyCompletedDates: [], hasPlayed: history.length > 0 };
    saveCareer(migrated);
    return migrated;
  }
  function localDateKey(date = new Date()) {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  }
  function loadAttendanceDays() {
    let savedDays = [];
    try {
      const days = JSON.parse(localStorage.getItem(ATTENDANCE_STORAGE_KEY) || '[]');
      if (Array.isArray(days)) savedDays = days.filter(day => typeof day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(day));
    } catch { /* Merge with completed sessions even when attendance storage is malformed. */ }
    const historyDays = getHistory().map(record => localDateKey(new Date(record.date)));
    const allDays = [...new Set([...savedDays, ...historyDays])].sort();
    if (allDays.length !== savedDays.length) { try { localStorage.setItem(ATTENDANCE_STORAGE_KEY, JSON.stringify(allDays)); } catch { /* The in-memory calendar still works. */ } }
    return allDays;
  }
  function markAttendance(date = localDateKey()) {
    if (state.attendanceDays.includes(date)) return;
    state.attendanceDays.push(date); state.attendanceDays.sort();
    try { localStorage.setItem(ATTENDANCE_STORAGE_KEY, JSON.stringify(state.attendanceDays)); } catch { /* Keep the current page state usable. */ }
    renderAttendanceCalendar();
  }
  function renderAttendanceCalendar() {
    const { calendarYear: year, calendarMonth: month } = state;
    const monthLabel = `${year}年${month + 1}月`;
    const monthPrefix = `${year}-${String(month + 1).padStart(2, '0')}-`;
    $('#attendance-month').textContent = monthLabel;
    $('#attendance-count').textContent = `今月の回答日数 ${state.attendanceDays.filter(day => day.startsWith(monthPrefix)).length}日`;
    const calendar = $('#attendance-calendar');
    const weekdayRow = document.createElement('div'); weekdayRow.className = 'calendar-week calendar-weekdays'; weekdayRow.setAttribute('role', 'row');
    ['日', '月', '火', '水', '木', '金', '土'].forEach(day => {
      const weekday = document.createElement('div'); weekday.className = 'calendar-weekday'; weekday.setAttribute('role', 'columnheader'); weekday.textContent = day; weekdayRow.appendChild(weekday);
    });
    const cells = [];
    const firstWeekday = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cellCount = Math.ceil((firstWeekday + daysInMonth) / 7) * 7;
    const today = localDateKey();
    for (let index = 0; index < cellCount; index++) {
      const dayNumber = index - firstWeekday + 1;
      if (dayNumber < 1 || dayNumber > daysInMonth) {
        const empty = document.createElement('div'); empty.className = 'calendar-empty'; empty.setAttribute('aria-hidden', 'true'); cells.push(empty); continue;
      }
      const date = `${monthPrefix}${String(dayNumber).padStart(2, '0')}`;
      const attended = state.attendanceDays.includes(date);
      const cell = attended ? document.createElement('button') : document.createElement('div');
      if (attended) cell.type = 'button';
      cell.className = `calendar-day${attended ? ' is-attended is-clickable' : ''}${date === today ? ' is-today' : ''}`;
      cell.setAttribute('role', 'gridcell'); cell.setAttribute('aria-label', `${date} ${attended ? '記録を表示' : '回答なし'}`);
      const number = document.createElement('span'); number.textContent = String(dayNumber); cell.appendChild(number); cells.push(cell);
      if (attended) cell.addEventListener('click', () => openDailyRecords(date));
    }
    calendar.replaceChildren(weekdayRow);
    for (let index = 0; index < cells.length; index += 7) {
      const row = document.createElement('div'); row.className = 'calendar-week'; row.setAttribute('role', 'row');
      row.append(...cells.slice(index, index + 7)); calendar.appendChild(row);
    }
  }
  function shiftAttendanceMonth(offset) {
    const next = new Date(state.calendarYear, state.calendarMonth + offset, 1);
    state.calendarYear = next.getFullYear(); state.calendarMonth = next.getMonth(); renderAttendanceCalendar();
  }
  let dailyRecordOpener = null;
  function openDailyRecords(date) {
    const modal = $('#daily-record-modal'), content = $('#daily-record-content');
    const dateObject = new Date(`${date}T12:00:00`);
    $('#daily-record-title').textContent = `${dateObject.toLocaleDateString('ja-JP', { year: 'numeric', month: 'long', day: 'numeric' })}の記録`;
    content.replaceChildren();
    const sessions = getHistory().filter(record => localDateKey(new Date(record.date)) === date).sort((a, b) => new Date(b.date) - new Date(a.date));
    if (!sessions.length) {
      const note = document.createElement('p'); note.className = 'daily-record-empty';
      note.textContent = 'この日は問題に回答しました。セッションを最後まで完了した記録はありません。'; content.appendChild(note);
    } else {
      sessions.forEach(record => {
        const session = document.createElement('article'); session.className = 'daily-session';
        const heading = document.createElement('div'); heading.className = 'daily-session-heading';
        const sessionDate = new Date(record.date);
        const title = document.createElement('strong'); title.textContent = `${sessionDate.toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit' })}　${record.category}`;
        const score = document.createElement('span'); score.className = 'daily-session-score'; score.textContent = `${record.correct}/${record.count}問・${record.accuracy}%`;
        heading.append(title, score);
        const stats = document.createElement('p'); stats.className = 'daily-session-stats';
        const avg = correctOnlyAverage(record);
        stats.textContent = `所要時間 ${formatTime(record.duration)} ・ 正解した問題の平均 ${avg == null ? '—' : `${avg}秒`}`;
        session.append(heading, stats);
        if (Array.isArray(record.answers) && record.answers.length) {
          const answers = document.createElement('ul'); answers.className = 'daily-session-answers';
          record.answers.forEach(answer => {
            const item = document.createElement('li'); item.className = answer.correct ? 'is-correct' : 'is-incorrect';
            const problem = state.problems.find(question => question.id === answer.id);
            const result = document.createElement('span'); result.className = 'daily-answer-result'; result.textContent = answer.correct ? '○' : '×';
            const name = document.createElement('span'); name.className = 'daily-answer-name'; name.textContent = problem ? problem.title : `問題 ${answer.id}`;
            const duration = document.createElement('span'); duration.className = 'daily-answer-duration'; duration.textContent = `${Math.round(answer.duration)}秒`;
            item.append(result, name, duration); answers.appendChild(item);
          });
          session.appendChild(answers);
        }
        content.appendChild(session);
      });
    }
    dailyRecordOpener = document.activeElement;
    modal.hidden = false; modal.showModal(); $('#daily-record-close').focus();
  }
  function closeDailyRecords() {
    $('#daily-record-modal').close(); $('#daily-record-modal').hidden = true;
    if (dailyRecordOpener?.isConnected) dailyRecordOpener.focus();
  }
  function getDailyQuestion(dateKey = localDateKey()) {
    if (!state.workProblems.length) return null;
    const [year, month, day] = dateKey.split('-').map(Number);
    const dayNumber = Date.UTC(year, month - 1, day) / 86400000;
    const index = (Math.imul(dayNumber, 2654435761) >>> 0) % state.workProblems.length;
    return state.workProblems[index];
  }
  function recordAnswerReward({ eventId, correct, isDaily = false, date = '' }) {
    if (!state.careerConfig) return { points: 0, milestones: [] };
    const career = getCareer();
    if (career.processedEvents.includes(eventId) || (isDaily && career.dailyCompletedDates.includes(date))) {
      // Clearing session history allows a daily retry, but the same daily reward is only paid once.
      if (isDaily && !career.dailyCompletedDates.includes(date)) {
        career.dailyCompletedDates.push(date);
        career.dailyCompletedDates = [...new Set(career.dailyCompletedDates)].slice(-1000);
        saveCareer(career);
      }
      return { points: 0, milestones: [] };
    }
    career.processedEvents.push(eventId);
    career.processedEvents = career.processedEvents.slice(-2000);
    if (isDaily) {
      career.dailyCompletedDates.push(date);
      career.dailyCompletedDates = [...new Set(career.dailyCompletedDates)].slice(-1000);
    }
    let points = 0;
    const earnedMilestones = [];
    if (correct) {
      career.correctCount++;
      points = isDaily ? state.careerConfig.rewards.dailyCorrect : state.careerConfig.rewards.practiceCorrect;
      career.points += points;
      state.careerConfig.rewards.milestones.forEach(milestone => {
        if (career.correctCount >= milestone.correct && !career.milestones.includes(milestone.correct)) {
          career.milestones.push(milestone.correct);
          career.points += milestone.bonus;
          points += milestone.bonus;
          earnedMilestones.push(milestone.correct);
        }
      });
    }
    saveCareer(career);
    return { points, milestones: earnedMilestones };
  }
  function setView(name) { $('#inlineRecords').hidden=name==='quiz'; Object.entries(views).forEach(([key, el]) => { el.hidden = key !== name; }); }
  function updateSetup() {
    const practice = $('.practice');
    practice.classList.remove('category-explanation', 'category-text');
    practice.classList.toggle('count-five', state.count === 5);
    practice.classList.toggle('count-ten', state.count === 10);
    $('#start-description').textContent=state.collection==='everyday'?'身近な4行から。答えに合わせて、少しずつ手ごたえが変わります。':'仕事・ITの文章で、出来事や処理の順番を考えます。';
    $$('[data-collection]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.collection===state.collection)));
  }
  function selectCollection(collection){
    if(!views.quiz.hidden&&!state.finished)return;
    state.collection=collection==='work'?'work':'everyday';adaptive.preferredCollection=state.collection;saveAdaptive();updateSetup();
  }
  function setCountControlsDisabled(disabled) {
    $('#start5-button').disabled = disabled;
    $('#start10-button').disabled = disabled;
    $$('[data-collection]').forEach(button=>button.disabled=disabled);$('#menuWork').disabled=disabled;
  }
  function renderDailyChallenge() {
    $('#result-daily-button').hidden=true;
    const section = $('#daily-challenge');
    if (!state.careerConfig) { section.hidden = true; return; }
    const career = getCareer();
    if (!career.hasPlayed) { section.hidden = true; return; }
    const date = localDateKey();
    const question = getDailyQuestion(date);
    const completed = career.dailyCompletedDates.includes(date);
    $('#result-daily-button').hidden=completed;
    $('#result-daily-button').parentElement.classList.toggle('has-daily',!completed);
    section.hidden = false;
    $('#daily-category').textContent = question ? question.category : '';
    $('#daily-description').textContent = completed ? '今日の1問は完了しました。明日また挑戦できます。' : `今日だけの問題です。正解すると${state.careerConfig.rewards.dailyCorrect}ptが加算されます。`;
    const button = $('#daily-start-button');
    button.disabled = completed || !question || (!views.quiz.hidden && !state.finished);
    button.innerHTML = completed ? '今日の1問は完了しました' : '今日の1問に挑戦 <span aria-hidden="true">→</span>';
  }
  function renderCareer() {
    const section = $('.career-section');
    if (!state.careerConfig) { section.hidden = true; return; }
    const career = getCareer();
    const nextMilestone = state.careerConfig.rewards.milestones.find(item => item.correct > career.correctCount);
    const milestonePrompt = $('#milestone-prompt');
    milestonePrompt.hidden = !nextMilestone;
    if (nextMilestone) {
      const remaining = nextMilestone.correct - career.correctCount;
      milestonePrompt.textContent = `あと ${remaining} 問正解でボーナス ${nextMilestone.bonus} pt Get`;
    }
    let stageIndex = 0;
    const stages = state.careerConfig.stages;
    stages.forEach((stage, index) => { if (career.points >= stage.points) stageIndex = index; });
    const stage = stages[stageIndex], next = stages[stageIndex + 1];
    const careerImage = `assets/career/${String(stageIndex + 1).padStart(2, '0')}.png`;
    section.style.backgroundImage = `linear-gradient(180deg,transparent calc(100% - 3px),rgba(13,28,29,.5) 100%),url("${careerImage}")`;
    $('#career-stage-label').textContent = `キャリア ${stageIndex + 1}/${stages.length}`;
    $('#career-title').textContent = stage.title;
    $('#career-points').textContent = `${career.points} pt`;
    $('#career-story').textContent = stage.story;
    $('#career-room').textContent = stage.room;
    const progress = next ? Math.max(0, Math.min(100, Math.round((career.points - stage.points) / (next.points - stage.points) * 100))) : 100;
    $('#career-progress-fill').style.width = `${progress}%`;
    $('#record-points').textContent=`${career.points} pt`;$('#record-stage').textContent=stage.title;
    $('#record-progress').style.width=`${progress}%`;
    $('#record-next').textContent=next?`次のキャリアまであと${next.points-career.points} pt`:'すべてのキャリアに到達';
    $('#career-progress').setAttribute('aria-valuenow', String(progress));
    $('#career-next').textContent = next ? `次のキャリアまであと${next.points - career.points} pt` : 'これまでのキャリアがすべて開きました。ポイントはこれからも積み重なります。';
  }
  function appendNextQuestion(){
    const pool=state.sessionCollection==='everyday'?state.everydayProblems:state.workProblems;
    const question=JunbanAdaptive.pick(pool,adaptive,state.sessionCollection,state.questions.map(item=>item.id));
    if(!question)return false;
    state.questions.push(question);adaptive=JunbanAdaptive.noteQuestion(adaptive,state.sessionCollection,question);saveAdaptive();return true;
  }
  function startSession(existingQuestions, sessionType = 'practice', dailyDate = '') {
    clearInterval(state.timerId);
    state.selectionMode=sessionType==='daily'?'daily':existingQuestions?'replay':'adaptive';
    state.sessionCollection=sessionType==='daily'?'work':existingQuestions?(existingQuestions[0]?.collection||'work'):state.collection;
    state.targetCount=existingQuestions?existingQuestions.length:state.count;
    state.questions=existingQuestions?[...existingQuestions]:[];
    if(state.selectionMode==='adaptive')appendNextQuestion();
    if (!state.questions.length) { alert('この種類の問題がありません。'); return; }
    soundCall('startSession');
    setCountControlsDisabled(true);
    state.sessionType = sessionType; state.dailyDate = dailyDate; state.sessionId = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
    state.earnedPoints = 0; state.earnedMilestones = []; state.hintsUsed = 0;
    $('#daily-start-button').disabled = true;
    state.index = 0; state.answers = []; state.finished = false; state.pausedAt=0;state.pausedMs=0;state.startedAt = Date.now(); state.questionStartedAt = Date.now(); state.timerId = setInterval(() => { $('#timer').textContent = formatTime(elapsed()); }, 250);
    setView('quiz'); renderQuestion();
    $('.practice').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function renderQuestion() {
    dispatchEvent(new CustomEvent('workbook:room-question'));
    state.answered=false;$('#next-question').hidden=true;
    const q = state.questions[state.index]; state.order = shuffle(q.sentences.map((_, i) => i));
    if(state.order.every((value,index)=>value===index))[state.order[0],state.order[1]]=[state.order[1],state.order[0]];
    state.initialOrder=[...state.order]; state.dragIndex = null; state.questionStartedAt = Date.now();
    $('#question-counter').textContent = `問題 ${state.index + 1} / ${state.targetCount}`; $('#progress-bar').style.width = `${state.index / state.targetCount * 100}%`;
    $('#task-prompt').textContent=state.sessionCollection==='everyday'?'出来事が起きた順に、4行を並べてください。':'次の文章を、伝わる順番に並べ替えてください。';
    $('#question-title').textContent = q.title; $('#feedback').hidden = true; $('#submit-answer').hidden = false; $('#submit-answer').disabled = false; $('#reset-order').hidden = false; $('#reset-order').disabled = false; $('#quiz-actions').hidden = false;
    state.hintUsed = false;
    $('#hint-button').disabled = false; $('#hint-button').setAttribute('aria-expanded', 'false'); $('#hint-button').title = 'ヒント（使用すると-1 pt）';
    $('#hint-content').textContent = ''; $('#hint-content').hidden = true;
    $('#hint-penalty-flash').classList.remove('is-visible'); updatePotentialPoints();
    renderOrder();
  }
  function updatePotentialPoints() {
    if (!state.careerConfig) { $('#answer-points').textContent = '0 pt'; return; }
    const career = getCareer();
    const rewards = state.careerConfig.rewards;
    let points = state.sessionType === 'daily' ? rewards.dailyCorrect : rewards.practiceCorrect;
    const nextCorrectCount = career.correctCount + 1;
    rewards.milestones.forEach(milestone => {
      if (nextCorrectCount >= milestone.correct && !career.milestones.includes(milestone.correct)) points += milestone.bonus;
    });
    if (state.hintUsed) points -= 1;
    $('#answer-points').textContent = `${points > 0 ? '+' : ''}${points} pt`;
  }
  function showHint() {
    if (state.hintUsed || state.answered || state.finished || navigation?.isOpen()) return;
    state.hintUsed = true; state.hintsUsed++;
    const hint = $('#hint-content');
    hint.textContent = state.questions[state.index].explanation || 'この問題の解説はありません。';
    hint.hidden = false;
    $('#hint-button').disabled = true; $('#hint-button').setAttribute('aria-expanded', 'true'); $('#hint-button').title = 'ヒント使用済み（-1 pt）';
    updatePotentialPoints();
    const penaltyFlash = $('#hint-penalty-flash'); penaltyFlash.classList.remove('is-visible'); void penaltyFlash.offsetWidth; penaltyFlash.classList.add('is-visible');
    if (state.careerConfig) {
      const career = getCareer(); career.points -= 1; saveCareer(career);
      state.earnedPoints -= 1; renderCareer();
    }
  }
  function renderOrder(animate=true) { board.render(state.questions[state.index].sentences,state.order,animate); }
  function pauseClock(){if(state.startedAt&&!state.finished&&!state.pausedAt)state.pausedAt=Date.now();}
  function resumeClock(){if(!state.pausedAt)return;const gap=Date.now()-state.pausedAt;state.pausedMs+=gap;if(!state.answered)state.questionStartedAt+=gap;state.pausedAt=0;}
  function submitAnswer() {
    if(state.answered||state.finished||navigation?.isOpen())return;state.answered=true;
    const q = state.questions[state.index];
    const correct = state.order.every((sentenceIndex, position) => sentenceIndex === position);
    soundCall('playEvent',correct?'answer.correct':'answer.incorrect');
    const duration = (Date.now() - state.questionStartedAt) / 1000;
    markAttendance();
    state.answers.push({ id: q.id, title: q.title, category: q.category, collection:state.sessionCollection,difficulty:q.difficulty||2,difficultyVersion:q.difficultyVersion||1, correct, duration, hintUsed: state.hintUsed, submittedOrder: [...state.order], correctOrder: q.sentences.map((_, i) => i), explanation: q.explanation, sentences: q.sentences });
    if(state.selectionMode==='adaptive'){
      adaptive=JunbanAdaptive.applyAnswer(adaptive,state.sessionCollection,{eventId:`${state.sessionId}:${state.index}`,correct,hintUsed:state.hintUsed});saveAdaptive();
    }
    const reward = recordAnswerReward({
      eventId: state.sessionType === 'daily' ? `daily:${state.dailyDate}` : `${state.sessionId}:${state.index}`,
      correct, isDaily: state.sessionType === 'daily', date: state.dailyDate
    });
    state.earnedPoints += reward.points;
    state.earnedMilestones.push(...reward.milestones);
    $('#submit-answer').disabled = true; $('#reset-order').disabled = true; $('#hint-button').disabled = true;
    board.lock(correct);
    JunbanBoard.feedback($('#feedback'),{correct,sentences:q.sentences,explanation:q.explanation});
    $('#quiz-actions').hidden=true;$('#next-question').hidden=false;
    $('#next-question').textContent=state.index+1===state.targetCount?'結果を見る →':'次の問題へ →';
    const heading=$('#feedback .outcome-copy b');heading.tabIndex=-1;heading.focus({preventScroll:true});
    heading.scrollIntoView({block:'start',behavior:'instant'});
  }
  function nextQuestion(){if(!state.answered||state.finished||navigation?.isOpen())return;state.index++;if(state.index>=state.targetCount)finishSession();else{if(state.selectionMode==='adaptive'&&!appendNextQuestion()){finishSession();return;}renderQuestion();$('#question-title').tabIndex=-1;$('#question-title').focus();}}
  function resetHome(){clearInterval(state.timerId);state.finished=true;state.startedAt=0;state.pausedAt=0;setCountControlsDisabled(false);setView('start');renderDailyChallenge();renderCareer();$('#start5-button').focus();}
  function finishSession() {
    soundCall('completeSession');
    if(state.finished)return;
    clearInterval(state.timerId); state.finished = true; const total = state.answers.length; const correct = state.answers.filter(a => a.correct).length; const duration = Math.round(elapsed());
    const correctAnswers = state.answers.filter(answer => answer.correct);
    const averageCorrect = correctAnswers.length ? Math.round(correctAnswers.reduce((sum, answer) => sum + answer.duration, 0) / correctAnswers.length) : null;
    const record = { date: new Date().toISOString(), category: '説明・文章の順番',collection:state.sessionCollection,selectionMode:state.selectionMode, count: total, correct, accuracy: Math.round(correct / total * 100), duration, average: averageCorrect, answers: state.answers.map(a => ({ id: a.id, correct: a.correct, duration: a.duration, hintUsed: a.hintUsed,difficulty:a.difficulty,difficultyVersion:a.difficultyVersion })) };
    record.type=state.sessionType;record.timingVersion=2;record.answerDuration=state.answers.reduce((sum,answer)=>sum+answer.duration,0);
    saveHistory(record);
    rewardTownCoin(correct,total);
    if (state.sessionType === 'practice' && state.careerConfig) { const career = getCareer(); career.hasPlayed = true; saveCareer(career); }
    renderDailyChallenge(); renderCareer();
    $('#result-accuracy').textContent = `${record.accuracy}%`; $('#result-time').textContent = formatTime(duration); $('#result-average').textContent = averageCorrect == null ? '—' : `${averageCorrect}秒`;
    $('#result-points').textContent = `${state.earnedPoints > 0 ? '+' : ''}${state.earnedPoints} pt`;
    $('#again-button').hidden = false; $('#again10-button').hidden = false; $('#same-again-button').hidden = state.sessionType === 'daily';
    const papers=$('#finished-papers');papers.replaceChildren();state.answers.forEach((answer,index)=>{const paper=document.createElement('span');paper.className='result-paper';paper.style.setProperty('--i',index);paper.style.setProperty('--n',state.answers.length);paper.style.setProperty('--tilt',`${(index%3-1)*5}deg`);papers.append(paper);});
    $('#result-message').textContent = '繰り返すうちに、少しずつ見えてきます。';
    $('#result-score').textContent=`正解 ${correct}/${total}問`;
    const levelNames=state.sessionCollection==='everyday'?['','流れをつかむ','つながりを考える','少し立ち止まって読む']:['','入門','標準','応用'];
    $('#result-difficulty').textContent='今回の問題：'+[1,2,3].map(level=>{const count=state.answers.filter(answer=>answer.difficulty===level).length;return count?`${levelNames[level]} ${count}問`:'';}).filter(Boolean).join('／');
    setCountControlsDisabled(false);
    $('#review-list').hidden = true; $('#review-list').innerHTML = ''; updateReviewToggle(); setView('result'); renderHistory(); $('#progress-bar').style.width = '100%';
  }
  function updateReviewToggle() {
    const list = $('#review-list');
    $('#review-button').setAttribute('aria-expanded', String(!list.hidden));
    $('#review-chevron').textContent = list.hidden ? '›' : '⌄';
  }
  function showReview() {
    const list = $('#review-list'); list.hidden = !list.hidden;
    updateReviewToggle();
    if (list.hidden) return;
    list.innerHTML = '';
    const header = document.createElement('div'); header.className = 'review-header';
    const heading = document.createElement('h4'); heading.textContent = '解答一覧と解説'; header.appendChild(heading);
    list.appendChild(header);
    const hasIncorrect = state.answers.some(answer => !answer.correct);
    let currentFilter = hasIncorrect ? 'incorrect' : 'all';
    const renderItems = filter => {
      const items = list.querySelectorAll('.review-item');
      items.forEach(item => item.remove());
      const filteredAnswers = filter === 'all' ? state.answers : state.answers.filter(answer => filter === 'correct' ? answer.correct : !answer.correct);
      if (!filteredAnswers.length) {
        const empty = document.createElement('p'); empty.className = 'review-empty'; empty.textContent = filter === 'correct' ? '正解した問題はありません。' : filter === 'incorrect' ? '不正解の問題はありません。' : '表示できる問題がありません。'; list.appendChild(empty); return;
      }
      filteredAnswers.forEach(answer => {
        const item = document.createElement('article'); item.className = `review-item ${answer.correct ? 'review-correct' : 'review-incorrect'}`;
        const heading = document.createElement('div'); heading.className = 'review-heading';
        const status = document.createElement('span'); status.className = 'review-status'; status.textContent = answer.correct ? '○ 正解' : '× 不正解';
        const title = document.createElement('strong'); title.textContent = `${state.answers.indexOf(answer) + 1}. ${answer.title}`;
        heading.append(status, title);
        const submitted = document.createElement('div'); submitted.className = 'answer-box user-answer-box';
        const submittedLabel = document.createElement('p'); submittedLabel.className = 'answer-box-label'; submittedLabel.textContent = 'あなたの回答';
        const submittedOrder = document.createElement('ol'); submittedOrder.className = 'answer-lines';
        answer.submittedOrder.forEach(i => { const line = document.createElement('li'); line.textContent = answer.sentences[i].text; submittedOrder.appendChild(line); });
        submitted.append(submittedLabel, submittedOrder);
        const details = document.createElement('details'); details.className = 'review-explanation';
        const summary = document.createElement('summary'); summary.textContent = '解説を見る';
        const correctBox = document.createElement('div'); correctBox.className = 'answer-box correct-answer-box';
        const correctLabel = document.createElement('p'); correctLabel.className = 'answer-box-label'; correctLabel.textContent = '正しい順番';
        const correctOrder = document.createElement('ol'); correctOrder.className = 'answer-lines';
        answer.correctOrder.forEach(i => { const line = document.createElement('li'); line.textContent = answer.sentences[i].text; correctOrder.appendChild(line); });
        correctBox.append(correctLabel, correctOrder);
        const explanation = document.createElement('p'); explanation.textContent = answer.explanation;
        details.append(summary, correctBox, explanation); item.append(heading, submitted, details); list.appendChild(item);
      });
    };
    if (hasIncorrect) {
      const filterBar = document.createElement('div'); filterBar.className = 'review-filter-bar';
      const filters = [
        { value: 'all', label: 'すべて' },
        { value: 'correct', label: '正解' },
        { value: 'incorrect', label: '不正解' }
      ];
      filters.forEach(({ value, label }) => {
        const button = document.createElement('button'); button.type = 'button'; button.className = 'review-filter-button'; button.dataset.filter = value;
        if (value === currentFilter) button.classList.add('is-active');
        button.textContent = label;
        button.addEventListener('click', () => {
          currentFilter = value;
          filterBar.querySelectorAll('.review-filter-button').forEach(filterButton => {
            filterButton.classList.toggle('is-active', filterButton.dataset.filter === value);
          });
          renderItems(currentFilter);
        });
        filterBar.appendChild(button);
      });
      header.appendChild(filterBar);
      renderItems(currentFilter);
      return;
    }
    renderItems(currentFilter);
  }
  function renderChart(history) {
    const target = $('#history-chart'); const points = history.slice(0, 10).reverse();
    if (!points.length) { target.innerHTML = '<p class="empty-state">5問・10問の練習を終えると、正答率の推移が表示されます。</p>'; return; }
    const width = 680, height = 190, left = 34, right = 38, top = 18, bottom = 30, chartW = width-left-right, chartH = height-top-bottom;
    const knownAverages = points.map(correctOnlyAverage).filter(Number.isFinite);
    const maxTime = Math.max(10, Math.ceil(Math.max(0, ...knownAverages) / 10) * 10);
    const dayKeyForDate = value => { const date = new Date(value); return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000; };
    const dayGroups = new Map();
    points.forEach((point, index) => {
      const dayKey = dayKeyForDate(point.date);
      if (!dayGroups.has(dayKey)) dayGroups.set(dayKey, []);
      dayGroups.get(dayKey).push(index);
    });
    const dayKeys = [...dayGroups.keys()];
    const firstDay = Math.min(...dayKeys), dayCount = Math.max(1, Math.max(...dayKeys) - firstDay + 1);
    const dayWidth = chartW / dayCount;
    const xForDay = dayKey => left + chartW * ((dayKey - firstDay + 0.5) / dayCount);
    const coords = points.map((p, index) => {
      const dayKey = dayKeyForDate(p.date), indexes = dayGroups.get(dayKey), position = indexes.indexOf(index);
      const withinDayOffset = dayWidth * 0.72 * ((position + 1) / (indexes.length + 1) - 0.5);
      const average = correctOnlyAverage(p);
      return { x: xForDay(dayKey) + withinDayOffset, yA: top + chartH*(1-p.accuracy/100), yT: average == null ? null : top + chartH*(1-average/maxTime), average, p };
    });
    const grid = [0,50,100].map(v => { const y=top+chartH*(1-v/100); return `<line x1="${left}" y1="${y}" x2="${width-right}" y2="${y}" stroke="#e9e3d8" stroke-dasharray="3 4"/><text x="${left-8}" y="${y+4}" fill="#92958a" font-size="10" text-anchor="end">${v}</text><text x="${width-right+8}" y="${y+4}" fill="#92958a" font-size="10">${Math.round(maxTime*v/100)}s</text>`; }).join('');
    const accuracyLine = coords.map((p,i)=>`${i?'L':'M'} ${p.x} ${p.yA}`).join(' ');
    const timedCoords = coords.filter(p => p.average != null);
    const timeLine = timedCoords.map((p,i)=>`${i?'L':'M'} ${p.x} ${p.yT}`).join(' ');
    const accuracyDots = coords.map(p=>`<circle cx="${p.x}" cy="${p.yA}" r="4" fill="#476b54" stroke="#fffdf8" stroke-width="2"><title>${new Date(p.p.date).toLocaleString('ja-JP')}・正答率 ${p.p.accuracy}%</title></circle>`).join('');
    const timeDots = timedCoords.map(p=>`<circle cx="${p.x}" cy="${p.yT}" r="4" fill="#c28b45" stroke="#fffdf8" stroke-width="2"><title>${new Date(p.p.date).toLocaleString('ja-JP')}・正解した問題の平均回答時間 ${p.average}秒</title></circle>`).join('');
    const dateTicks = [...new Map(points.map(p => { const date = new Date(p.date); return [dayKeyForDate(p.date), date]; })).entries()];
    const tickIndexes = dateTicks.length <= 5 ? dateTicks.map((_, i) => i) : [0, Math.round((dateTicks.length-1)/4), Math.round((dateTicks.length-1)/2), Math.round((dateTicks.length-1)*3/4), dateTicks.length-1];
    const labels = [...new Set(tickIndexes)].map(i => { const [dayKey, date] = dateTicks[i]; return `<text x="${xForDay(dayKey)}" y="${height-8}" fill="#92958a" font-size="10" text-anchor="middle">${date.toLocaleDateString('ja-JP',{month:'2-digit',day:'2-digit'})}</text>`; }).join('');
    target.innerHTML = `<svg viewBox="0 0 ${width} ${height}" role="img" aria-label="日付を横軸に、正答率を左軸、平均回答時間を右軸で示します。">${grid}<path d="${accuracyLine}" fill="none" stroke="#476b54" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/><path d="${timeLine}" fill="none" stroke="#c28b45" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="5 4"/>${accuracyDots}${timeDots}${labels}</svg><p class="chart-axis-note">横軸：日付　左軸：正答率（%）　右軸：平均回答時間（秒）</p>`;
  }
  function renderHistory() {
    const history = getHistory(); $('#total-sessions').textContent = `これまでの挑戦 ${history.length}回`; $('#total-questions').textContent = `回答した問題 ${history.reduce((sum, r) => sum + r.count, 0)}問`;
    const practice=history.filter(record=>(record.type==='practice'||record.type==null)&&[5,10].includes(record.count));
    const recent = practice.slice(0, 10); $('#recent-accuracy').innerHTML = `${recent.length ? Math.round(recent.reduce((sum, r) => sum + r.accuracy, 0)/recent.length) : '—'}<span>%</span>`;
    const trend = $('#accuracy-trend'), previous = practice.slice(10, 20);
    if (!recent.length || !previous.length) {
      trend.textContent = '—'; trend.className = 'accuracy-trend'; trend.setAttribute('aria-label', '推移を比較する記録がありません');
    } else {
      const recentAverage = recent.reduce((sum, record) => sum + record.accuracy, 0) / recent.length;
      const previousAverage = previous.reduce((sum, record) => sum + record.accuracy, 0) / previous.length;
      const difference = recentAverage - previousAverage;
      const direction = difference > 0 ? 'up' : difference < 0 ? 'down' : 'flat';
      const arrow = direction === 'up' ? '↑' : direction === 'down' ? '↓' : '→';
      const description = direction === 'up' ? '上向き' : direction === 'down' ? '下向き' : '横ばい';
      trend.textContent = arrow; trend.className = `accuracy-trend is-${direction}`;
      trend.setAttribute('aria-label', `直近${recent.length}回の平均は、その前の${previous.length}回と比べて${description}です`);
      trend.title = `直近${recent.length}回と、その前の${previous.length}回を比較`;
    }
    renderChart(practice);
  }
  async function init() {
    try {
      const [work,everyday]=await Promise.all(['data/problems.json','data/everyday.json'].map(async path=>{const response=await fetch(path);if(!response.ok)throw new Error('問題データを読み込めませんでした');return response.json();}));
      if(!Array.isArray(work.problems)||!work.problems.length||!Array.isArray(everyday.problems)||everyday.problems.length!==50)throw new Error('問題データの件数が正しくありません');
      const all=[...work.problems,...everyday.problems];
      if(new Set(all.map(problem=>problem.id)).size!==all.length||all.some(problem=>!problem.id||!problem.title||!problem.explanation||![1,2,3].includes(problem.difficulty)||!Array.isArray(problem.sentences)||problem.sentences.length!==4||problem.sentences.some(sentence=>!sentence.text)))throw new Error('問題データの形式が正しくありません');
      state.workProblems=work.problems;state.everydayProblems=everyday.problems;state.problems=all;
    } catch (error) { $('#start-description').textContent = '問題データを読み込めませんでした。ページを再読み込みしてください。'; $('#start5-button').disabled = true; $('#start10-button').disabled = true; console.error(error); return; }
    try {
      const response = await fetch('data/career.json');
      if (!response.ok) throw new Error('キャリアデータを読み込めませんでした');
      const data = await response.json();
      if (data.version !== 1 || !Array.isArray(data.stages) || !data.stages.length || !data.rewards || !Number.isFinite(data.rewards.practiceCorrect) || !Number.isFinite(data.rewards.dailyCorrect) || !Array.isArray(data.rewards.milestones) || data.rewards.milestones.some(item => !Number.isFinite(item.correct) || !Number.isFinite(item.bonus)) || data.stages.some(stage => !Number.isFinite(stage.points) || !stage.title || !stage.story || !stage.room)) throw new Error('キャリアデータの形式が正しくありません');
      state.careerConfig = data;
    } catch (error) { console.error(error); }
    $('#start5-button').addEventListener('click', () => { state.count = 5; startSession(); });
    $$('[data-collection]').forEach(button=>button.addEventListener('click',()=>selectCollection(button.dataset.collection)));
    $('#menuWork').addEventListener('click',()=>{if(!views.quiz.hidden&&!state.finished)return;selectCollection('work');$('#drillMenu').close();resumeClock();setView('start');$('#start5-button').focus();});
    $('#start10-button').addEventListener('click', () => { state.count = 10; startSession(); }); $('#submit-answer').addEventListener('click', submitAnswer); $('#hint-button').addEventListener('click', showHint);
    $('#next-question').addEventListener('click',nextQuestion);
    $('#daily-record-modal').addEventListener('cancel',event=>{event.preventDefault();closeDailyRecords();});
    $('#daily-record-close').addEventListener('click', closeDailyRecords);
    $('#daily-record-modal').addEventListener('click', event => { if (event.target === $('#daily-record-modal')) closeDailyRecords(); });
    $('#reset-order').addEventListener('click', () => { if(state.answered)return;state.order=[...state.initialOrder];renderOrder(false); });
    $('#same-again-button').addEventListener('click', () => startSession(state.questions)); $('#again-button').addEventListener('click', () => { state.count = 5; startSession(); }); $('#again10-button').addEventListener('click', () => { state.count = 10; startSession(); }); $('#result-daily-button').addEventListener('click', () => { const date = localDateKey(), question = getDailyQuestion(date); if (question && !getCareer().dailyCompletedDates.includes(date)) startSession([question], 'daily', date); else { setView('start'); renderDailyChallenge(); } }); $('#review-button').addEventListener('click', showReview);
    $('#daily-start-button').addEventListener('click', () => {
      const date = localDateKey(), question = getDailyQuestion(date);
      if (question && !getCareer().dailyCompletedDates.includes(date)) startSession([question], 'daily', date);
    });
    state.attendanceDays = loadAttendanceDays();
    const sharePage = new URL(window.location.href); sharePage.hash = '';
    const shareUrl = encodeURIComponent(sharePage.href), shareText = encodeURIComponent(document.title);
    $('#share-facebook').href = `https://www.facebook.com/sharer/sharer.php?u=${shareUrl}`;
    $('#share-x').href = `https://twitter.com/intent/tweet?url=${shareUrl}&text=${shareText}`;
    $('#share-line').href = `https://social-plugins.line.me/lineit/share?url=${shareUrl}`;
    $('#attendance-prev').addEventListener('click', () => shiftAttendanceMonth(-1));
    $('#attendance-next').addEventListener('click', () => shiftAttendanceMonth(1));
    $('#clear-history').addEventListener('click', () => {
      const hasSavedData = [STORAGE_KEY, CAREER_STORAGE_KEY, ATTENDANCE_STORAGE_KEY, ADAPTIVE_STORAGE_KEY].some(key => localStorage.getItem(key) !== null);
      if (!hasSavedData) return;
      if (confirm('全ての記録・ポイントを消去します。よろしいですか？')) {
        [STORAGE_KEY, CAREER_STORAGE_KEY, ATTENDANCE_STORAGE_KEY, ADAPTIVE_STORAGE_KEY].forEach(key => localStorage.removeItem(key));
        adaptive=JunbanAdaptive.normalize();state.collection='everyday';updateSetup();
        state.attendanceDays = [];
        renderDailyChallenge(); renderCareer(); renderHistory(); renderAttendanceCalendar();
      }
    });
    board=JunbanBoard.create({list:$('#sentence-list'),onChange:next=>{state.order=next;soundCall('playEvent','card.place');},isLocked:()=>state.answered||state.finished||navigation?.isOpen()});
    updateSetup(); renderCareer(); renderDailyChallenge(); renderHistory(); renderAttendanceCalendar();
    navigation=createJunbanNavigation({pause:pauseClock,resume:resumeClock,home:resetHome,hasProgress:()=>!views.quiz.hidden&&!state.finished});
  }
  init();
})();
