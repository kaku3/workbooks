const assert = require('node:assert/strict');
const puppeteer = require('puppeteer');
const {createServer} = require('../tools/serve.cjs');

async function run() {
  const server = createServer({development: false});
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  let browser;
  try {
    browser = await puppeteer.launch({
      executablePath: process.env.TOWN_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
      headless: true,
      pipe: true,
    });
    const page = await browser.newPage();
    const base = `http://127.0.0.1:${server.address().port}/workbooks/`;
    await page.setRequestInterception(true);
    page.on('request', req => req.url().startsWith(base) ? req.continue() : req.abort());
    await page.setViewport({width: 1440, height: 940});
    const visit = async params => {
      await page.goto(base + 'design-block-drill/?debug=1' + params, {waitUntil: 'domcontentloaded'});
      await page.waitForFunction(() => window.workbookSoundDebug && !document.documentElement.classList.contains('booting'));
      await page.evaluate(async () => {
        const {audioManager} = await import('../town/scripts/audio/audio-manager.js');
        const effect = audioManager.effect;
        window.played = [];
        audioManager.effect = async (name, options) => {
          const ok = await effect(name, options);
          if (ok) played.push({name, rate: options?.rate});
          return ok;
        };
      });
    };
    const track = (id, bpm) => page.waitForFunction((id, bpm) => {
      const {engine} = workbookSoundDebug.snapshot();
      const music = engine.tracks.find(item => item.name === id);
      const expectedDuration = 16 * 4 * 60 / bpm;
      return engine.program.current === id && music && !music.paused && music.time > .2
        && Math.abs(music.duration - expectedDuration) < .08;
    }, {}, id, bpm);

    await visit('');
    await page.mouse.click(20, 20);
    await track('design_block_02', 105);
    await visit('&mode=story');
    await page.waitForSelector('#storyDialog[open]');
    await page.keyboard.press('ArrowRight');
    await track('design_block_03', 100);
    await page.waitForFunction(() => new Set(played.filter(event => event.name === 'dialogue_tick').map(event => event.rate)).size >= 2);
    await page.click('#storySkip');
    await track('design_block_01', 95);
    const voiceCount = () => page.evaluate(() => played.filter(event => event.name === 'dialogue_tick').length);
    const before = await voiceCount();
    await new Promise(resolve => setTimeout(resolve, 200));
    assert.equal(await voiceCount(), before, 'skipping stops the dialogue voice');

    await visit('&drill=order-system&fresh=1');
    await page.keyboard.press('ArrowRight');
    await page.evaluate(() => {
      const assignment = document.querySelector('#assignmentDialog');
      if (assignment.open) assignment.close();
      const speed = document.querySelector('#speed button:last-child');
      speed.dataset.speed = 1;
      speed.click();
      document.querySelector('#batch').click();
    });
    await page.waitForSelector('#batchResult[open]');
    await page.waitForFunction(() => played.some(event => event.name === 'answer_incorrect'));
    const resultSounds = () => page.evaluate(() => played.map(event => event.name).filter(name => /^(test_pass|test_fail|answer_)/.test(name)));
    const moveCount = () => page.evaluate(() => played.filter(event => event.name === 'test_move').length);
    const batchSounds = await resultSounds();
    const batchMoves = await moveCount();
    assert(batchMoves > 0, 'batch playback plays movement sounds');
    assert.equal(batchSounds.filter(name => name === 'test_pass').length, 1);
    assert.equal(batchSounds.filter(name => name === 'test_fail').length, 6);
    assert.equal(batchSounds.at(-1), 'answer_incorrect');
    await page.evaluate(() => {
      document.querySelector('#batchResult').close();
      document.querySelector('.case[data-result="pass"]').click();
      document.querySelector('#play').click();
    });
    await page.waitForFunction(() => played.filter(event => event.name === 'test_pass').length === 2);
    await page.evaluate(() => document.querySelector('#step').click());
    assert.deepEqual(await resultSounds(), [...batchSounds, 'test_pass'], 'rerendering a completed case is silent');
    const playMoves = await moveCount();
    assert(playMoves > batchMoves, 'individual playback plays movement sounds');
    const changedBlock = await page.evaluate(() => {
      document.querySelector('#cases .case').click();
      document.querySelector('#reset').click();
      const initial = document.querySelector('#tokens .token').dataset.nodeId;
      document.querySelector('#step').click();
      return document.querySelector('#tokens .token').dataset.nodeId !== initial;
    });
    assert(changedBlock, 'manual step moves the input to another block');
    await page.waitForFunction(count => played.filter(event => event.name === 'test_move').length === count + 1, {}, playMoves);
    console.log('PASS: scene BGM, dialogue pitches and skip, case results, and movement in Batch, Play and Step');
  } finally {
    await browser?.close();
    await new Promise(resolve => server.close(resolve));
  }
}

run().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
