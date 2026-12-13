const assert = require('node:assert/strict');
const puppeteer = require('puppeteer');
const {createServer} = require('../tools/serve.cjs');
const {DRILL_MUSIC_CUES} = require('../src/scripts/audio/drill-profiles.js');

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
    page.on('request', request => request.url().startsWith(base) ? request.continue() : request.abort());
    await page.setViewport({width: 1440, height: 900});
    await page.goto(base + 'clearer-explanation-drill/?debug=1', {waitUntil: 'domcontentloaded'});
    await page.waitForFunction(() => window.workbookSoundDebug && !document.querySelector('#title-screen').hidden);
    await page.click('#title-heading');

    const selectProblem = index => page.evaluate(index => {
      if (document.querySelector('#exercise').hidden) openExercise(index);
      else renderProblem(index);
    }, index);
    const trackTime = id => page.evaluate(id => {
      return workbookSoundDebug.snapshot().engine.tracks.find(track => track.name === id)?.time;
    }, id);
    const waitForTrack = id => page.waitForFunction(id => {
      const {engine} = workbookSoundDebug.snapshot();
      const track = engine.tracks.find(track => track.name === id);
      return engine.program.current === id && track && !track.paused && track.time > .3;
    }, {}, id);

    const {title, ...themes} = DRILL_MUSIC_CUES['clearer-explanation-drill'];
    await waitForTrack(title);
    const problems = await page.evaluate(() => data.problems.map(({theme, character}) => ({theme, character})));
    assert.deepEqual(new Set(Object.keys(themes)), new Set(problems.map(({theme}) => theme)));
    assert.equal(new Set([title, ...Object.values(themes)]).size, 7);
    for (const [theme, id] of Object.entries(themes)) {
      const index = problems.findIndex(problem => problem.theme === theme);
      const other = problems.findIndex(problem => problem.theme === theme && problem.character !== problems[index].character);
      assert(other >= 0, 'theme includes another conversation partner');
      await selectProblem(index);
      await waitForTrack(id);
      const before = await trackTime(id);
      await selectProblem(other);
      assert.equal(await page.evaluate(() => workbookSoundDebug.snapshot().current), id);
      assert((await trackTime(id)) >= before, 'same theme keeps playback position across different partners');
    }

    await page.click('#back-title');
    await waitForTrack(title);
    await page.goto('about:blank');
    await page.setRequestInterception(false);
    console.log('PASS: title and six question themes play, partner changes preserve the cue, returning restores title music');
  } finally {
    await browser?.close();
    await new Promise(resolve => server.close(resolve));
  }
}

run().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
