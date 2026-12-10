const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const os = require('node:os');
const puppeteer = require('puppeteer');
const root = path.resolve(__dirname, '../src');
const data = JSON.parse(fs.readFileSync(path.join(root, 'data/problems.json'), 'utf8'));
const server = http.createServer((req, res) => {
  const file = path.resolve(root, '.' + (req.url === '/' ? '/index.html' : req.url));
  if (!file.startsWith(root + path.sep)) { res.writeHead(403).end(); return; }
  fs.readFile(file, (err, content) => {
    if (err) { res.writeHead(404).end(); return; }
    const mime = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png' };
    res.setHeader('Content-Type', mime[path.extname(file)] || 'application/octet-stream'); res.end(content);
  });
});
(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  let browser;
  try {
    browser = await puppeteer.launch({ executablePath: process.env.TOWN_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true, pipe: true });
    const page = await browser.newPage(), errors = [];
    page.on('pageerror', error => errors.push(String(error)));
    await page.setViewport({ width: 1280, height: 1000 });
    await page.goto(`http://127.0.0.1:${server.address().port}/previous.html`);
    await page.waitForFunction(() => !document.querySelector('#start').disabled);
    await page.waitForFunction(() => [...document.querySelectorAll('.cast img')].every(img => img.complete && img.naturalWidth > 0));
    assert.equal(data.problems.length, 4);
    assert.equal(new Set(data.problems.map(q => q.character)).size, 4);
    assert.equal(await page.$$eval('.cast img', imgs => imgs.every(img => img.complete && img.naturalWidth > 0)), true);
    assert.equal(data.problems.every(q => q.options.length === 3), true);
    assert.equal(data.problems.every(q => q.facts.length === 6 && q.sorting.notes.length === q.facts.length), true);
    // Organizing is a scratchpad: move, undo, reorder and reset without grading.
    await page.click('#start');
    assert.equal(await page.$eval('#answer-form', el => el.hidden), true);
    assert.equal(await page.$eval('#desk-panel', el => el.hidden), true);
    await page.screenshot({ path: path.join(os.tmpdir(), 'clearer-chat-initial.png'), fullPage: true });
    await page.click('#open-desk');
    assert.equal(await page.$eval('#chat-panel', el => el.hidden), true);
    assert.equal(await page.$$eval('[data-zone="current"] .fact-card', cards => cards.length), 1, 'starts with one worked example');
    assert.equal(await page.$eval('#desk-request', el => el.textContent), `佐伯「${data.problems[0].request}」`);
    assert.equal(await page.$eval('#desk-task', el => el.textContent), data.problems[0].task);
    const firstFact = data.problems[0].facts[1];
    await page.click('.fact-card[data-fact="1"]');
    assert.equal(await page.$eval('.fact-card[data-fact="1"]', el => el.getAttribute('aria-pressed')), 'true');
    await page.click('[data-zone="current"] .place-card');
    assert.equal(await page.$eval('[data-zone="current"] .fact-card[data-fact="1"]', el => el.textContent), firstFact);
    assert.equal(await page.$eval('#sort-explanation', el => el.textContent.includes('今できるようになったこと')), true);
    await page.click('.fact-card[data-fact="1"]');
    await page.click('[data-zone="source"] .place-card');
    assert.equal(await page.$$eval('#facts .fact-card', cards => cards.length), data.problems[0].facts.length - 1);
    // Exercise native HTML drag handlers, including insertion before another card.
    await page.evaluate(() => {
      const source = document.querySelector('.fact-card[data-fact="1"]');
      const dest = document.querySelector('[data-zone="next"] .fact-cards');
      const transfer = new DataTransfer();
      source.dispatchEvent(new DragEvent('dragstart', { bubbles: true, dataTransfer: transfer }));
      dest.dispatchEvent(new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer: transfer }));
      dest.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: transfer }));
      source.dispatchEvent(new DragEvent('dragend', { bubbles: true, dataTransfer: transfer }));
    });
    assert.equal(await page.$eval('.fact-card[data-fact="1"]', el => el.closest('.sort-zone').dataset.zone), 'next');
    await page.click('#sort-reset');
    assert.equal(await page.$$eval('#facts .fact-card', cards => cards.map(card => Number(card.dataset.fact)).join(',')), '1,2,3,4,5');
    await page.click('#sort-model');
    assert.equal(await page.$$eval('#facts .fact-card', cards => cards.length), 0);
    assert.equal(await page.$$eval('.fact-card', cards => cards.length), 6);
    for (const zone of ['current', 'next', 'extra']) assert.equal(await page.$$eval(`[data-zone="${zone}"] .fact-card`, cards => cards.length), 2);
    await page.click('#sort-reset');
    await page.focus('.fact-card[data-fact="1"]'); await page.keyboard.press('Space');
    assert.equal(await page.$eval('.fact-card[data-fact="1"]', el => el.getAttribute('aria-pressed')), 'true');
    await page.click('#sort-hint');
    assert.equal(await page.$eval('#sort-explanation', el => el.textContent.includes('今できるようになったこと')), true);
    await page.click('[data-zone="extra"] .place-card');
    await page.screenshot({ path: path.join(os.tmpdir(), 'clearer-desk.png'), fullPage: true });
    await page.click('#return-chat');
    await page.click('input[value="b"]');
    await page.click('#desk-tab');
    assert.equal(await page.$$eval('[data-zone="extra"] .fact-card', cards => cards.length), 1, 'switching retains cards');
    await page.click('#chat-tab');
    assert.equal(await page.$eval('input[value="b"]', el => el.checked), true, 'switching retains draft choice');
    await page.click('#submit');
    assert.equal(await page.$eval('#sent-text', el => el.textContent), data.problems[0].options[1].text);
    assert.equal(await page.$eval('#answer-form', el => el.hidden), true);
    await page.click('#desk-tab'); await page.click('#return-chat');
    assert.equal(await page.$eval('#answer-form', el => el.hidden), true, 'submitted reply stays sent');
    assert.equal(await page.$eval('#feedback', el => el.hidden), false);
    assert.equal(await page.$$eval('[data-zone="extra"] .fact-card', cards => cards.length), 1, 'answer preserves the scratchpad');
    await page.click('#next');
    assert.equal(await page.$$eval('#facts .fact-card', cards => cards.length), data.problems[1].facts.length - 1, 'next question resets cards');
    await page.click('#quit');
    for (let choice = 0; choice < 3; choice++) {
      await page.click('#start');
      for (let i = 0; i < 4; i++) {
        const q = data.problems[i], option = q.options[choice];
        assert.equal(await page.$eval('#feedback', el => el.hidden), true);
        assert.equal(await page.$eval('#submit', el => el.disabled), true);
        await page.click('#open-desk'); await page.click('#return-chat');
        assert.equal(await page.$eval('#reply-task', el => el.textContent), q.task);
        await page.click(`input[value="${option.id}"]`);
        await page.click('#submit');
        assert.equal(await page.$eval('#reaction .dialogue', el => el.textContent), option.reaction);
        const correct = option.id === q.answer;
        assert.equal(await page.$eval('#improvement', el => el.textContent), correct ? option.readingEffect : option.improvement);
        assert.equal(await page.$eval('#difference', el => el.textContent), correct ? option.whyGood : option.difference);
        assert.equal(await page.$eval('#chosen-panel', el => el.hidden), correct);
        assert.equal(await page.$eval('#comparison', el => el.classList.contains('single')), correct);
        assert.equal(await page.$eval('#reason-label', el => el.textContent), correct ? 'この書き方がよい理由' : 'どこが違う？');
        assert.equal(await page.$eval('#recommended', el => el.textContent), q.options.find(o => o.id === q.answer).text);
        assert.equal(await page.evaluate(() => document.activeElement.id), 'sent-title');
        assert.equal(await page.$eval('#sent-text', el => el.textContent), option.text);
        assert.equal(await page.$eval('#comparison', el => el.hidden), correct, 'correct reply is shown only in the conversation');
        assert.equal(await page.$$eval('#options input', inputs => inputs.every(input => input.disabled)), true);
        if (choice === 0 && i === 0) await page.screenshot({ path: path.join(os.tmpdir(), 'clearer-feedback-desktop.png'), fullPage: true });
        await page.click('#next');
      }
      assert.equal(await page.$eval('#result', el => el.hidden), false);
      const correctCount = data.problems.filter(q => q.options[choice].id === q.answer).length;
      assert.equal(await page.$eval('#score', el => el.textContent), `この場面のおすすめを選んだ数：${correctCount} / 4`);
      assert.equal(await page.$$eval('#recap details', nodes => nodes.length), 4);
      assert.equal(await page.$$eval('#recap details', cards => cards.filter(card => card.textContent.includes('この場面のおすすめ')).length), 4 - correctCount);
      await page.click('#back');
    }
    for (const width of [320, 390]) {
      await page.setViewport({ width, height: 844, deviceScaleFactor: width === 390 ? 2 : 1 });
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
      await page.click('#start');
      await page.click('#open-desk');
      await page.click('.fact-card[data-fact="1"]');
      await page.click('[data-zone="current"] .place-card');
      assert.equal(await page.$$eval('[data-zone="current"] .fact-card', cards => cards.length), 2, 'tap controls work on mobile');
      await page.screenshot({ path: path.join(os.tmpdir(), `clearer-desk-${width}.png`), fullPage: true });
      await page.click('#return-chat');
      for (let i = 0; i < 4; i++) {
        const q = data.problems[i];
        if (i > 0) { await page.click('#open-desk'); await page.click('#return-chat'); }
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
        await page.click(`input[value="${q.answer}"]`); await page.click('#submit');
        await page.waitForFunction(() => [...document.querySelectorAll('#reaction img')].every(img => img.complete && img.naturalWidth > 0));
        await page.waitForFunction(() => [...document.querySelectorAll('#player-portrait img')].every(img => img.complete && img.naturalWidth > 0));
        assert.equal(await page.evaluate(() => {
          const face = document.querySelector('#player-portrait').getBoundingClientRect();
          const bubble = document.querySelector('.outgoing-message .sent-message').getBoundingClientRect();
          return face.left >= bubble.right && Math.abs(face.top - bubble.top) < 2;
        }), true, 'player portrait sits to the right of the outgoing bubble');
        assert.match(await page.$eval('#reaction img', img => img.currentSrc), new RegExp(`-portrait-${width === 390 ? 176 : 88}\\.png$`));
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
        if (i === 0) await page.screenshot({ path: path.join(os.tmpdir(), `clearer-feedback-${width}.png`), fullPage: true });
        await page.click('#next');
      }
      assert.match(await page.$eval('#score', el => el.textContent), /4 \/ 4/);
      assert.equal(await page.$$eval('#recap details', cards => cards.some(card => card.textContent.includes('この場面のおすすめ'))), false);
      await page.click('#retry');
      assert.equal(await page.$eval('#feedback', el => el.hidden), true);
      await page.keyboard.press('Tab');
      assert.equal(await page.evaluate(() => document.activeElement.id), 'chat-tab');
      await page.click('#open-desk'); await page.click('#return-chat');
      await page.focus('#options input');
      assert.equal(await page.evaluate(() => document.activeElement.type), 'radio');
      await page.keyboard.press('Space');
      assert.equal(await page.$eval('#submit', el => el.disabled), false);
      await page.click('#quit');
    }
    assert.deepEqual(errors, []);
    assert.equal(await page.evaluate(() => localStorage.length), 0);
    console.log('PASS: worked example, card hints, model layout, task briefs, player portrait, navigation, 12 replies, mobile layout');
  } finally { if (browser) await browser.close(); server.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
