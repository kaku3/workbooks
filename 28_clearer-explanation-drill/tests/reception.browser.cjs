const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), http = require('node:http'), os = require('node:os');
const puppeteer = require('puppeteer');
const root = path.resolve(__dirname, '../src');
const data = JSON.parse(fs.readFileSync(path.join(root, 'data/reception.json'), 'utf8'));
const server = http.createServer((req, res) => {
  const file = path.resolve(root, '.' + (req.url === '/' ? '/index.html' : req.url));
  if (!file.startsWith(root + path.sep)) return res.writeHead(403).end();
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
    assert.equal(await page.$$eval('.theme-folder',nodes=>nodes.length),6);
    assert.equal(await page.$$eval('.question-file:not(:disabled)',nodes=>nodes.length),0,'new users cannot review unplayed questions');
    await page.evaluate(()=>startPractice(0));
    assert.equal(await page.$eval('#exercise',node=>node.hidden),true,'unplayed questions cannot be opened directly');
    assert.equal(await page.evaluate(()=>[...document.querySelectorAll('.mode-panel')].every(n=>n.getBoundingClientRect().bottom<=innerHeight)),true,'both title modes fit desktop');
    assert.equal(await page.evaluate(()=>{
      const panels=[...document.querySelectorAll('.mode-panel')];return Math.abs(panels[0].getBoundingClientRect().height-panels[1].getBoundingClientRect().height)<1;
    }),true,'title cards have equal heights');
    await page.screenshot({path:path.join(os.tmpdir(),'explanation-title-desktop.png'),fullPage:true});
    assert.equal(await page.$eval('#review-panel',node=>node.hidden),false,'review UI stays visible before playing');
    assert.equal(await page.$eval('#review-panel',node=>node.inert && node.classList.contains('is-locked')),true,'empty review UI is greyed out and inert');
    await page.click('.theme-folder summary');
    assert.equal(await page.$eval('.theme-folder',node=>node.open),false,'locked folders cannot be opened');
    await page.click('[data-course="5"]');await page.click('#back-title');
    assert.equal(await page.evaluate(()=>currentRoom), 'title','rapid return restores the title background');
    assert.equal(await page.evaluate(()=>openingActive || openingTimers.length>0),false,'returning to title cancels the opening sequence');
    assert.equal(await page.$$eval('.question-file:not(:disabled)',nodes=>nodes.length),0,'opening a question alone does not unlock review');
    assert.equal(await page.$eval('#review-panel',node=>node.inert),true);
    for(const count of [5,10]) {
      await page.click(`[data-course="${count}"]`);
      const indices=await page.evaluate(()=>course.slice());
      assert.equal(indices.length,count);assert.equal(new Set(indices).size,count);
      assert.equal(await page.$eval('#problem-nav',node=>node.hidden),true);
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
      await page.click('#result-title');
      assert.equal(await page.$eval('#review-panel',node=>node.inert || node.classList.contains('is-locked')),false,'answering unlocks the review UI');
    }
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
    await page.click('[data-level="上級"]');
    assert.equal(await page.$$eval('.question-file',nodes=>nodes.length),14);
    assert.equal(await page.$$eval('.level-tag',nodes=>nodes.every(n=>n.textContent==='上級')),true);
    await page.click('[data-level=""]');
    const folderLayout=await page.evaluate(()=>{
      const panel=$('review-panel'), list=$('theme-folders'), before=panel.getBoundingClientRect().height;
      for(const folder of list.querySelectorAll('details'))folder.open=true;
      const result={same:panel.getBoundingClientRect().height===before,scrolls:list.scrollHeight>list.clientHeight};
      list.scrollTop=list.scrollHeight;result.scrolled=list.scrollTop>0;return result;
    });
    assert.deepEqual(folderLayout,{same:true,scrolls:true,scrolled:true},'explorer scrolls without growing the card');
    await page.evaluate(()=>{for(const folder of $('theme-folders').querySelectorAll('details'))folder.open=false;$('theme-folders').scrollTop=0;});
    await page.screenshot({path:path.join(os.tmpdir(),'explanation-title-with-review-desktop.png'),fullPage:true});
    const savedCodes=await page.evaluate(()=>[...played]);
    assert.equal(savedCodes.length>=10,true);
    await page.reload();await page.waitForFunction(()=>!document.querySelector('#title-screen').hidden);
    assert.equal(await page.$$eval('.question-file:not(:disabled)',nodes=>nodes.length),savedCodes.length,'played history survives reload');
    await page.click('[data-filter-character="saeki"]');
    assert.equal(await page.$$eval('.question-file',nodes=>nodes.every(n=>n.querySelector('.file-person').textContent==='佐伯')),true);
    await page.click('[data-filter-character="saeki"]');
    assert.equal(await page.$$eval('.question-file',nodes=>nodes.length),42,'clicking selected person clears the filter');
    const reviewIndex=await page.$eval('.question-file:not(:disabled)',node=>Number(node.dataset.question));
    await page.$eval('.question-file:not(:disabled)',node=>node.closest('details').open=true);
    await page.click(`.question-file[data-question="${reviewIndex}"]`);
    await page.waitForFunction(()=>!openingActive);
    assert.equal(await page.$eval('#title-screen',node=>node.hidden),true);
    assert.equal(await page.$eval('#answer-form',node=>node.hidden),false,'review begins with a fresh answer');
    assert.equal(await page.$$eval('#problem-select option',nodes=>nodes.every(n=>n.value!=='')),true);
    assert.equal(await page.evaluate(()=>filteredIndices().every(i=>played.has(data.problems[i].code))),true,'review navigation cannot reach unplayed questions');
    await page.click('#back-title');
    for(const width of [320,390]) {
      await page.setViewport({width,height:844});
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
      await page.screenshot({path:path.join(os.tmpdir(),`explanation-title-mobile-${width}.png`),fullPage:true});
    }
    await page.setViewport({width:1366,height:768});
    await page.evaluate(()=>{played=new Set(data.problems.map(q=>q.code));browseLevel='';browseCharacter='';startPractice(0);$('theme-filter').value='';updateCatalog();states=data.problems.map(()=>({}));problem=null;renderProblem(0);});
    assert.equal(data.problems.length, 42);
    assert.equal(await page.$$eval('#problem-select option', nodes => nodes.length), 42);
    for (const level of ['初級','中級','上級']) assert.equal(data.problems.filter(q => q.level === level).length, 14);
    for (const theme of new Set(data.problems.map(q => q.theme))) assert.equal(data.problems.filter(q => q.theme === theme).length, 7);
    for (let i=0;i<3;i++) assert.equal(data.problems.filter(q=>q.options[i].id===q.answer).length,14);
    assert.equal(data.problems.filter(q=>q.character==='mita').length,8);
    assert.equal(data.problems.filter(q=>q.character==='makabe').length,10);
    const go = i => page.select('#problem-select', String(i));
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
      assert.equal(await page.$eval('#chat-title', node => node.textContent), `${q.recipient.name}とのチャット`);
      assert.equal(await page.$eval('#request time', node => node.textContent), '09:40');
      assert.equal(await page.$$eval('#options input', nodes => nodes.length), 3);
      const raw = fs.readFileSync(path.join(root, 'data', q.report), 'utf8');
      assert.doesNotMatch(raw,/昨日|今日|本日|明日/,`${q.code}: report dates must not accidentally use the chat's reference day`);
      const expected = raw.replaceAll('{{date}}', dates.yesterday).replaceAll('{{today}}', dates.today).replaceAll('{{tomorrow}}', dates.tomorrow).trimEnd() + '\n';
      assert.equal(await page.$eval('#report-source', node => node.textContent), expected);
      assert.doesNotMatch(await page.$eval('#report-source',node=>node.textContent),/\{\{/,'all report date placeholders are resolved');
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
    await page.click('#next-problem');await page.waitForFunction(()=>!openingActive); assert.equal(await page.$eval('#problem-select', node => node.value), '3');
    await page.select('#level-filter','上級');
    assert.equal(await page.$$eval('#problem-select option',nodes=>nodes.length),14);
    await page.select('#theme-filter',data.problems.find(q=>q.code==='A06').theme);
    assert.equal(await page.$$eval('#problem-select option',nodes=>nodes.length),3);
    await page.select('#level-filter','初級');
    assert.equal(await page.$$eval('#problem-select option',nodes=>nodes.length),2);
    await page.select('#theme-filter','');await page.select('#level-filter','');
    for (const width of [320, 390]) {
      await page.setViewport({ width, height: 844, deviceScaleFactor: width === 390 ? 2 : 1 });
      for (const i of [2,18,41]) {
        const q = data.problems[i]; await go(i);
        if (await page.$eval('#answer-form', node => node.hidden)) { await finish(); await page.click('#retry'); }
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
        await checkProfile(q.character, true);
        await page.focus(`input[value="${q.answer}"]`); await page.keyboard.press('Space'); await page.click('#submit');
        await finish();
        assert.equal(await page.$eval('#feedback', node => node.hidden), false);
        if(i===41) {
          const text=await page.$eval('#sent-text',node=>node.textContent);
          await page.click('[data-close-window="chat"]');await page.click('[data-open-window="chat"]');
          assert.equal(await page.$eval('#sent-text',node=>node.textContent),text,'mobile window reopening preserves sent messages');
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
