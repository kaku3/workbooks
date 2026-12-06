import { tutorialDrills } from './tutorial-drills.mjs';

const element = (tag, text, className) => {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
};

// Reading another page never changes the exercise. The manual never blocks the canvas.
export function installTutorialGuide(drill, { storyMode = false, titleMode = false, pendingClear = false } = {}) {
  const currentPage = tutorialDrills.findIndex(page => page.id === drill.id);
  let pageIndex = Math.max(0, currentPage), position;
  let latest, deferredClear, guide, frame, highlighted;
  const progressKey = `design-block-drill.manual.v1.${drill.id}`;
  let revealed = 0;
  try { const saved = Number(localStorage.getItem(progressKey)); if (Number.isInteger(saved) && saved >= 0 && saved <= 3) revealed = saved; } catch {}
  function confirmedCount(index) {
    if (index === currentPage) return revealed;
    try {
      const saved = Number(localStorage.getItem(`design-block-drill.manual.v1.${tutorialDrills[index].id}`));
      return Number.isInteger(saved) && saved >= 0 && saved <= 3 ? saved : 0;
    } catch { return 0; }
  }
  const pageUnlocked = index => currentPage < 0 || index <= currentPage || confirmedCount(index - 1) === 3;
  const mobile = matchMedia('(max-width:800px)');
  const root = document.querySelector('.game-overlays');
  const window = element('section', undefined, 'manual-window');
  window.id = 'tutorialManual'; window.hidden = true;
  window.setAttribute('role', 'dialog'); window.setAttribute('aria-modal', 'false');
  window.setAttribute('aria-labelledby', 'manualWindowTitle');
  const launcher = element('button', 'マニュアル', 'manual-launcher');
  launcher.id = 'openManual'; launcher.type = 'button'; launcher.hidden = titleMode;
  launcher.setAttribute('aria-controls', window.id); launcher.setAttribute('aria-expanded', 'false');

  const header = element('div', undefined, 'manual-titlebar');
  const title = element('h2', '操作マニュアル'); title.id = 'manualWindowTitle'; title.tabIndex = -1;
  const close = element('button', '×'); close.id = 'closeManual'; close.type = 'button'; close.setAttribute('aria-label', 'マニュアルを閉じる');
  header.append(title, close);
  const navigation = element('div', undefined, 'manual-navigation');
  const label = element('label', '目次'); label.htmlFor = 'manualContents';
  const contents = element('select'); contents.id = 'manualContents';
  tutorialDrills.forEach((page, i) => {
    const option = element('option', `${String(i).padStart(2, '0')} ${page.title}`); option.value = String(i); contents.append(option);
  });
  const returnToCurrent = element('button', '現在の演習のページへ'); returnToCurrent.type = 'button'; returnToCurrent.id = 'manualCurrentPage';
  navigation.append(label, contents, returnToCurrent);
  const body = element('div', undefined, 'manual-body'); body.tabIndex = 0;
  body.setAttribute('role', 'region'); body.setAttribute('aria-label', 'マニュアル本文');
  const footer = element('div', undefined, 'manual-pagination');
  const back = element('button', '前の項目'), next = element('button', '次の項目'), pageNumber = element('span');
  back.type = next.type = 'button'; back.id = 'manualPrevious'; next.id = 'manualNext';
  footer.append(back, pageNumber, next);
  window.append(header, navigation, body, footer); root.append(window, launcher);

  const cue = element('div', undefined, 'tutorial-guide-cue'); cue.id = 'tutorialGuide'; cue.hidden = true;
  cue.setAttribute('role', 'status');
  const focusFrame = element('div', undefined, 'tutorial-guide-frame'); focusFrame.id = 'tutorialGuideFrame'; focusFrame.hidden = true;
  focusFrame.setAttribute('aria-hidden', 'true');
  const dock = element('section', undefined, 'tutorial-guide-dock'); dock.id = 'manualConfirmation'; dock.hidden = true;
  dock.setAttribute('aria-label', 'マニュアルの確認');
  const dockTitle = element('strong'), dockText = element('p');
  const cancelGuide = element('button', 'マニュアルに戻る'), confirm = element('button', '確認した', 'primary');
  cancelGuide.type = confirm.type = 'button'; confirm.id = 'confirmManual';
  dock.append(dockTitle, dockText, cancelGuide, confirm); root.append(focusFrame, cue, dock);

  let steps = [];
  function advanceExercise() {
    if (!deferredClear || !latest?.verified || revealed < 3) return false;
    const done = deferredClear; deferredClear = undefined; done(); return true;
  }
  function showPage(index) {
    if (!pageUnlocked(index)) { contents.value = String(pageIndex); return; }
    if (storyMode && currentPage >= 0 && index > currentPage) {
      contents.value = String(pageIndex);
      advanceExercise();
      return;
    }
    pageIndex = index;
    const page = tutorialDrills[index], manual = page.manual;
    contents.value = String(index); title.textContent = `操作マニュアル / ${page.title}`;
    back.disabled = index === 0; next.disabled = index === tutorialDrills.length - 1;
    pageNumber.textContent = `${index + 1} / ${tutorialDrills.length}`;
    returnToCurrent.hidden = currentPage < 0 || index === currentPage;
    const article = element('article', undefined, 'tutorial-manual');
    const heading = element('h3', `${String(index).padStart(2, '0')} ${page.title}`); heading.id = 'manualHeading';
    article.append(element('p', '株式会社コウカンゲン / 自習用マニュアル', 'manual-label'), heading, element('p', manual.concept, 'manual-concept'));
    if (index !== currentPage) article.append(element('p', '閲覧用のページです。ページを送っても演習は切り替わりません。', 'manual-context'));
    const list = element('ol');
    steps = [
      ['動かして確認する', manual.observation],
      [manual.editTitle || 'ブロックの中を確認する', manual.edit],
      ['テストの全ケースを確認する', manual.verification || '「全ケース検証」を押します。すべてPassになれば修了です。Failが残ったら、ログと手順を見直して修正しましょう。'],
    ].map(([name, text], phase) => {
      const item = element('li'), button = element('button', '確認する'); button.type = 'button';
      button.dataset.manualPhase = String(phase);
      button.onclick = () => {
        if (pageIndex !== currentPage || latest?.busy) return;
        startGuide(phase);
      };
      const actions = element('div', undefined, 'manual-step-actions');
      const check = element('span', '✓', 'manual-check'); check.setAttribute('aria-hidden', 'true');
      actions.append(button, check);
      item.append(element('h4', name), element('p', text), actions); list.append(item); return item;
    });
    const takeaway = element('section', undefined, 'manual-summary');
    takeaway.append(element('h4', '覚えておくこと'), element('p', manual.takeaway, 'manual-takeaway'));
    const proceed = element('button', index === tutorialDrills.length - 1 ? '演習を終わる' : '次の演習へ', 'primary'); proceed.id = 'manualProceed'; proceed.type = 'button';
    proceed.onclick = advanceExercise;
    takeaway.append(proceed);
    article.append(list, takeaway);
    body.replaceChildren(article); body.scrollTop = 0;
    if (latest) update(latest);
  }
  function open() {
    if (titleMode) return;
    stopGuide();
    window.hidden = false; launcher.hidden = true; launcher.setAttribute('aria-expanded', 'true');
    keepInView(); title.focus({ preventScroll: true });
  }
  function hide() {
    window.hidden = true; launcher.hidden = titleMode; launcher.setAttribute('aria-expanded', 'false');
    if (!titleMode) launcher.focus({ preventScroll: true });
  }
  launcher.onclick = open; close.onclick = hide;
  contents.onchange = () => showPage(Number(contents.value));
  back.onclick = () => showPage(Math.max(0, pageIndex - 1));
  next.onclick = () => showPage(Math.min(tutorialDrills.length - 1, pageIndex + 1));
  returnToCurrent.onclick = () => showPage(currentPage);
  window.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !document.querySelector('dialog[open]')) {
      event.preventDefault(); event.stopPropagation(); hide();
    }
  });

  function keepInView() {
    if (!position || window.hidden || mobile.matches) return;
    const bounds = root.getBoundingClientRect(), size = window.getBoundingClientRect();
    position.x = Math.min(Math.max(8, position.x), Math.max(8, bounds.width - size.width - 8));
    position.y = Math.min(Math.max(8, position.y), Math.max(8, bounds.height - size.height - 8));
    window.style.left = `${position.x}px`; window.style.top = `${position.y}px`;
  }
  header.addEventListener('pointerdown', event => {
    if (mobile.matches || event.button !== 0 || event.target.closest('button')) return;
    const start = window.getBoundingClientRect(), bounds = root.getBoundingClientRect();
    const origin = { x: event.clientX, y: event.clientY, left: start.left - bounds.left, top: start.top - bounds.top };
    header.setPointerCapture(event.pointerId); event.preventDefault();
    const move = nextEvent => {
      if (nextEvent.pointerId !== event.pointerId) return;
      position = { x: origin.left + nextEvent.clientX - origin.x, y: origin.top + nextEvent.clientY - origin.y }; keepInView();
    };
    const finish = endEvent => {
      if (endEvent.pointerId !== event.pointerId) return;
      header.removeEventListener('pointermove', move); header.removeEventListener('pointerup', finish); header.removeEventListener('pointercancel', finish);
      if (header.hasPointerCapture(event.pointerId)) header.releasePointerCapture(event.pointerId);
    };
    header.addEventListener('pointermove', move); header.addEventListener('pointerup', finish); header.addEventListener('pointercancel', finish);
  });
  mobile.addEventListener('change', () => {
    position = undefined; window.style.removeProperty('left'); window.style.removeProperty('top');
  });
  new ResizeObserver(keepInView).observe(root); new ResizeObserver(keepInView).observe(window);

  function update(value) {
    latest = value;
    if (!value.verified) deferredClear = undefined;
    const matching = pageIndex === currentPage;
    const confirmed = confirmedCount(pageIndex);
    next.disabled = pageIndex === tutorialDrills.length - 1 || !pageUnlocked(pageIndex + 1);
    if (storyMode && pageIndex === currentPage && (!value.verified || !deferredClear)) next.disabled = true;
    for (const [i, option] of [...contents.options].entries()) {
      option.disabled = !pageUnlocked(i) || (storyMode && currentPage >= 0 && i > currentPage && (!value.verified || !deferredClear));
      const readingState = option.disabled ? '未解放' : confirmedCount(i) === 3 ? '既読' : '未読';
      option.textContent = `${String(i).padStart(2, '0')} ${tutorialDrills[i].title}（${readingState}）`;
    }
    steps.forEach((item, i) => {
      item.hidden = matching && i > revealed;
      if (matching && i === revealed) item.setAttribute('aria-current', 'step'); else item.removeAttribute('aria-current');
      item.classList.toggle('manual-done', i < confirmed);
      const button = item.querySelector('button');
      button.disabled = !matching || value.busy;
      button.setAttribute('aria-label', `${i < confirmed ? '確認済み：' : ''}確認する（${item.querySelector('h4').textContent}）`);
    });
    body.querySelector('.manual-summary').hidden = matching && revealed < 3;
    body.querySelector('#manualProceed').hidden = !matching || revealed < 3 || !deferredClear || !value.verified;
  }

  function stopGuide() {
    cancelAnimationFrame(frame); guide = undefined;
    highlighted?.classList.remove('tutorial-guide-target'); highlighted = undefined;
    cue.hidden = dock.hidden = focusFrame.hidden = true;
  }
  function guideTarget() {
    const nodeId = drill.initialGraph.nodes[0].id;
    const node = latest.graph.nodes.find(n => n.id === nodeId);
    const block = [`[data-node="${nodeId}"] .node-action`, `「${drill.initialGraph.nodes[0].label}」のブロック名をクリックしてください。`];
    if (guide.phase === 0) return drill.manual.inspectOnly
      ? ['#step', 'Stepを押して、処理を1つ進めてみましょう。荷物と実行ログが変わります。']
      : ['#batch', '「全ケース検証」を押し、失敗する箇所と実行ログを確認しましょう。'];
    if (guide.phase === 2) return ['#batch', '「全ケース検証」を押してください。すべてPassになったら、下の［確認した］で先へ進みます。'];
    if (drill.manual.inspectOnly) return block;
    if (!document.querySelector('#blockDrawer.open') || !document.querySelector('#editor h3')?.textContent.includes(drill.initialGraph.nodes[0].label)) return block;
    if (drill.id === 'tutorial-transition') {
      if (node.success === 'payment') return ['#editor', '成功時の接続先が「決済する」になりました。下の［確認した］を押してください。'];
      if (document.querySelector('[data-route=success] .route-options')?.hidden) return ['[data-route=success] .route-current button', '「成功時」の［編集］を押してください。'];
      return ['[data-route=success] [data-target=payment]', '次に進む先として「決済する」を選んでください。'];
    }
    return ['#editor button[aria-label="在庫引当 上へ"]', '「在庫引当」の↑を押して、決済より先に実行する順序に変えてください。'];
  }
  function guideComplete() {
    if (!guide || !guide.clicked || latest.busy) return false;
    if (guide.phase === 0) return drill.manual.inspectOnly ? latest.run.logs.length > guide.initialLogs : guide.executed && ['completed', 'stopped'].includes(latest.run.status);
    if (guide.phase === 2) return guide.executed && latest.verified;
    if (drill.manual.inspectOnly) return guide.clicked;
    const node = latest.graph.nodes[0];
    return drill.id === 'tutorial-transition' ? node.success === 'payment' : node.operations.join(',') === 'reserve,pay,ship';
  }
  function tickGuide() {
    if (!guide || !root.isConnected) { stopGuide(); return; }
    if (guide.batchClicked && latest.busy) guide.sawBusy = true;
    if (guide.sawBusy && !latest.busy) guide.executed = true;
    const complete = guideComplete();
    confirm.disabled = !complete;
    cancelGuide.hidden = complete;
    root.style.setProperty('--manual-guide-dock-height', `${dock.getBoundingClientRect().height}px`);
    dockText.hidden = complete;
    let instruction = complete ? '' : 'ガイドの示す場所を自分で操作してください。';
    const [selector, text] = guideTarget(), target = document.querySelector(selector);
    if (target !== highlighted) {
      highlighted?.classList.remove('tutorial-guide-target'); highlighted = target; target?.classList.add('tutorial-guide-target');
      const editor = document.querySelector('#editor');
      if (target && editor.contains(target)) {
        const rect = target.getBoundingClientRect(), area = editor.getBoundingClientRect();
        if (rect.top < area.top || rect.bottom > area.bottom) editor.scrollTop += rect.top - area.top - 24;
      }
    }
    if (target && document.querySelector('#editor').contains(target)) {
      const editor = document.querySelector('#editor'), rect = target.getBoundingClientRect(), area = editor.getBoundingClientRect();
      if (rect.top < area.top || rect.bottom > area.bottom) editor.scrollTop += rect.top - area.top - 24;
    }
    const message = complete ? '操作を確認できました。' : text;
    if (cue.textContent !== message) cue.textContent = message;
    const modalOpen = !!document.querySelector('dialog[open]');
    cue.hidden = modalOpen || !target;
    focusFrame.hidden = modalOpen || !target;
    if (target && !modalOpen) {
      const rect = target.getBoundingClientRect(), bounds = root.getBoundingClientRect();
      const now = performance.now(), key = `${selector}/${message}`;
      const moved = !guide.cueRect || ['left', 'top', 'width', 'height'].some(axis => Math.abs(rect[axis] - guide.cueRect[axis]) > 2);
      if (guide.cueKey !== key || moved || guide.modalOpen) guide.cueReadyAt = now + 800;
      guide.cueKey = key; guide.cueRect = rect;
      focusFrame.style.left = `${rect.left - bounds.left - 8}px`;
      focusFrame.style.top = `${rect.top - bounds.top - 8}px`;
      focusFrame.style.width = `${rect.width + 16}px`;
      focusFrame.style.height = `${rect.height + 16}px`;
      const bottom = dock.getBoundingClientRect().top - bounds.top - 8;
      let protectedRect = rect;
      if (target.closest('.op-row')) {
        const rows = [...document.querySelectorAll('#editor .op-row')].map(row => row.getBoundingClientRect());
        const area = document.querySelector('#editor').getBoundingClientRect();
        protectedRect = { left: Math.min(...rows.map(r => r.left)), right: Math.max(...rows.map(r => r.right)), top: Math.max(area.top, Math.min(...rows.map(r => r.top))), bottom: Math.min(area.bottom, Math.max(...rows.map(r => r.bottom))) };
      }
      const safe = { left: protectedRect.left - bounds.left - 12, right: protectedRect.right - bounds.left + 12, top: protectedRect.top - bounds.top - 12, bottom: protectedRect.bottom - bounds.top + 12 };
      const width = cue.offsetWidth, height = cue.offsetHeight;
      const sides = [{x:safe.left-width,y:safe.top},{x:safe.right,y:safe.top}];
      const vertical = [{x:safe.left,y:safe.bottom},{x:safe.left,y:safe.top-height}];
      const candidates = target.closest('#editor') ? [...sides,...vertical] : [...vertical,...sides];
      const placement = candidates.map(p => ({x:Math.max(8,Math.min(p.x,bounds.width-width-8)),y:Math.max(8,Math.min(p.y,bottom-height))}))
        .find(p => p.y+height<=bottom && p.x+width<=bounds.width-8 && (p.x+width<=safe.left || p.x>=safe.right || p.y+height<=safe.top || p.y>=safe.bottom));
      const visible = now >= guide.cueReadyAt && !!placement;
      cue.style.visibility = visible ? 'visible' : 'hidden'; cue.style.opacity = visible ? '1' : '0';
      if (placement) { cue.style.left = `${placement.x}px`; cue.style.top = `${placement.y}px`; }
      else if (!complete) instruction = text;
    } else { cue.style.left = '12px'; cue.style.top = '12px'; }
    guide.modalOpen = modalOpen;
    if (dockText.textContent !== instruction) dockText.textContent = instruction;
    frame = requestAnimationFrame(tickGuide);
  }
  function startGuide(phase) {
    stopGuide();
    document.querySelector('#pause').click();
    guide = { phase, clicked: false, initialLogs: latest.run.logs.length, batchClicked: false, sawBusy: false, executed: false };
    // Return the debugger to its initial execution state when repeating the first observation.
    if (phase === 0 && drill.manual.inspectOnly) { document.querySelector('#reset').click(); guide.initialLogs = 0; }
    window.hidden = true; launcher.hidden = true;
    dock.hidden = false; dockTitle.textContent = `マニュアル / ${drill.title}：${steps[phase].querySelector('h4').textContent}`;
    confirm.disabled = true;
    const [selector] = guideTarget();
    document.querySelector(selector)?.scrollIntoView({ block: 'center', behavior: 'instant' });
    tickGuide();
  }
  document.addEventListener('click', event => {
    if (!guide) return;
    const [selector] = guideTarget();
    if (event.target.closest(selector)) guide.clicked = true;
    if (event.target.closest('#batch')) { guide.batchClicked = true; guide.sawBusy ||= !!latest.busy; }
  }, true);
  cancelGuide.onclick = () => { if (!guideComplete()) open(); };
  confirm.onclick = () => {
    if (!guideComplete()) return;
    const phase = guide.phase;
    revealed = Math.max(revealed, phase + 1);
    try { localStorage.setItem(progressKey, String(revealed)); } catch {}
    open(); update(latest);
    const addition = steps[phase + 1] || body.querySelector('.manual-summary');
    addition.scrollIntoView({ block: 'nearest', behavior: 'instant' });
  };
  update.deferClear = callback => {
    if (!storyMode || currentPage < 0) return false;
    deferredClear = callback; update(latest); return true;
  };
  showPage(pageIndex);
  if (currentPage >= 0 && !titleMode && !(storyMode && pendingClear)) {
    if (storyMode) document.querySelector('#storyDialog').addEventListener('close', open, { once: true });
    else requestAnimationFrame(open);
  }
  return update;
}
