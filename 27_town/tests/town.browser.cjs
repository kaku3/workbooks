const {resolveFile,isServable}=require('./support/paths.cjs');
// Run with Node.js and Puppeteer available in the environment.
// Optional: TOWN_BROWSER points to a Chromium/Edge executable.
const fs = require('fs');
const http = require('http');
const path = require('path');
const assert = require('node:assert/strict');
const puppeteer = require('puppeteer');

const root = path.resolve(__dirname, '../../docs');
const baseline = process.argv.includes('--baseline');
const legacy = baseline ? require('child_process').execFileSync('git', ['show', 'HEAD:docs/town/index.html'], {cwd: path.resolve(__dirname, '../..'), encoding: 'utf8'})
  .replace('r.render(scene,camera);dirty=false', 'r.render(scene,camera);if(window.__baseline&&!window.__baseline.readyMs)window.__baseline.readyMs=performance.now();dirty=false')
  .replace(/<\/script>\s*<\/body>/, 'window.__baseline={r,readyMs:0};</script></body>') : null;
const mime = {'.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css', '.png': 'image/png', '.ico': 'image/x-icon', '.mp4': 'video/mp4'};
const server = http.createServer((request, response) => {
  const pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
  const file = resolveFile(root, pathname.replace(/^\/workbooks\//, ''));
  if (!isServable(file)) { response.writeHead(403).end(); return; }
  try {
    const target = fs.statSync(file).isDirectory() ? path.join(file, 'index.html') : file;
    response.setHeader('Content-Type', mime[path.extname(target)] || 'application/octet-stream');
    if (baseline && target === resolveFile(root, 'town/index.html')) { response.end(legacy); return; }
    fs.createReadStream(target).pipe(response);
  } catch { response.writeHead(404).end(); }
});

async function run() {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  let browser;
  const measurements = [];
  try {
    browser = await puppeteer.launch({
      executablePath: process.env.TOWN_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
      headless: true, pipe: true,
      args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']
    });
    const base = `http://127.0.0.1:${server.address().port}/workbooks/`;
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', error => { errors.push(String(error)); console.error(error); });
    if (baseline) {
      for (const viewport of [{width: 1440, height: 900}, {width: 390, height: 844}]) {
        await page.setViewport(viewport);
        await page.goto(base + 'town/index.html', {waitUntil: 'domcontentloaded'});
        await page.waitForFunction(() => window.__baseline?.readyMs > 0);
        measurements.push({...viewport, ...await page.evaluate(async () => {
          let frames = 0, start = performance.now();
          await new Promise(resolve => {
            function sample(now) { frames++; if (now - start < 1200) requestAnimationFrame(sample); else resolve(); }
            requestAnimationFrame(sample);
          });
          const {r, readyMs} = window.__baseline;
          return {readyMs, fps: frames * 1000 / (performance.now() - start), calls: r.info.render.calls,
            triangles: r.info.render.triangles, geometries: r.info.memory.geometries, textures: r.info.memory.textures};
        })});
      }
      const result = {source: 'git HEAD before the current phase', environment: 'Headless Microsoft Edge / SwiftShader; viewport emulation, not a physical smartphone', measurements};
      fs.writeFileSync(path.join(__dirname, '../docs/baseline.json'), JSON.stringify(result, null, 2) + '\n');
      console.log(JSON.stringify(result));
      return;
    }

    async function open(viewport) {
      await page.setViewport(viewport);
      await page.goto(base + 'town/index.html?debug=1', {waitUntil: 'domcontentloaded'});
      await page.waitForFunction(() => window.workbooksTownDebug?.metrics.readyMs > 0, {timeout: 30000});
    }
    async function clickFacility(selector){
      if(await page.$eval('#map-open',node=>getComputedStyle(node).display!=='none')&&await page.$eval('#map-open',node=>node.getAttribute('aria-expanded')!=='true'))await page.click('#map-open');
      await page.click(selector);
    }
    async function settle(position) {
      await page.waitForFunction(position => {
        return Math.abs(window.workbooksTownDebug.state().position - position) < .01 &&
          !document.querySelector('#fixedPlate').classList.contains('is-travelling');
      }, {timeout: 20000}, position);
    }

    for (const viewport of [{width: 1440, height: 900}, {width: 390, height: 844, isMobile: true, hasTouch: true}]) {
      await open(viewport);
      await page.waitForFunction(() => window.workbooksTownDebug.metrics.fps > 0);
      measurements.push({width: viewport.width, height: viewport.height,
        ...await page.evaluate(() => ({...window.workbooksTownDebug.metrics,period:window.workbooksTownDebug.state().lighting.id}))});
      await page.screenshot({path: path.join(require('os').tmpdir(), `workbooks-phase2-station-${viewport.width}.png`)});
      assert.equal(await page.$$eval('#nav [data-destination]', buttons => buttons.length), 8);
      assert.equal(await page.$$eval('[data-shop="STATION"] .product', products => products.length), 0);
      assert.equal(await page.$$eval('[data-shop="WORKSHOP"] .product', products => products.length), 3);
      assert.equal(await page.$eval('#fixedPlate', board => getComputedStyle(board).opacity), '0');
      assert((await page.evaluate(() => window.workbooksTownDebug.state().guide.instructionCorners))
        .every(corner => Math.abs(corner[0]) < 1 && Math.abs(corner[1]) < 1));

      await clickFacility('#nav button:nth-child(2)');
      await page.waitForFunction(() => document.querySelector('#fixedPlate').classList.contains('is-travelling'));
      await settle(12);
      const boards = await page.evaluate(() => [...document.querySelectorAll('.ribbon-panel:not(.is-scenic)')]
        .map(panel => ({width: panel.clientWidth, height: panel.getBoundingClientRect().height,
          overflow: panel.scrollWidth > panel.clientWidth + 1 || panel.scrollHeight > panel.clientHeight + 1})));
      assert(boards.every(panel => !panel.overflow));
      assert(boards.every(panel => Math.abs(panel.height - boards[0].height) < 1));
      assert(boards[1].width < boards[0].width);
      await page.screenshot({path: path.join(require('os').tmpdir(), `workbooks-phase2-workshop-${viewport.width}.png`)});
      await page.waitForFunction(() => window.workbooksTownDebug.state().guide.speed === 0, {timeout: 20000});
      const guide = await page.evaluate(() => window.workbooksTownDebug.state().guide);
      assert(Math.abs(guide.x - 13.6) < .1);
      const point = await page.evaluate(() => window.workbooksTownDebug.projectShop(1));
      await page.mouse.click(point.x, point.y);
      assert.equal(await page.evaluate(() => window.workbooksTownDebug.state().goal), 12);

      await page.click('#all');
      assert.equal(await page.$$eval('#catalogItems a.product', links => links.length), 11);
      const links = await page.$$eval('#catalogItems a.product', links => links.map(link => link.href));
      assert(links.every(link => link.startsWith(base) && !link.includes('/town/')));
      await page.click('#catalogItems .bookshop-entry');
      await page.waitForFunction(()=>document.querySelector('#bookshop').open);
      await page.click('#bookshopGrid [data-book-id]');
      await page.waitForFunction(()=>document.querySelector('#book').open);
      assert.equal(await page.$eval('#book', book => book.open), true);
      await page.waitForSelector('.qiita-map');
      assert.equal(await page.$$eval('.qiita-map-stop',nodes=>nodes.length),4);
      await page.click('#flip');
      assert.equal(await page.$$eval('.qiita-card',nodes=>nodes.length),2);
      await page.click('#shut');
      await page.waitForFunction(()=>document.querySelector('#bookshop').open);
      await page.click('#bookshop-exit');

      // Long-distance travel leaves the guide independent of the camera.
      await clickFacility('#nav button:nth-child(2)');await settle(12);
      await clickFacility('#nav [data-destination="BOOKS"]');
      await page.waitForFunction(() => window.workbooksTownDebug.state().position > 65);
      const travel = await page.evaluate(() => window.workbooksTownDebug.state());
      assert(travel.guide.x < travel.position - 10);
      assert.equal(travel.guide.motion,'dash');
      assert(travel.guide.speed>7&&travel.guide.speed<=32);
      assert.equal(travel.guide.scale,.78);
      await settle(84);
      await page.waitForFunction(()=>window.workbooksTownDebug.state().guide.speed===0,{timeout:12000});
      assert(Math.abs((await page.evaluate(()=>window.workbooksTownDebug.state().guide.x))-85.6)<.03);
      const centered = await page.$eval('[data-shop="BOOKS"]', panel => {
        const rect = panel.getBoundingClientRect(); return Math.abs((rect.left + rect.right) / 2 - innerWidth / 2);
      });
      assert(centered < 2);
      assert.equal(await page.$eval('#quality', button => button.getAttribute('aria-pressed')), 'false');
      await page.click('#settings-open');await page.click('#quality');await page.click('#settings-close');
      assert.equal(await page.evaluate(() => window.workbooksTownDebug.state().lowPower), true);

      await page.evaluate(() => dispatchEvent(new WheelEvent('wheel', {deltaY: -500, cancelable: true})));
      await page.waitForFunction(() => window.workbooksTownDebug.state().goal < 84);
      await clickFacility('#nav button:first-child'); await settle(0);
      // Pointer events exercise the same path used by mouse drags and touch swipes.
      await page.evaluate(() => {
        const canvas = document.querySelector('canvas');
        canvas.dispatchEvent(new PointerEvent('pointerdown', {pointerId: 42, button: 0, clientX: 220, clientY: 340}));
        dispatchEvent(new PointerEvent('pointermove', {pointerId: 42, clientX: 50, clientY: 343, cancelable: true}));
        dispatchEvent(new PointerEvent('pointerup', {pointerId: 42, clientX: 50, clientY: 343}));
      });
      await page.waitForFunction(() => window.workbooksTownDebug.state().goal > 0);
      await page.keyboard.press('ArrowRight');
      assert((await page.evaluate(() => window.workbooksTownDebug.state().goal)) >= 12);
      if (viewport.hasTouch) {
        await clickFacility('#nav button:first-child'); await settle(0);
        const session = await page.target().createCDPSession();
        await session.send('Input.dispatchTouchEvent', {type: 'touchStart', touchPoints: [{x: 300,y: 400}]});
        await session.send('Input.dispatchTouchEvent', {type: 'touchMove', touchPoints: [{x: 220,y: 400}]});
        await session.send('Input.dispatchTouchEvent', {type: 'touchMove', touchPoints: [{x: 100,y: 400}]});
        await session.send('Input.dispatchTouchEvent', {type: 'touchEnd', touchPoints: []});
        await page.waitForFunction(() => window.workbooksTownDebug.state().goal > 0);
        await session.detach();
      }
      console.log(`PASS ${viewport.width}: station, workshop, fading, guide, links, books, navigation, wheel, drag, keyboard, low power`);
    }
    assert.deepEqual(errors, []);

    // Revisit and restricted storage do not block the UI.
    await open({width: 1440, height: 900});
    assert.equal(await page.evaluate(() => window.workbooksTownDebug.state().guide.firstVisit), false);
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', {configurable: true, value: true});
      document.dispatchEvent(new Event('visibilitychange'));
    });
    assert.equal(await page.evaluate(() => window.workbooksTownDebug.state().scheduled), false);
    await page.evaluate(() => {
      delete document.hidden; document.dispatchEvent(new Event('visibilitychange'));
    });
    await page.waitForFunction(() => window.workbooksTownDebug.state().scheduled);
    const fallback = await browser.newPage();
    await fallback.evaluateOnNewDocument(() => {
      const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function(type, ...args) {
        return type.includes('webgl') ? null : original.call(this, type, ...args);
      };
    });
    await fallback.goto(base + 'town/index.html', {waitUntil: 'domcontentloaded'});
    await fallback.waitForSelector('.town-unavailable');
    await fallback.click('#all');
    assert.equal(await fallback.$eval('#catalog', dialog => dialog.open), true);
    assert.equal(await fallback.$$eval('#catalogItems a.product', links => links.length), 11);
    assert.equal(await fallback.$('output#town-metrics'), null);
    const reduced = await browser.newPage();
    await reduced.evaluateOnNewDocument(() => {
      Object.defineProperty(window, 'localStorage', {get() { throw new DOMException('Unavailable', 'SecurityError'); }});
      const match = window.matchMedia.bind(window);
      window.matchMedia = query => {
        const result = match(query);
        if (query.includes('prefers-reduced-motion: reduce')) Object.defineProperty(result, 'matches', {value: true});
        return result;
      };
    });
    await reduced.goto(base + 'town/index.html?debug=1', {waitUntil: 'domcontentloaded'});
    await reduced.waitForFunction(() => window.workbooksTownDebug?.metrics.readyMs > 0);
    await reduced.click('#nav button:nth-child(3)');
    await reduced.waitForFunction(() => Math.abs(window.workbooksTownDebug.state().position - 24) < .01);
    assert.equal(await reduced.evaluate(() => window.workbooksTownDebug.state().guide.speed), 0);
    assert.equal(await reduced.evaluate(() => window.workbooksTownDebug.state().guide.firstVisit), true);
    console.log('PASS: revisit, hidden-tab suspension, WebGL fallback, reduced motion, blocked storage, production metrics hidden');
    const result = {environment: 'Headless Microsoft Edge / SwiftShader; mobile viewport emulation, not a physical smartphone', measurements};
    fs.writeFileSync(path.join(__dirname, '../docs/measurements.json'), JSON.stringify(result, null, 2) + '\n');
    console.log(JSON.stringify(result));
  } finally {
    if (browser) await browser.close();
    server.closeAllConnections(); server.close();
  }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
