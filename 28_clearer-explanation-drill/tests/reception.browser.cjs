const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), http = require('node:http'), os = require('node:os');
const puppeteer = require('puppeteer');
const root = path.resolve(__dirname, '../src');
const data = JSON.parse(fs.readFileSync(path.join(root, 'data/reception.json'), 'utf8'));
const server = http.createServer((req, res) => {
  const town=req.url.startsWith('/town/'),fileRoot=town?path.resolve(__dirname,'../../docs/town'):root;
  const file = path.resolve(fileRoot, '.' + (town?req.url.slice(5):(req.url === '/' ? '/index.html' : req.url)));
  if (!file.startsWith(fileRoot + path.sep)) return res.writeHead(403).end();
  fs.readFile(file, (err, content) => {
    if (err) return res.writeHead(404).end();
    res.setHeader('Content-Type', ({ '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.md': 'text/plain; charset=utf-8', '.png': 'image/png' })[path.extname(file)] || 'application/octet-stream'); res.end(content);
  });
});
(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  let browser;
  try {
    browser = await puppeteer.launch({ executablePath: process.env.TOWN_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true, pipe: true });
    const page = await browser.newPage(), errors = [], failed = [];
    await page.setRequestInterception(true);
    page.on('request',r=>new URL(r.url()).hostname==='127.0.0.1'?r.continue():r.abort());
    const waitForAI = () => page.waitForFunction(() => !document.querySelector('#feedback').hidden);
    page.on('pageerror', error => errors.push(String(error)));
    page.on('response', response => { if (response.status() >= 400) failed.push(response.url()); });
    await page.setViewport({ width: 1366, height: 768 });
    await page.goto(`http://127.0.0.1:${server.address().port}/`);
    await page.waitForFunction(() => !document.querySelector('#title-screen').hidden);
    assert.match(await page.evaluate(()=>getComputedStyle(document.body).backgroundImage),/orihara-room\.png/);
    assert.equal(await page.$eval('#desktop-dock',node=>node.hidden),true);
    assert.equal(await page.$eval('.mode-panel',node=>getComputedStyle(node).backgroundImage.includes('repeating-linear-gradient')),true,'menu cards use a fine mesh background');
    assert.equal(await page.$('#exercise-heading h1'),null,'the redundant game heading is removed');
    const finish = () => page.evaluate(() => {
      const real = Date.now; Date.now = () => real() + REPLY_TIMING.ai + 1;
      try { showFeedback(false); } finally { Date.now = real; }
    });
    assert.equal(await page.$eval('#exercise',node=>node.hidden),true);
    assert.equal(await page.evaluate(()=>[...document.querySelectorAll('.mode-panel')].every(n=>n.getBoundingClientRect().bottom<=innerHeight)),true,'both title modes fit desktop');
    assert.equal(await page.evaluate(()=>{
      return Math.abs(document.querySelector('.dashboard-left').getBoundingClientRect().height-document.querySelector('#tutorial-chat').getBoundingClientRect().height)<1;
    }),true,'dashboard columns have equal heights');
    await page.screenshot({path:path.join(os.tmpdir(),'explanation-title-desktop.png'),fullPage:true});
    assert.equal(await page.$('#review-panel'),null,'review mode has been removed');
    const ordering=await page.evaluate(()=>{
      const original=Math.random, initial=data.problems[0].options.map(o=>o.id);
      const order=()=>[...$('options').querySelectorAll('input')].map(n=>n.value);
      try {
        problem=null;states[0]={};Math.random=()=>0;renderProblem(0);const first=order();
        Math.random=()=>.999;renderProblem(0);const stable=order();
        states[0]={};renderProblem(0);const next=order();
        return {first,stable,next,initial,source:data.problems[0].options.map(o=>o.id)};
      } finally {Math.random=original;showTitle(false);}
    });
    assert.deepEqual(ordering.first,ordering.stable,'redrawing a question preserves the current option order');
    assert.notDeepEqual(ordering.first,ordering.next,'a new attempt shuffles the option order');
    assert.deepEqual(ordering.initial,ordering.source,'shuffling does not mutate source options');
    assert.equal(await page.$eval('#tutorial-chat',n=>n.inert||n.hidden),false,'instructions are immediately readable');
    assert.equal(await page.$$eval('[data-tutorial-message]',n=>n.length),3);
    assert.equal(await page.$$eval('#history-chart circle',n=>n.length),0,'no example results are invented');
    await page.waitForFunction(()=>!!document.querySelector('.tutorial-typing'));
    assert.equal(await page.$$eval('[data-tutorial-message]:not([hidden])',n=>n.length),0,'typing appears before the first message');
    await page.waitForFunction(()=>{const p=document.querySelector('[data-tutorial-message] .speech p');return p.textContent.length>0&&p.textContent!==p.getAttribute('aria-label');});
    assert.equal(await page.$$eval('[data-tutorial-message]:not([hidden])',n=>n.length),1,'the typewriter reveals one message at a time');
    await page.click('[data-course="5"]');await page.click('#back-title');
    assert.equal(await page.evaluate(()=>openingActive||openingTimers.length>0),false);
    for(const count of [5,10]) {
      await page.click(`[data-course="${count}"]`);
      const tutorialText=await page.$eval('.tutorial-thread',n=>n.textContent);
      const indices=await page.evaluate(()=>course.slice());
      assert.equal(indices.length,count);assert.equal(new Set(indices).size,count);
      assert.match(await page.evaluate(()=>getComputedStyle(document.body).backgroundImage),/player-room\.png/);
      assert.equal(await page.$eval('#desktop-dock',node=>node.hidden),false);
      assert.equal(await page.$eval('#course-progress',node=>!!node.closest('header')),true,'course progress is displayed in the page header');
      assert.equal(await page.evaluate(()=>currentRoom),'game');
      if(count===5) {
        assert.equal(await page.evaluate(()=>roomAnimations.length),2,'both background layers animate');
        assert.equal(await page.evaluate(()=>roomAnimations[0].effect.getKeyframes().at(-1).filter),'blur(14px)');
        assert.equal(await page.$eval('#answer-form',node=>node.inert),true,'answers cannot be selected during opening');
        assert.equal(await page.$eval('#request',node=>node.hidden),true);
        await page.waitForFunction(()=>!document.querySelector('#source-panel').classList.contains('app-pending'));
        assert.equal(await page.$eval('#chat-panel',node=>node.classList.contains('app-pending')),true,'the report opens before chat');
        await page.waitForFunction(()=>!document.querySelector('#chat-panel').classList.contains('app-pending'));
        await page.waitForFunction(()=>!document.querySelector('#typing-indicator').hidden);
        assert.equal(await page.$eval('#request',node=>node.hidden),true,'sender types before the question arrives');
        await page.screenshot({path:path.join(os.tmpdir(),'explanation-opening-typing.png'),fullPage:false});
        await page.waitForFunction(()=>!document.querySelector('#request').hidden);
        assert.equal(await page.$$eval('#options .choice-pending',nodes=>nodes.length),3,'choices follow the message');
        await page.waitForFunction(()=>document.querySelector('#options .option').classList.contains('choice-arriving'));
        assert.equal(await page.$$eval('#options .choice-pending',nodes=>nodes.length),2,'choices arrive one at a time');
      }
      await page.waitForFunction(()=>!openingActive);
      assert.equal(await page.$eval('.tutorial-thread',n=>n.textContent),tutorialText,'tutorial animation pauses while playing');
      assert.equal(await page.$eval('#answer-form',node=>node.inert),false);
      if(count===5) {
        const source=await page.$eval('#report-source',node=>node.textContent);
        await page.click('[data-close-window="source"]');
        assert.equal(await page.$eval('#source-panel',node=>node.inert && node.classList.contains('window-closed')),true);
        await page.click('[data-open-window="source"]');
        const expansionOrigin=await page.evaluate(()=>{
          const panel=$('source-panel'), animation=panel.getAnimations()[0];animation.pause();animation.currentTime=0;
          const box=panel.getBoundingClientRect(), icon=document.querySelector('[data-open-window="source"] svg').getBoundingClientRect();
          const fromIcon=Math.abs(box.left-icon.left)<1 && Math.abs(box.top-icon.top)<1 && Math.abs(box.width-icon.width)<1 && Math.abs(box.height-icon.height)<1;
          animation.finish();return fromIcon;
        });
        assert.equal(expansionOrigin,true,'the window expands from the actual dock icon bounds');
        assert.equal(await page.$eval('#source-panel',node=>node.inert),false);
        assert.equal(await page.$eval('#report-source',node=>node.textContent),source,'reopening the report preserves its contents');
        await page.click(`input[value="${data.problems[indices[0]].answer}"]`);
        await page.click('[data-close-window="chat"]');
        assert.equal(await page.$eval('[data-open-window="chat"]',node=>node.getAttribute('aria-expanded')),'false');
        await page.click('[data-open-window="chat"]');
        await page.waitForFunction(()=>document.querySelector('#chat-panel').getAnimations().every(a=>a.playState==='finished'));
        assert.equal(await page.$eval(`input[value="${data.problems[indices[0]].answer}"]`,node=>node.checked),true,'reopening chat preserves the draft answer');
        await page.screenshot({path:path.join(os.tmpdir(),'explanation-desktop-dock.png'),fullPage:false});
      }
      for(let n=0;n<count;n++) {
        const q=data.problems[indices[n]];
        assert.match(await page.$eval('#course-progress',node=>node.textContent),new RegExp(`${n+1} / ${count}問`));
        await page.click(`input[value="${q.answer}"]`);await page.click('#submit');await finish();
        await page.click('#next-problem');
        await page.waitForFunction(()=>!openingActive);
      }
      assert.equal(await page.$eval('#course-result',node=>node.hidden),false);
      assert.match(await page.$eval('#result-score',node=>node.textContent),new RegExp(`${count}問中 ${count}問`));
      assert.equal(await page.$$eval('.result-row',nodes=>nodes.length),count);
      assert.equal(await page.$eval('#desktop-dock',node=>node.hidden),false,'app menu remains available at the end of work');
      assert.equal(await page.$eval('#result-heading',node=>node.textContent),'業務終了');
      assert.equal(await page.$eval('#result-title',node=>node.textContent),'退勤');
      assert.equal(await page.$eval('#another-course',node=>node.textContent),'残業申請');
      assert.equal(await page.$$eval('[data-open-window]',nodes=>nodes.every(n=>n.getAttribute('aria-expanded')==='false')),true,'source and chat apps are closed');
      await page.click('[data-open-window="source"]');
      assert.equal(await page.$eval('#course-result',node=>node.hidden),true);
      assert.equal(await page.$eval('#source-panel',node=>node.inert),false);
      await page.click('#attendance-icon');
      assert.equal(await page.$eval('#course-result',node=>node.hidden),false,'attendance app can be reopened from the menu');
      await page.waitForFunction(()=>$('course-result').getAnimations().every(a=>a.playState==='finished'));
      for(const width of [320,390,1366]) {
        await page.setViewport({width,height:844});
        assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'attendance app fits the viewport');
        assert.equal(await page.evaluate(mobile=>{
          const result=$('course-result').getBoundingClientRect(), dock=$('desktop-dock').getBoundingClientRect();
          return mobile ? Math.abs(dock.bottom-innerHeight)<1 : result.left>=dock.right;
        },width<=760),true,'attendance menu sits at the bottom on mobile and clears the app on desktop');
        if(width<=760) {
          const gutters=await page.$eval('#course-result',node=>{
            const {left,right}=node.getBoundingClientRect();
            return [left,document.documentElement.clientWidth-right];
          });
          assert.deepEqual(gutters,[12,12],`attendance has equal side gutters at ${width}px`);
        }
      }
      await page.screenshot({path:path.join(os.tmpdir(),'explanation-attendance.png'),fullPage:true});
      if(count===5) {
        await page.click('#another-course');await page.waitForFunction(()=>!openingActive);
        assert.equal(await page.evaluate(()=>course.length),5,'overtime starts another course of the same length');
        assert.equal(await page.evaluate(previous=>course.every(i=>!previous.includes(i)),indices),true,'overtime uses different questions from the preceding course');
        assert.equal(await page.evaluate(()=>course.every(i=>!states[i].sentAt)),true,'overtime starts with unanswered questions');
        await page.click('#back-title');
      } else await page.click('#result-title');
      assert.equal(await page.$$eval('#history-chart circle',n=>n.length),count===5?1:2,'completed courses appear in history');
    }
    await page.waitForFunction(()=>!document.querySelector('#tutorial-hint').hidden);
    assert.equal(await page.$$eval('[data-tutorial-message]',nodes=>nodes.every(n=>!n.hidden&&n.querySelector('.speech p').textContent===n.querySelector('.speech p').getAttribute('aria-label'))),true,'all tutorial messages finish with the intended text');
    const savedSessions=await page.evaluate(()=>JSON.parse(localStorage.getItem('clearer-explanation-drill.sessions.v1')));
    assert.deepEqual(savedSessions.map(s=>s.count),[5,10]);
    assert.deepEqual(savedSessions.map(s=>s.correct),[5,10]);
    await page.evaluate(s=>DrillDashboard.record(s.id,s.count,s.correct),savedSessions[1]);
    assert.equal(await page.$$eval('#history-chart circle',n=>n.length),2,'the same result is not recorded twice');
    await page.screenshot({path:path.join(os.tmpdir(),'explanation-dashboard-history.png'),fullPage:true});
    // A fixed sequence exercises both continuing the same conversation and
    // switching to another person, independent of the random course selection.
    await page.evaluate(()=>{course=[0,4,2,1];states=data.problems.map(()=>({}));problem=null;openExercise(0);});
    await page.waitForFunction(()=>!openingActive);
    await page.click(`input[value="${data.problems[0].answer}"]`);await page.click('#submit');await finish();
    await page.click('#next-problem');
    assert.equal(await page.$eval('#source-panel',node=>node.classList.contains('report-closing')),true,'the report closes before changing questions');
    await page.waitForFunction(()=>current===4);
    assert.equal(await page.$$eval('#conversation-history [id]',nodes=>nodes.length),0,'archived messages do not duplicate active element IDs');
    assert.equal(await page.$$eval('#conversation-history .question-actions',nodes=>nodes.length),0,'past replies contain no stale next/retry buttons');
    assert.match(await page.$eval('#conversation-history',node=>node.textContent),new RegExp(data.problems[0].request.split('\n')[0]));
    assert.equal(await page.$eval('#chat-thread',node=>node.classList.contains('chat-switch-in')),false,'the same person keeps the existing conversation');
    await page.waitForFunction(()=>!document.querySelector('#typing-indicator').hidden);
    assert.equal(await page.$eval('#request',node=>node.hidden),true);
    await page.waitForFunction(()=>!openingActive);
    assert.equal(await page.$eval('#request .dialogue',node=>node.textContent),data.problems[4].request);
    assert.equal(await page.evaluate(()=>{
      const thread=$('chat-thread').getBoundingClientRect(), request=$('request').getBoundingClientRect();
      const oldBubbles=[...$('conversation-history').querySelectorAll('.speech')].filter(n=>n.getClientRects().length);
      return request.top>=thread.top && request.top<=thread.top+16 && oldBubbles.every(n=>n.getBoundingClientRect().bottom<=thread.top);
    }),true,'new turn starts at the top with all earlier bubbles out of view');
    await page.screenshot({path:path.join(os.tmpdir(),'explanation-continued-chat-gap.png'),fullPage:false});
    await page.click(`input[value="${data.problems[4].answer}"]`);await page.click('#submit');await finish();
    await page.click('#next-problem');
    assert.equal(await page.$eval('#chat-thread',node=>node.classList.contains('chat-switch-out')),true,'a different person switches the chat');
    await page.waitForFunction(()=>current===2);
    assert.equal(await page.$$eval('#conversation-history>*',nodes=>nodes.length),0,'messages from another person are not copied');
    assert.equal(await page.$eval('#chat-thread',node=>node.classList.contains('chat-switch-in')),true);
    await page.waitForFunction(()=>!openingActive);
    await page.click(`input[value="${data.problems[2].answer}"]`);await page.click('#submit');await finish();
    await page.click('#next-problem');await page.click('#back-title');
    await page.waitForFunction(()=>!openingActive);
    assert.equal(await page.$eval('#exercise',node=>node.hidden),true,'home cancels an in-flight next-question transition');
    assert.equal(await page.evaluate(()=>openingTimers.length),0);
    await page.reload();await page.waitForFunction(()=>!document.querySelector('#title-screen').hidden);
    assert.equal(await page.$$eval('#history-chart circle',n=>n.length),2,'history survives reloading');
    assert.equal(await page.$eval('#tutorial-chat',n=>n.hidden),false,'instructions remain available after playing and reloading');
    for(const width of [320,390]) {
      await page.setViewport({width,height:844});
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
      await page.screenshot({path:path.join(os.tmpdir(),`explanation-title-mobile-${width}.png`),fullPage:true});
    }
    await page.setViewport({width:1366,height:768});
    await page.evaluate(()=>{course=null;states=data.problems.map(()=>({}));problem=null;openExercise(0);stopOpening();renderProblem(0);});
    assert.equal(data.problems.length, 42);
    assert.equal(data.problems.filter(q=>q.document.kind==='daily-report').length,29);
    assert.equal(data.problems.filter(q=>q.document.kind==='minutes').length,4);
    for(const kind of ['requirements','functional-spec','operations']) assert.equal(data.problems.filter(q=>q.document.kind===kind).length,3);
    for (const level of ['初級','中級','上級']) assert.equal(data.problems.filter(q => q.level === level).length, 14);
    for (const theme of new Set(data.problems.map(q => q.theme))) assert.equal(data.problems.filter(q => q.theme === theme).length, 7);
    for (let i=0;i<3;i++) assert.equal(data.problems.filter(q=>q.options[i].id===q.answer).length,14);
    assert.equal(data.problems.filter(q=>q.character==='mita').length,8);
    assert.equal(data.problems.filter(q=>q.character==='makabe').length,10);
    const go = i => page.evaluate(index=>renderProblem(index),i);
    assert.equal(await page.$('#selection-status'), null, 'no redundant send instruction');
    assert.deepEqual(await page.evaluate(() => [datesInTokyo(new Date('2026-12-09T15:30:00Z')), datesInTokyo(new Date('2026-01-01T00:00:00Z')), datesInTokyo(new Date('2024-03-01T00:00:00Z'))]), [
      { today: '2026-12-10', yesterday: '2026-12-09', tomorrow: '2026-12-11' }, { today: '2026-01-01', yesterday: '2025-12-31', tomorrow: '2026-01-02' }, { today: '2024-03-01', yesterday: '2024-02-29', tomorrow: '2024-03-02' }
    ]);
    const dates = await page.evaluate(() => datesInTokyo());
    assert.equal(await page.$eval('.markdown-editor code',node=>getComputedStyle(node).fontSize),'13px');
    assert.equal(await page.$eval('#request .dialogue',node=>getComputedStyle(node).fontSize),'14px');
    assert.equal(await page.$eval('#memo-title', node => node.textContent), `日報_${dates.yesterday.replaceAll('-', '')}.md`);
    assert.match(await page.$eval('#report-source', node => node.textContent), /^# 日報 \d{4}-\d{2}-\d{2}\n/);
    // The report was written yesterday; scheduled work and chat replies use a
    // different reference day, including across month/year boundaries.
    for (const code of ['B09','A13']) {
      await go(data.problems.findIndex(q=>q.code===code));
      await page.evaluate(()=>renderReport(new Date('2026-12-31T15:30:00Z')));
      const report=await page.$eval('#report-source',node=>node.textContent);
      assert.match(report,/^# 日報 2026-12-31\n/);
      assert.match(report,code==='B09'?/2026-12-31 に送った操作案内/:/2026-12-31 は管理者/);
    }
    await go(data.problems.findIndex(q=>q.code==='M05'));
    await page.evaluate(()=>renderReport(new Date('2026-12-31T15:30:00Z')));
    assert.match(await page.$eval('#report-source',node=>node.textContent),/操作画像は 2027-01-02 の画面確認後/);
    assert.match(await page.$eval('#report-source',node=>node.textContent),/翌日（2027-01-01）の会議/);
    await go(0);
    async function checkProfile(character, closeWithEscape = false) {
      const selector = `#chat-thread button[data-character="${character}"]`;
      await page.click(selector);
      assert.equal(await page.$eval('#profile-dialog', node => node.open), true);
      assert.equal(await page.$eval('#profile-name', node => node.textContent), data.characters[character].name);
      assert.equal(await page.$$eval('#profile-hints li', nodes => nodes.length), data.characters[character].hints.length);
      if (data.characters[character].image) await page.waitForFunction(() => { const img = document.querySelector('#profile-art img'); return img.complete && img.naturalWidth > 0; });
      if (character === 'orihara') await page.screenshot({ path: path.join(os.tmpdir(), 'explanation-profile.png'), fullPage: false });
      if (closeWithEscape) await page.keyboard.press('Escape'); else await page.click('#profile-close');
      assert.equal(await page.$eval('#profile-dialog', node => node.open), false);
      assert.equal(await page.evaluate(character => document.activeElement.dataset.character === character, character), true, 'focus returns to portrait');
    }
    for (let i = 0; i < data.problems.length; i++) {
      const q = data.problems[i]; await go(i);
      assert.equal(await page.$eval('#memo-title',node=>node.textContent),q.document.fileName.replaceAll('{{dateCompact}}',dates.yesterday.replaceAll('-','')).replaceAll('{{date}}',dates.yesterday));
      assert.equal(await page.$eval('#source-caption',node=>node.textContent),q.document.caption);
      assert.equal(await page.$eval('[data-close-window="source"]',node=>node.getAttribute('aria-label')),`${q.document.label}を閉じる`);
      assert.equal(await page.$eval('#chat-title', node => node.textContent), `${q.recipient.name}とのチャット`);
      assert.equal(await page.$eval('#request time', node => node.textContent), '09:40');
      assert.equal(await page.$$eval('#options input', nodes => nodes.length), 3);
      const raw = fs.readFileSync(path.join(root, 'data', q.report), 'utf8');
      assert.doesNotMatch(raw,/昨日|今日|本日|明日/,`${q.code}: report dates must not accidentally use the chat's reference day`);
      const expected = raw.replaceAll('{{date}}', dates.yesterday).replaceAll('{{today}}', dates.today).replaceAll('{{tomorrow}}', dates.tomorrow).trimEnd() + '\n';
      assert.equal(await page.$eval('#report-source', node => node.textContent), expected);
      assert.doesNotMatch(await page.$eval('#report-source',node=>node.textContent),/\{\{/,'all report date placeholders are resolved');
      if(['M03','M10','A03'].includes(q.code)) {
        assert.match(raw,/## 発言メモ/);
        assert.doesNotMatch(raw,/## (合意済み|未決事項|作業への影響)/,'conversation notes do not pre-sort the answer');
        await page.screenshot({path:path.join(os.tmpdir(),`explanation-conversation-${q.code}.png`),fullPage:false});
      }
      const layout = await page.evaluate(() => {
        const source = document.querySelector('#source-panel').getBoundingClientRect(), chat = document.querySelector('#chat-panel').getBoundingClientRect(), answer = document.querySelector('#answer-form').getBoundingClientRect();
        const options = [...document.querySelectorAll('.option')].map(node => node.getBoundingClientRect());
        return source.right < chat.left && Math.abs(source.top - chat.top) < 1 && answer.left >= chat.left && answer.bottom <= innerHeight && options.every((rect,j) => !j || rect.top >= options[j-1].bottom);
      });
      assert.equal(layout, true, `question ${i + 1} fits desktop with 3 vertical choices`);
      await checkProfile(q.character, true);
      // An unsent choice is retained across question navigation.
      await page.click(`input[value="${q.options[0].id}"]`);
      await go((i + 1) % data.problems.length); await go(i);
      assert.equal(await page.$eval(`input[value="${q.options[0].id}"]`, node => node.checked), true);
      for (const option of q.options) {
        await page.click(`input[value="${option.id}"]`);
        const before = await page.evaluate(() => Date.now()); await page.click('#submit');
        assert.equal(await page.$eval('#sent-text', node => node.textContent), option.text);
        if (i === 0 && option === q.options[0]) {
          assert.equal(await page.$eval('#reaction', node => node.hidden), true);
          assert.equal(await page.$eval('#robot-entry', node => node.hidden), true);
          await page.waitForFunction(() => !document.querySelector('#typing-indicator').hidden);
          assert.equal(await page.$eval('#reaction', node => node.hidden), true);
          await page.screenshot({ path: path.join(os.tmpdir(), 'explanation-typing.png'), fullPage: false });
          await page.waitForFunction(() => !document.querySelector('#reaction').hidden);
          assert.equal(await page.$eval('#typing-indicator', node => node.hidden), true);
          assert.equal(await page.$eval('#robot-entry', node => node.hidden), true);
          await page.waitForFunction(() => !document.querySelector('#robot-entry').hidden);
          assert.equal(await page.$eval('#feedback', node => node.hidden), true);
        }
        if (i === 0 && option === q.options[0]) await waitForAI(); else await finish();
        assert.equal(await page.$eval('#reaction .dialogue', node => node.textContent), option.reaction);
        assert.equal(await page.$eval('#reason', node => node.textContent), option.reason);
        assert.equal(await page.$eval('#perspective', node => node.textContent), option.perspective);
        assert.equal(await page.$eval('#better', node => node.hidden), option.id === q.answer);
        assert.equal(await page.$eval('#answer-form', node => node.hidden), true);
        const stamp = await page.$eval('#sent-time', node => ({ iso: node.dateTime, text: node.textContent, now: Date.now(), expected: new Date(node.dateTime).toLocaleTimeString('en-GB', { timeZone: 'Asia/Tokyo', hour: '2-digit', minute: '2-digit' }) }));
        assert.equal(Date.parse(stamp.iso) >= before && Date.parse(stamp.iso) <= stamp.now, true); assert.equal(stamp.text, stamp.expected);
        assert.equal(await page.evaluate(() => {
          const title = document.querySelector('#outcome').getBoundingClientRect(), thread = document.querySelector('#chat-thread').getBoundingClientRect();
          return title.top >= thread.top && title.bottom <= thread.bottom && title.top >= 0 && title.bottom <= innerHeight;
        }), true);
        await page.click('#retry');
      }
      await page.screenshot({ path: path.join(os.tmpdir(), `explanation-${q.character}-desktop.png`), fullPage: false });
    }
    // In-flight replies must not leak into a different conversation; returning
    // after the deadlines restores the finished sequence without replaying it.
    await go(0); await page.click('#options input'); await page.click('#submit');
    await go(1);
    assert.equal(await page.$eval('#sent', node => node.hidden), true);
    await page.click('#options input'); await page.click('#submit');
    await page.click('#request [data-character="orihara"]');
    await waitForAI();
    assert.equal(await page.$eval('#profile-dialog', node => node.open), true);
    assert.equal(await page.evaluate(() => document.querySelector('#profile-dialog').contains(document.activeElement)), true, 'AI arrival does not steal modal focus');
    await page.click('#profile-close');
    assert.equal(await page.$eval('#reaction .dialogue', node => node.textContent), data.problems[1].options[0].reaction);
    await go(0);
    assert.equal(await page.$eval('#feedback', node => node.hidden), false);
    assert.equal(await page.$eval('#typing-indicator', node => node.hidden), true);
    assert.equal(await page.$eval('#reaction .dialogue', node => node.textContent), data.problems[0].options[0].reaction);
    // Sent conversations, expanded details and timestamps survive navigation.
    await go(2); await page.click('#options input'); await page.click('#submit');
    await finish();
    await checkProfile('player'); await checkProfile('ai', true);
    await page.click('#robot-details summary');
    const timestamp = await page.$eval('#sent-time', node => node.dateTime);
    await go(0); await go(2); await finish();
    assert.equal(await page.$eval('#answer-form', node => node.hidden), true);
    assert.equal(await page.$eval('#sent-time', node => node.dateTime), timestamp);
    assert.equal(await page.$eval('#robot-details', node => node.open), true);
    await page.click('#next-problem');await page.waitForFunction(()=>!openingActive);assert.equal(await page.evaluate(()=>current),3);
    for (const width of [320, 390]) {
      await page.setViewport({ width, height: 844, deviceScaleFactor: width === 390 ? 2 : 1 });
      for (const i of [4,7,11,13,16,23,30,41]) {
        const q = data.problems[i]; await go(i);
        if (await page.$eval('#answer-form', node => node.hidden)) { await finish(); await page.click('#retry'); }
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
        if (i===4) assert(await page.evaluate(()=>{
          const width=document.documentElement.clientWidth;
          return workspace.clientWidth===width&&workspace.scrollWidth===2*width&&
            [...workspace.children].every(panel=>panel.getBoundingClientRect().width===width);
        }), 'each mobile panel occupies one full viewport width');
        if (i===4) assert(await page.evaluate(()=>{
          const dock=$('desktop-dock').getBoundingClientRect(), area=workspace.getBoundingClientRect();
          const bars=[...document.querySelectorAll('body > header, body > .site-footer')];
          return bars.every(bar=>getComputedStyle(bar).display==='none')&&Math.abs(area.top)<1&&
            Math.abs(area.bottom-dock.top)<1&&Math.abs(dock.bottom-innerHeight)<1;
        }), 'the mobile exercise fills the area above its dock without the site header or footer');
        await checkProfile(q.character, true);
        await page.focus(`input[value="${q.answer}"]`); await page.keyboard.press('Space'); await page.click('#submit');
        await finish();
        assert.equal(await page.$eval('#feedback', node => node.hidden), false);
        if(i===41) {
          const text=await page.$eval('#sent-text',node=>node.textContent);
          const waitForPanel=kind=>page.waitForFunction(kind=>{
            const panel=windowPanels[kind], box=workspace.getBoundingClientRect();
            return !panel.inert&&Math.abs(panel.getBoundingClientRect().left-box.left)<2;
          },{},kind);
          await page.click('[data-open-window="source"]');await waitForPanel('source');
          assert.equal(await page.$eval('#chat-panel',node=>node.inert),true);
          const box=await page.$eval('#source-panel .panel-bar',node=>{
            node.scrollIntoView({block:'start'});
            const r=node.getBoundingClientRect();return {x:r.left+r.width-25,y:r.top+r.height/2};
          });
          const touch=(type,x)=>page._client.send('Input.dispatchTouchEvent',{
            type,touchPoints:type==='touchEnd'?[]:[{x,y:box.y}]
          });
          await page._client.send('Emulation.setTouchEmulationEnabled',{enabled:true});
          try{
            await touch('touchStart',box.x);
            for(let step=1;step<=8;step++)await touch('touchMove',box.x-(width-90)*step/8);
            await touch('touchEnd');await waitForPanel('chat');
          }finally{await page._client.send('Emulation.setTouchEmulationEnabled',{enabled:false});}
          assert.equal(await page.$eval('[data-open-window="chat"]',node=>node.getAttribute('aria-expanded')),'true');
          assert.equal(await page.$eval('#sent-text',node=>node.textContent),text,'swiping between mobile panels preserves sent messages');
        }
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
        await page.$eval('#retry', node => node.scrollIntoView({ block: 'center' }));
        await page.click('#retry');
      }
      await page.screenshot({ path: path.join(os.tmpdir(), `explanation-mobile-${width}.png`), fullPage: true });
    }
    assert.deepEqual(errors, []); assert.deepEqual(failed, []);
    console.log('PASS: title/game backgrounds, staged app opening/typing/question/choices, cancellation, title cards/explorer, 42 questions / 126 replies, staged chat, desktop/mobile');
  } finally { if (browser) await browser.close(); server.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
