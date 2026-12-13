void import(new URL(location.pathname.includes('/src/')?'../../27_town/src/scripts/atelier-tickets.js':'../town/scripts/atelier-tickets.js',location.href)).catch(()=>{});
const drillAudio=import(new URL(location.pathname.includes('/src/')?'../../27_town/src/scripts/audio/drill-audio.js':'../town/scripts/audio/drill-audio.js',location.href)).then(module=>module.installDrillAudio({workbookId:'design-layer-drill'})).catch(()=>null);
void import(new URL(location.pathname.includes('/src/')?'../../27_town/src/scripts/room-scene.js':'../town/scripts/room-scene.js',location.href)).then(module=>module.mountRoomScene({profile:'atelier'})).catch(()=>{/* The lesson remains available without WebGL. */});
function soundCall(method,...args){const at=performance.now();void drillAudio.then(sound=>{if(method!=='playEvent'||performance.now()-at<300)sound?.[method](...args);}).catch(()=>{});}
// The town module owns its own save; workbook progress stays independent.
const townSourceLayout=location.pathname.includes('/src/');
const townReturnURL=new URL(townSourceLayout?'../../27_town/src/':'../town/',location.href);
townReturnURL.searchParams.set('from','design-layer-drill');
document.querySelector('#drillMenu a').href=townReturnURL.href;
const townCoinModule=import(new URL(townSourceLayout?'../../27_town/src/scripts/gacha-state.js':'../town/scripts/gacha-state.js',location.href)).then(module=>{
  module.configureCoinNotice({workbookId:'design-layer-drill',townURL:townReturnURL});return module;
}).catch(()=>null);
function rewardTownCoin(correct,count){const date=new Date();townCoinModule.then(module=>module?.rewardWorkbook('design-layer-drill',{correct,count},date)).catch(()=>{/* A storage failure must not interrupt a lesson. */});}
const DATA = 'data/problems.json';
const CAREER_DATA = 'data/career.json';
const HISTORY_KEY = 'design-layer-drill-history-v1';
const CAREER_KEY = 'design-layer-drill-career-v1';
const $ = selector => document.querySelector(selector);
const shuffle = values => { const result = [...values]; for (let i = result.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [result[i], result[j]] = [result[j], result[i]]; } return result; };
const today = () => { const date = new Date(); return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`; };
let data, careerConfig, questions = [], idx = 0, score = 0, current, done = false;
let answers = [], startedAt = 0, sessionType = 'practice', lastQuestions = [], earnedPoints = 0, isFinishing = false;
let classification, navigation, pausedAt = 0, pausedMs = 0, questionStartedAt = 0, answerMs = 0;
let calendarYear = new Date().getFullYear(), calendarMonth = new Date().getMonth(), selectedCalendarDate = '';

function readJSON(key, fallback) { try { const value = JSON.parse(localStorage.getItem(key)); return value ?? fallback; } catch { return fallback; } }
function writeJSON(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* The drill remains playable if browser storage is unavailable. */ } }
function career() { const saved = readJSON(CAREER_KEY, {}); return { points: Number(saved.points) || 0, correctCount: Number(saved.correctCount) || 0, milestones: Array.isArray(saved.milestones) ? saved.milestones : [], dailyDates: Array.isArray(saved.dailyDates) ? saved.dailyDates : [], hasPlayed: Boolean(saved.hasPlayed) }; }
function renderContinuity() {
  const c = career(), history = readJSON(HISTORY_KEY, []), stages = careerConfig.stages, milestones = careerConfig.rewards.milestones, stageIndex = stages.reduce((found, stage, i) => c.points >= stage.points ? i : found, 0), stage = stages[stageIndex], next = stages[stageIndex + 1];
  $('#pointsTotal').textContent = `${c.points} pt`; $('#careerStage').textContent = stage.title;
  $('#recordSummary').textContent = `これまでの挑戦 ${history.length}回`;
  const milestone = milestones.find(item => item.correct > c.correctCount);
  $('#milestoneText').textContent = milestone ? `次の節目まで正解 ${milestone.correct - c.correctCount}問` : 'すべての正解数の節目に到達';
  $('#careerBar').style.width = next ? `${Math.max(0, Math.min(100, (c.points - stage.points) / (next.points - stage.points) * 100))}%` : '100%';
  $('#dailyStart').hidden = !c.hasPlayed;
  $('#dailyChallenge').hidden = !c.hasPlayed;
  const completed = c.dailyDates.includes(today());
  $('#dailyStart').disabled = completed;
  const resultDaily = $('#resultDaily');
  if (resultDaily) {
    resultDaily.hidden = !(c.hasPlayed && !completed);
    resultDaily.parentElement.classList.toggle('has-daily', !resultDaily.hidden);
  }
  $('#dailyStart').textContent = completed ? '今日の1問は完了しました' : '今日の1問に挑戦 →';
  $('#dailyStatus').textContent = completed ? '今日の1問は完了しました。明日また挑戦できます。' : `今日だけの問題です。正解すると${careerConfig.rewards.dailyCorrect}ptが加算されます。`;
}
function recordDay(record) {
  const date = new Date(record.date);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}
function renderRecords() {
  const records = readJSON(HISTORY_KEY, []), sessionsByDay = new Map();
  records.forEach(record => { const day = recordDay(record); sessionsByDay.set(day, [...(sessionsByDay.get(day) || []), record]); });
  $('#recordTotal').textContent = `挑戦 ${records.length}回`;
  $('#calendarMonth').textContent = new Date(calendarYear, calendarMonth, 1).toLocaleDateString('ja-JP', { year: 'numeric', month: 'long' });
  const grid = $('#calendarGrid'); grid.replaceChildren();
  ['日', '月', '火', '水', '木', '金', '土'].forEach((name, index) => { const label = document.createElement('span'); label.className = `weekday${index === 0 ? ' sunday' : index === 6 ? ' saturday' : ''}`; label.textContent = name; grid.append(label); });
  const firstWeekday = new Date(calendarYear, calendarMonth, 1).getDay(), days = new Date(calendarYear, calendarMonth + 1, 0).getDate();
  for (let blank = 0; blank < firstWeekday; blank++) { const cell = document.createElement('span'); cell.className = 'calendar-blank'; grid.append(cell); }
  const todayKey = today();
  for (let day = 1; day <= days; day++) {
    const key = `${calendarYear}-${String(calendarMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`, sessions = sessionsByDay.get(key) || [];
    const button = document.createElement('button'); button.type = 'button'; button.className = `calendar-day${sessions.length ? ' attended' : ''}${key === todayKey ? ' today' : ''}${key === selectedCalendarDate ? ' selected' : ''}`;
    const number=document.createElement('span');number.textContent=day;button.append(number);button.disabled = sessions.length === 0; button.setAttribute('aria-label', `${key}${sessions.length ? `、${sessions.length}回挑戦` : ''}`);
    if (sessions.length) button.addEventListener('click', () => { selectedCalendarDate = key; renderRecords(); });
    grid.append(button);
  }
  const monthSessions = records.filter(record => recordDay(record).startsWith(`${calendarYear}-${String(calendarMonth + 1).padStart(2, '0')}-`));
  const attendedDays = new Set(monthSessions.map(recordDay)).size;
  if (selectedCalendarDate && selectedCalendarDate.startsWith(`${calendarYear}-${String(calendarMonth + 1).padStart(2, '0')}-`)) {
    const selected = sessionsByDay.get(selectedCalendarDate) || [], correct = selected.reduce((sum, record) => sum + record.correct, 0), total = selected.reduce((sum, record) => sum + record.count, 0);
    $('#calendarSummary').textContent = `${selectedCalendarDate}：${selected.length}回挑戦・${correct}/${total}問正解`;
  } else $('#calendarSummary').textContent = `${calendarYear}年${calendarMonth + 1}月：${attendedDays}日・${monthSessions.length}回挑戦`;
  renderAccuracyChart(records);
}
function renderAccuracyChart(records) {
  const container = $('#accuracyChart'); container.replaceChildren();
  // Legacy sessions without a type are identified by the usual question counts.
  const recent = records.filter(record => (record.type === 'practice' || record.type == null) && [5, 10].includes(record.count)).slice(0, 10).reverse(), ns = 'http://www.w3.org/2000/svg';
  $('#chartSummary').textContent = recent.length ? `通常練習の直近${recent.length}回の平均正答率 ${Math.round(recent.reduce((sum, item) => sum + item.accuracy, 0) / recent.length)}%` : '5問・10問の練習を終えると、正答率の推移が表示されます。';
  const svg = document.createElementNS(ns, 'svg'); svg.setAttribute('viewBox', '0 0 360 180'); svg.setAttribute('role', 'presentation');
  [0, 50, 100].forEach(value => { const y = 145 - value * 1.2, line = document.createElementNS(ns, 'line'); line.setAttribute('x1', '34'); line.setAttribute('x2', '350'); line.setAttribute('y1', y); line.setAttribute('y2', y); line.setAttribute('class', 'chart-gridline'); svg.append(line); const label = document.createElementNS(ns, 'text'); label.setAttribute('x', '26'); label.setAttribute('y', y + 4); label.setAttribute('text-anchor', 'end'); label.setAttribute('class', 'chart-axis-label'); label.textContent = `${value}%`; svg.append(label); });
  if (recent.length) {
    const points = recent.map((record, index) => ({ x: recent.length === 1 ? 192 : 42 + index * (292 / (recent.length - 1)), y: 145 - record.accuracy * 1.2, record }));
    const path = document.createElementNS(ns, 'polyline'); path.setAttribute('points', points.map(point => `${point.x},${point.y}`).join(' ')); path.setAttribute('class', 'chart-line'); svg.append(path);
    points.forEach(point => { const circle = document.createElementNS(ns, 'circle'); circle.setAttribute('cx', point.x); circle.setAttribute('cy', point.y); circle.setAttribute('r', '4'); circle.setAttribute('class', 'chart-point'); const title = document.createElementNS(ns, 'title'); title.textContent = `${recordDay(point.record)}　${point.record.count}問の練習・正答率 ${point.record.accuracy}%`; circle.append(title); svg.append(circle); });
  }
  container.append(svg);
}
function pauseClock() { if (startedAt && !isFinishing && !pausedAt) pausedAt = Date.now(); }
function resumeClock() {
  if (!pausedAt) return;
  const gap = Date.now() - pausedAt; pausedMs += gap;
  if (questionStartedAt && !done) questionStartedAt += gap;
  pausedAt = 0;
}
function stopAnswerClock() { if (questionStartedAt) { answerMs += Math.max(0, Date.now() - questionStartedAt); questionStartedAt = 0; } }
function startSession(selected, type = 'practice') {
  soundCall('startSession');
  questions = selected; lastQuestions = [...selected]; idx = 0; score = 0; answers = []; earnedPoints = 0; isFinishing = false; sessionType = type;
  startedAt = Date.now(); pausedAt = 0; pausedMs = 0; answerMs = 0;
  $('#startView').hidden = true; $('#resultView').hidden = true; $('#quizView').hidden = false;
  $('#inlineRecords').hidden = true;
  loadQuestion(); $('.game').scrollIntoView({ behavior: 'smooth', block: 'start' });
}
function loadQuestion() {
  if (idx >= questions.length) { finish(); return; }
  current = questions[idx]; done = false; questionStartedAt = Date.now();
  dispatchEvent(new CustomEvent('workbook:room-question'));
  $('#qnum').textContent = `QUESTION ${String(idx + 1).padStart(2, '0')}`;
  $('#progressText').textContent = `${idx + 1} / ${questions.length} 問`; $('#scoreText').textContent = `正解 ${score}`;
  $('#bar').style.width = `${idx / questions.length * 100}%`;
  const card = classification.render(current.text); card.focus();
  $('#feedback').className = 'feedback'; $('#feedback').textContent = '「この文章で何を決めようとしているか」に注目しましょう。';
  $('#skip').hidden = false; $('#next').hidden = true;
}
function answerReady(selected, skipped = false) {
  if (done || isFinishing || navigation?.isOpen()) return;
  stopAnswerClock(); done = true;
  const correct = !skipped && LayerClassification.isCorrect(current, selected); if (correct) score++;
  soundCall('playEvent',skipped?'answer.skip':correct?'answer.correct':'answer.incorrect');
  answers.push({id:current.id,selected,correct,skipped});
  classification.reveal(current.answer, selected);
  LayerClassification.showFeedback($('#feedback'),{
    outcome:skipped?'skipped':correct?'correct':'wrong',
    title:skipped?'スキップ。理由を確かめよう。':correct?'正解！':'不正解。もう一歩！',
    reason:`正解は「${current.answer}」。${current.reason}`
  });
  $('#scoreText').textContent = `正解 ${score}`; $('#skip').hidden = true; $('#next').hidden = false;
  $('#next').textContent = idx + 1 === questions.length ? '結果を見る →' : '次の問題へ →';
  const heading=$('#feedback .outcome-copy b');heading.tabIndex=-1;heading.focus({preventScroll:true});
  heading.scrollIntoView({block:'start',behavior:'instant'});
}
function place(level) { answerReady(level); }
function skipQuestion() { answerReady('', true); }
function nextQuestion() { if (!done || isFinishing || navigation?.isOpen()) return; idx++; loadQuestion(); }
function rewardSession() {
  const c = career(), eventDate = today(); let points = 0;
  if (sessionType === 'daily') {
    if (!c.dailyDates.includes(eventDate)) {
      c.dailyDates.push(eventDate); c.dailyDates = c.dailyDates.slice(-1000);
      if (score > 0) {
        points += careerConfig.rewards.dailyCorrect; c.correctCount++;
        careerConfig.rewards.milestones.forEach(milestone => { if (c.correctCount >= milestone.correct && !c.milestones.includes(milestone.correct)) { c.milestones.push(milestone.correct); points += milestone.bonus; } });
      }
    }
  } else {
    points += score * careerConfig.rewards.practiceCorrect;
    for (let i = 0; i < score; i++) {
      c.correctCount++;
      careerConfig.rewards.milestones.forEach(milestone => { if (c.correctCount >= milestone.correct && !c.milestones.includes(milestone.correct)) { c.milestones.push(milestone.correct); points += milestone.bonus; } });
    }
    c.hasPlayed = true;
  }
  c.points += points; writeJSON(CAREER_KEY, c); return points;
}
function finish() {
  if (isFinishing) return; isFinishing = true;
  soundCall('completeSession');
  $('#quizView').hidden = true; $('#resultView').hidden = false;
  $('#inlineRecords').hidden = false;
  const papers=$('#finishedPapers');papers.replaceChildren();
  answers.forEach((answer,index)=>{
    const paper=document.createElement('span');paper.className=answer.correct?'sorted-paper is-correct':'sorted-paper';
    paper.style.setProperty('--paper-index',index);paper.style.setProperty('--paper-count',answers.length);
    paper.style.setProperty('--paper-tilt',`${(index%3-1)*5}deg`);papers.append(paper);
  });
  earnedPoints = rewardSession(); const duration = Math.max(0, Math.round((Date.now() - startedAt - pausedMs) / 1000));
  rewardTownCoin(score,questions.length);
  const accuracy = questions.length ? Math.round(score / questions.length * 100) : 0;
  const record = { date: new Date().toISOString(), type: sessionType, count: questions.length, correct: score, accuracy, duration, answerDuration: Math.round(answerMs / 1000), timingVersion: 2, answers: answers.map(answer => ({ id: answer.id, correct: answer.correct, selected: answer.selected, skipped: answer.skipped })) };
  if (answers.length) { const history = readJSON(HISTORY_KEY, []); history.unshift(record); writeJSON(HISTORY_KEY, history.slice(0, 100)); }
  $('#resultAccuracy').textContent = `${accuracy}%`; $('#resultTime').textContent = `${Math.floor(duration / 60)}:${String(duration % 60).padStart(2, '0')}`; const average = questions.length ? Math.round(answerMs / 1000 / questions.length) : 0; $('#resultAverage').textContent = `${average}秒`; $('#resultPoints').textContent = `${earnedPoints > 0 ? '+' : ''}${earnedPoints} pt`;
  $('#resultMessage').textContent = '繰り返すうちに、少しずつ見えてきます。';
  const reviewList = $('#reviewList'); const reviewRoot = reviewList.parentElement;
  reviewRoot.querySelectorAll('.review-filter-bar').forEach(node => node.remove());
  const hasIncorrect = answers.some(answer => !answer.correct);
  if (!hasIncorrect) {
    reviewList.replaceChildren();
    answers.forEach((answer, index) => {
      const problem = questions[index], item = document.createElement('li'); item.className = answer.correct ? 'review-correct' : 'review-wrong';
      const head = document.createElement('strong'); head.textContent = `問${index + 1}　${answer.correct ? '○ 正解' : answer.skipped ? '－ スキップ' : '× 不正解'}`;
      const question = document.createElement('p'); question.textContent = problem.text;
      const explanation = document.createElement('p'); explanation.className = 'review-explanation'; explanation.textContent = `正解：${problem.answer}。${problem.reason}`;
      item.append(head, question, explanation); if (answer.selected) { const selected = document.createElement('small'); selected.textContent = `あなたの回答：${answer.selected}`; item.append(selected); }
      reviewList.append(item);
    });
  } else {
    const reviewFilterBar = document.createElement('div'); reviewFilterBar.className = 'review-filter-bar';
    let filter = 'incorrect';
    const renderReview = currentFilter => {
      reviewList.replaceChildren();
      const filteredAnswers = currentFilter === 'all' ? answers : answers.filter(answer => currentFilter === 'correct' ? answer.correct : !answer.correct);
      if (!filteredAnswers.length) {
        const empty = document.createElement('li'); empty.className = 'review-empty'; empty.textContent = currentFilter === 'correct' ? '正解した問題はありません。' : '不正解の問題はありません。';
        reviewList.append(empty); return;
      }
      filteredAnswers.forEach(answer => {
        const index = answers.indexOf(answer); const problem = questions[index], item = document.createElement('li'); item.className = answer.correct ? 'review-correct' : 'review-wrong';
        const head = document.createElement('strong'); head.textContent = `問${index + 1}　${answer.correct ? '○ 正解' : answer.skipped ? '－ スキップ' : '× 不正解'}`;
        const question = document.createElement('p'); question.textContent = problem.text;
        const explanation = document.createElement('p'); explanation.className = 'review-explanation'; explanation.textContent = `正解：${problem.answer}。${problem.reason}`;
        item.append(head, question, explanation); if (answer.selected) { const selected = document.createElement('small'); selected.textContent = `あなたの回答：${answer.selected}`; item.append(selected); }
        reviewList.append(item);
      });
    };
    const filterButtons = [
      { value: 'all', label: 'すべて' },
      { value: 'correct', label: '正解' },
      { value: 'incorrect', label: '不正解' }
    ];
    filterButtons.forEach(({ value, label }) => {
      const button = document.createElement('button'); button.type = 'button'; button.className = 'review-filter-button'; button.dataset.filter = value; button.textContent = label; if (value === filter) button.classList.add('is-active');
      button.addEventListener('click', () => {
        filter = value;
        reviewFilterBar.querySelectorAll('.review-filter-button').forEach(item => item.classList.toggle('is-active', item.dataset.filter === value));
        renderReview(value);
      });
      reviewFilterBar.append(button);
    });
    reviewRoot.insertBefore(reviewFilterBar, reviewList);
    renderReview(filter);
  }
  $('#again').hidden = sessionType === 'daily';
  $('#bar').style.width = '100%'; renderContinuity(); renderRecords(); $('.game').scrollIntoView({ behavior: 'smooth', block: 'start' });
}
function resetHome() { startedAt = 0; questionStartedAt = 0; pausedAt = 0; pausedMs = 0; done = true; $('#resultView').hidden = true; $('#quizView').hidden = true; $('#startView').hidden = false; $('#inlineRecords').hidden = false; sessionType = 'practice'; renderContinuity(); $('#start5').focus(); $('.game').scrollIntoView({ behavior: 'smooth', block: 'start' }); }
async function init() {
  const [problemsResponse, careerResponse] = await Promise.all([fetch(DATA), fetch(CAREER_DATA)]);
  if (!problemsResponse.ok) throw new Error('問題データを読み込めません');
  if (!careerResponse.ok) throw new Error('継続機能の設定を読み込めません');
  [data, careerConfig] = await Promise.all([problemsResponse.json(), careerResponse.json()]);
  if (!Array.isArray(data.problems) || data.problems.length < 10) throw new Error('問題データの形式が正しくありません');
  if (careerConfig.version !== 1 || !careerConfig.rewards || !Number.isFinite(careerConfig.rewards.practiceCorrect) || !Number.isFinite(careerConfig.rewards.dailyCorrect) || !Array.isArray(careerConfig.rewards.milestones) || !careerConfig.rewards.milestones.length || !Array.isArray(careerConfig.stages) || !careerConfig.stages.length || careerConfig.stages.some(stage => !Number.isFinite(stage.points) || !stage.title)) throw new Error('継続機能の設定形式が正しくありません');
  classification = LayerClassification.create({tray:$('#tray'), zones:$('#zones'), levels:data.levels, onAnswer:place, isLocked:()=>done || isFinishing || navigation?.isOpen()});
  $('#next').addEventListener('click', nextQuestion);
  $('#start5').addEventListener('click', () => startSession(shuffle(data.problems).slice(0, 5)));
  $('#start10').addEventListener('click', () => startSession(shuffle(data.problems).slice(0, 10)));
  $('#dailyStart').addEventListener('click', () => { const c = career(); if (c.dailyDates.includes(today())) return; const number = Number(today().replaceAll('-', '')); const question = data.problems[number % data.problems.length]; startSession([question], 'daily'); });
  $('#skip').addEventListener('click', skipQuestion);
  $('#again').addEventListener('click', () => startSession(lastQuestions, 'practice'));
  $('#result5').addEventListener('click', () => startSession(shuffle(data.problems).slice(0, 5)));
  $('#result10').addEventListener('click', () => startSession(shuffle(data.problems).slice(0, 10)));
  $('#resultDaily').addEventListener('click', () => { const c = career(); if (c.dailyDates.includes(today())) return; const number = Number(today().replaceAll('-', '')); const question = data.problems[number % data.problems.length]; startSession([question], 'daily'); });
  const url = new URL(location.href); url.hash = ''; const shareUrl = encodeURIComponent(url.href), shareText = encodeURIComponent(document.title);
  $('#share-facebook').href = `https://www.facebook.com/sharer/sharer.php?u=${shareUrl}`;
  $('#share-x').href = `https://twitter.com/intent/tweet?url=${shareUrl}&text=${shareText}`;
  $('#share-line').href = `https://social-plugins.line.me/lineit/share?url=${shareUrl}`;
  $('#monthPrev').addEventListener('click', () => { calendarMonth--; if (calendarMonth < 0) { calendarMonth = 11; calendarYear--; } selectedCalendarDate = ''; renderRecords(); });
  $('#monthNext').addEventListener('click', () => { calendarMonth++; if (calendarMonth > 11) { calendarMonth = 0; calendarYear++; } selectedCalendarDate = ''; renderRecords(); });
  renderContinuity(); renderRecords();
  navigation = createLayerNavigation({pause:pauseClock,resume:resumeClock,home:resetHome,hasProgress:()=>!$('#quizView').hidden && !isFinishing});
}
init().catch(error => { $('#startView').innerHTML = `<p class="load-error">${error.message}。ローカルサーバーで起動してください。</p>`; });
