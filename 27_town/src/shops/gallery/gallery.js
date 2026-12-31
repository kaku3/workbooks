import {addWork, deleteWork, listWorks, updateWork} from './storage.js';
import {applicationTerms, measureTitle, pixelBytes, titleLimit} from './application-format.js';
import {copyPalettePixels, defaultPalette, paintSlot, pickedSlot, preparePalette, replaceColor, samePaint} from './indexed-palette.js';

const size = 32;
const historyLimit = 100;
const byId = id => document.getElementById(id);
const canvas = byId('canvas');
const context = canvas.getContext('2d');
const board = canvas.parentElement;
const cursor = board.querySelector('.cursor');
const editor = document.querySelector('.studio');
const editorRoot = byId('editor');
const tools = [...document.querySelectorAll('[data-tool]')];
const brushControl = byId('brush-size-control');
const brushSelect = byId('brush-size');
const brushSmaller = byId('brush-smaller');
const brushLarger = byId('brush-larger');
const brushSizes = {pen: 1, pen2: 1, erase: 1};
const penSlots = {pen: 1, pen2: 4};
const title = byId('title');
const titleCount = byId('title-count');
const color = byId('color');
const status = byId('status');
const saveFeedback = byId('save-feedback');
const saveError = byId('save-error');
const retry = byId('retry');
const undo = byId('undo');
const redo = byId('redo');
const controls = byId('controls');
const canvasActions = byId('canvas-actions');
const worksList = byId('works');
const newButton = byId('new');
const duplicateButton = byId('duplicate');
const deleteButton = byId('delete');
const applyButton = byId('apply');
const selectedWork = byId('selected-work');
const selectedPreview = byId('selected-preview').getContext('2d');
const applicationDialog = byId('application-dialog');
const applicationName = byId('application-name');
const consent = byId('application-consent');
const submitButton = byId('submit-application');
const closeApplication = byId('close-application');
const applicationFeedback = byId('application-feedback');
const applicationStatus = byId('application-status');
const mobileEditor = matchMedia('(max-width: 48rem)');
const supportsPopover = typeof selectedWork.showPopover === 'function';
const sheets = document.querySelectorAll('.editor-sheet');
const receipts = new Map();
const works = new Map();
const cards = new Map();
const past = [];
const future = [];
let work;
let tool = 'pen';
let activePen = 'pen';
let dirty = false;
let saving;
let busy = false;
let stroke;
let position = {x: 0, y: 0};
let application;
let sending = false;
let applicationComplete = false;
let composingTitle = false;
let titleRefreshFrame;

function message(text, error = false, recover = false) {
  status.textContent = error ? 'エラー' : text;
  status.toggleAttribute('data-error', error);
  saveFeedback.hidden = !error;
  saveError.textContent = error ? text : '';
  retry.hidden = !recover;
}

function label(value) {
  return value.trim() || '無題';
}

function createWork(source) {
  const now = Date.now();
  const suffix = ' の写し';
  const original = source ? measureTitle(label(source.title), titleLimit - measureTitle(suffix).width).text : '';
  return {
    id: crypto.randomUUID(),
    title: source ? original + suffix : '',
    ...(source ? copyPalettePixels(source) : {
      pixels: new Uint8ClampedArray(pixelBytes),
      slots: new Uint8Array(pixelBytes / 4),
      palette: defaultPalette.map(([value]) => value),
    }),
    createdAt: now,
    updatedAt: now,
  };
}

function updateTitleCount() {
  titleCount.textContent = `${measureTitle(title.value).width / 2} / 全角20文字`;
}

function draw(target, pixels) {
  target.putImageData(new ImageData(pixels, size, size), 0, 0);
}

function brushArea(point, width) {
  // Even widths extend one extra cell to the right and down from the pointer.
  const before = Math.floor((width - 1) / 2);
  const after = width - 1 - before;
  return {
    left: Math.max(0, point.x - before),
    top: Math.max(0, point.y - before),
    right: Math.min(size - 1, point.x + after),
    bottom: Math.min(size - 1, point.y + after),
  };
}

function setCursor(point, width = brushSizes[tool] ?? 1) {
  position = point;
  const {left, top, right, bottom} = brushArea(point, width);
  cursor.style.setProperty('--x', left);
  cursor.style.setProperty('--y', top);
  cursor.style.setProperty('--width', right - left + 1);
  cursor.style.setProperty('--height', bottom - top + 1);
}

function syncControls() {
  const ready = !busy && Boolean(work);
  editor.setAttribute('aria-busy', String(busy));
  controls.disabled = !ready;
  canvasActions.disabled = !ready;
  title.disabled = !ready;
  canvas.tabIndex = ready ? 0 : -1;
  newButton.disabled = !ready;
  duplicateButton.disabled = !ready;
  deleteButton.disabled = !ready;
  applyButton.disabled = !ready;
  undo.disabled = past.length === 0;
  redo.disabled = future.length === 0;
}

function orderedWorks() {
  return [...works.values()].sort((a, b) => b.updatedAt - a.updatedAt);
}

function renderList() {
  cards.clear();
  worksList.replaceChildren();
  for (const item of orderedWorks()) {
    const row = document.createElement('li');
    const button = document.createElement('button');
    const preview = document.createElement('canvas');
    preview.width = preview.height = size;
    preview.className = 'thumbnail';
    preview.setAttribute('aria-hidden', 'true');
    const name = document.createElement('span');
    button.type = 'button';
    if (item.id === work.id) button.setAttribute('aria-current', 'true');
    button.append(preview, name);
    row.append(button);
    worksList.append(row);
    cards.set(item.id, {button, preview, name});
    updateCard(item);
    button.onclick = () => {
      if (item.id !== work.id) {
        changeWork(() => {
          selectWork(item.id);
          closeSheet('library');
        }, () => mobileEditor.matches ? canvas.focus() : cards.get(item.id)?.button.focus());
      } else if (mobileEditor.matches) {
        closeSheet('library');
        canvas.focus();
      }
    };
  }
}

function updateCard(item) {
  const card = cards.get(item.id);
  if (!card) return;
  card.name.textContent = label(works.get(item.id).title);
  draw(card.preview.getContext('2d'), item.pixels);
}

function updateSelectedWork() {
  draw(selectedPreview, work.pixels);
  applicationStatus.textContent = receipts.get(work.id) ?? '';
  applicationStatus.hidden = !applicationStatus.textContent;
}

function selectWork(id) {
  work = works.get(id);
  composingTitle = false;
  dirty = false;
  title.value = work.title;
  updateTitleCount();
  past.length = 0;
  future.length = 0;
  setCursor({x: 0, y: 0});
  syncColor();
  draw(context, work.pixels);
  updateSelectedWork();
  renderList();
  message('保存済み');
}

async function setup() {
  busy = true;
  syncControls();
  try {
    for (const item of await listWorks()) {
      preparePalette(item);
      works.set(item.id, item);
    }
    if (!works.size) {
      const first = createWork();
      await addWork(first);
      works.set(first.id, first);
    }
    selectWork(orderedWorks()[0].id);
  } catch {
    message('作品を読み込めませんでした。時間をおいて再試行してください。', true, true);
  } finally {
    busy = false;
    syncControls();
  }
}

async function flushChanges() {
  if (saving) return saving;
  if (!dirty) return true;
  const save = async () => {
    while (dirty) {
      dirty = false;
      const snapshot = {...work, ...copyPalettePixels(work), updatedAt: Date.now()};
      message('保存中…');
      try {
        await updateWork(snapshot);
      } catch {
        dirty = true;
        message('保存できませんでした。再試行するか、PNG で書き出してください。', true, true);
        return false;
      }
      work.updatedAt = snapshot.updatedAt;
      updateCard(snapshot);
    }
    message('保存済み');
    return true;
  };
  saving = save().finally(() => { saving = undefined; });
  return saving;
}

async function changeWork(change, restoreFocus) {
  if (busy) return;
  finishTitleEdit();
  busy = true;
  finishStroke();
  syncControls();
  try {
    if (await flushChanges()) await change();
  } catch {
    message('作品を変更できませんでした。時間をおいてお試しください。', true);
  } finally {
    busy = false;
    syncControls();
    restoreFocus?.();
  }
}

async function addAndSelect(item) {
  await addWork(item);
  works.set(item.id, item);
  selectWork(item.id);
}

retry.onclick = () => work ? saveTitle() : setup();
function syncTitleFromField() {
  if (!work) return;
  const clipped = measureTitle(title.value, titleLimit).text;
  if (clipped !== title.value) title.value = clipped;
  updateTitleCount();
  if (work.title === clipped) return;
  work.title = clipped;
  const card = cards.get(work.id);
  if (card) card.name.textContent = label(clipped);
  dirty = true;
  if (!saving && saveFeedback.hidden) message('未保存');
}

function saveTitle() {
  syncTitleFromField();
  return flushChanges();
}

function finishTitleEdit() {
  if (document.activeElement === title) title.blur();
  composingTitle = false;
  syncTitleFromField();
}

// Some IMEs put the final text in the input after compositionend or blur.
function refreshTitleAfterEvent() {
  cancelAnimationFrame(titleRefreshFrame);
  const editedWork = work;
  titleRefreshFrame = requestAnimationFrame(() => {
    if (!work || work !== editedWork) return;
    if (composingTitle) updateTitleCount();
    else saveTitle();
  });
}

title.oncompositionstart = () => { composingTitle = true; };
title.oncompositionupdate = refreshTitleAfterEvent;
title.oninput = event => {
  composingTitle = event.isComposing;
  if (composingTitle) updateTitleCount();
  else saveTitle();
};
title.oncompositionend = () => {
  composingTitle = false;
  updateTitleCount();
  refreshTitleAfterEvent();
};
title.onchange = title.onblur = () => {
  composingTitle = false;
  saveTitle();
  refreshTitleAfterEvent();
};
title.onkeydown = event => {
  if (event.key !== 'Enter' || event.isComposing || composingTitle || event.keyCode === 229) return;
  event.preventDefault();
  title.blur();
};
selectedWork.addEventListener('beforetoggle', event => {
  if (event.newState === 'closed') {
    finishTitleEdit();
    flushChanges();
  }
});
byId('library').addEventListener('beforetoggle', event => {
  if (event.newState === 'open') {
    finishTitleEdit();
    flushChanges();
  }
});

function focusTitle() {
  if (mobileEditor.matches && supportsPopover && !sheetIsOpen(selectedWork)) selectedWork.showPopover();
  title.focus();
}

newButton.onclick = () => changeWork(async () => {
  await addAndSelect(createWork());
  closeSheet('library');
}, focusTitle);
duplicateButton.onclick = () => changeWork(() => addAndSelect(createWork(work)), focusTitle);
deleteButton.onclick = () => {
  finishTitleEdit();
  if (!window.confirm(`「${label(work.title)}」を削除しますか？`)) return;
  changeWork(async () => {
    const replacement = works.size === 1 ? createWork() : undefined;
    await deleteWork(work.id, replacement);
    if (replacement) works.set(replacement.id, replacement);
    works.delete(work.id);
    selectWork(orderedWorks()[0].id);
  }, () => (mobileEditor.matches ? deleteButton : newButton).focus());
};

function sheetIsOpen(sheet) {
  return supportsPopover && sheet.matches(':popover-open');
}

function closeSheet(id) {
  const sheet = byId(id);
  if (sheetIsOpen(sheet)) sheet.hidePopover();
}

function syncSheets() {
  const usePopovers = mobileEditor.matches && supportsPopover;
  editorRoot.classList.toggle('has-sheet-popovers', usePopovers);
  for (const sheet of sheets) {
    if (usePopovers) {
      sheet.setAttribute('popover', 'auto');
      sheet.setAttribute('role', 'dialog');
    } else {
      if (sheetIsOpen(sheet)) sheet.hidePopover();
      sheet.removeAttribute('popover');
      sheet.removeAttribute('role');
    }
  }
}

function syncVisibleEditorArea() {
  const viewport = window.visualViewport;
  if (!viewport || !mobileEditor.matches) return;
  const keyboardInset = Math.max(0, document.documentElement.clientHeight - viewport.height - viewport.offsetTop);
  editorRoot.style.setProperty('--keyboard-inset', `${Math.round(keyboardInset)}px`);
  editorRoot.style.setProperty('--editor-visible-height', `${Math.floor(viewport.height)}px`);
}

syncSheets();
syncVisibleEditorArea();
mobileEditor.addEventListener('change', () => {
  syncSheets();
  syncVisibleEditorArea();
});
window.visualViewport?.addEventListener('resize', syncVisibleEditorArea);
window.visualViewport?.addEventListener('scroll', syncVisibleEditorArea);
if (!supportsPopover) {
  for (const button of editorRoot.querySelectorAll('.editor-footer [popovertarget]')) {
    button.onclick = () => {
      const sheet = byId(button.getAttribute('popovertarget'));
      if (sheet === selectedWork && !title.disabled) title.focus();
      else sheet.scrollIntoView({block: 'nearest'});
    };
  }
}

function syncApplicationControls() {
  submitButton.disabled = sending || applicationComplete || !consent.checked;
  closeApplication.disabled = sending;
  consent.disabled = sending || applicationComplete;
  applicationName.disabled = sending || applicationComplete;
}

applyButton.onclick = () => {
  finishTitleEdit();
  flushChanges();
  const workTitle = measureTitle(label(work.title), titleLimit).text;
  application = {workId: work.id, title: workTitle, pixels: btoa(String.fromCharCode(...work.pixels)), termsVersion: applicationTerms};
  byId('application-work-name').textContent = workTitle;
  draw(byId('application-preview').getContext('2d'), work.pixels);
  byId('application-form').reset();
  applicationComplete = false;
  applicationFeedback.textContent = '';
  syncApplicationControls();
  applicationDialog.showModal();
};

consent.onchange = syncApplicationControls;
closeApplication.onclick = () => applicationDialog.close();
applicationDialog.oncancel = event => { if (sending) event.preventDefault(); };
applicationDialog.onclose = () => {
  if (mobileEditor.matches && !sheetIsOpen(selectedWork)) byId('open-selected-work').focus();
};
byId('application-form').onsubmit = async event => {
  event.preventDefault();
  if (sending || applicationComplete || !consent.checked) return;
  const body = {...application, accepted: true, displayName: applicationName.value.trim()};
  sending = true;
  syncApplicationControls();
  applicationFeedback.textContent = '応募を送信しています…';
  try {
    const {ensureCloudSession, cloudRequest} = await import('../../scripts/cloud-save.js');
    await ensureCloudSession();
    const result = await cloudRequest('/gallery/applications', {method: 'POST', body});
    if (!result.id) throw new Error('missing_receipt');
    applicationComplete = true;
    const receipt = `${result.status === 'pending' ? '審査待ち' : '応募済み'}（受付番号 ${result.id}）`;
    receipts.set(body.workId, receipt);
    updateSelectedWork();
    applicationFeedback.textContent = receipt;
  } catch (error) {
    if (error.message === 'gallery_daily_limit') {
      applicationFeedback.textContent = '本日の応募は受付済みです。次の応募は日本時間の午前0時以降にできます。';
    } else if (error.status === 429) {
      applicationFeedback.textContent = '応募が続いています。少し時間をおいて再試行してください。';
    } else {
      applicationFeedback.textContent = '応募を送信できませんでした。入力内容を保ったまま再試行できます。';
    }
  } finally {
    sending = false;
    syncApplicationControls();
  }
};

window.addEventListener('beforeunload', event => {
  if (!work || (!dirty && !saving && !stroke?.changed && !busy)) return;
  event.preventDefault();
  event.returnValue = '';
});

function setTool(value) {
  tool = value;
  if (penSlots[tool]) activePen = tool;
  for (const button of tools) button.setAttribute('aria-pressed', String(button.dataset.tool === tool));
  brushControl.hidden = brushSizes[tool] === undefined;
  if (!brushControl.hidden) brushSelect.value = brushSizes[tool];
  syncBrushSize();
  syncColor();
}

function syncBrushSize() {
  brushSmaller.setAttribute('aria-disabled', String(brushSelect.selectedIndex === 0));
  brushLarger.setAttribute('aria-disabled', String(brushSelect.selectedIndex === brushSelect.length - 1));
  setCursor(position);
}

function updateBrushSize() {
  brushSizes[tool] = Number(brushSelect.value);
  syncBrushSize();
}

function stepBrushSize(step) {
  const nextIndex = brushSelect.selectedIndex + step;
  if (nextIndex < 0 || nextIndex >= brushSelect.length) return;
  brushSelect.selectedIndex = nextIndex;
  updateBrushSize();
}

const swatches = defaultPalette.map((_, index) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.onclick = () => selectSlot(index + 1);
  byId('palette').append(button);
  return button;
});

function selectSlot(slot) {
  penSlots[activePen] = slot;
  if (tool === 'erase' || tool === 'pick') setTool(activePen);
  else syncColor();
}

function colorName(value) {
  return defaultPalette.find(([entry]) => entry === value)?.[1] ?? value;
}

function syncColor() {
  if (!work) return;
  const selected = penSlots[activePen];
  color.value = work.palette[selected - 1];
  for (const [index, button] of swatches.entries()) {
    const value = work.palette[index];
    const label = `色 ${index + 1} · ${colorName(value)}`;
    button.style.setProperty('--swatch', value);
    button.title = label;
    button.setAttribute('aria-label', label);
    button.setAttribute('aria-pressed', String(index + 1 === selected));
  }
  for (const button of tools.filter(item => item.classList.contains('pen-tool'))) {
    const slot = penSlots[button.dataset.tool];
    const penColor = work.palette[slot - 1];
    button.style.setProperty('--pen-color', penColor);
    button.title = `${button.getAttribute('aria-label')} · ${penColor} · ${button.getAttribute('aria-keyshortcuts')}`;
    button.setAttribute('aria-description', `選択色 ${slot} · ${colorName(penColor)}`);
  }
}

color.onchange = () => {
  if (!work || busy || stroke) return;
  const before = copyPalettePixels(work);
  const slot = penSlots[activePen];
  if (!replaceColor(work, slot, color.value)) return;
  selectSlot(slot);
  commit(before);
};
for (const button of tools) button.onclick = () => setTool(button.dataset.tool);
document.addEventListener('keydown', event => {
  if (byId('editor').hidden || busy || !work || stroke || event.isComposing ||
      event.ctrlKey || event.metaKey || event.altKey || event.shiftKey ||
      applicationDialog.open || [...sheets].some(sheetIsOpen) ||
      event.target.closest('input, select, textarea, [contenteditable="true"]')) return;
  const button = tools.find(item => item.getAttribute('aria-keyshortcuts') === event.key);
  if (!button) return;
  event.preventDefault();
  setTool(button.dataset.tool);
});
brushSelect.onchange = updateBrushSize;
brushSmaller.onclick = () => stepBrushSize(-1);
brushLarger.onclick = () => stepBrushSize(1);
brushControl.onkeydown = event => {
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
  event.preventDefault();
  stepBrushSize(event.key === 'ArrowLeft' ? -1 : 1);
};
byId('show-grid').onchange = event => { board.querySelector('.grid').hidden = !event.target.checked; };

function activeSlot() {
  return tool === 'erase' ? 0 : penSlots[activePen];
}

function paintBrush(point, slot, width) {
  const {left, top, right, bottom} = brushArea(point, width);
  let changed = false;
  for (let y = top; y <= bottom; y++) {
    for (let x = left; x <= right; x++) {
      if (paintSlot(work, y * size + x, slot)) changed = true;
    }
  }
  return changed;
}

function fill(point, slot) {
  const start = point.y * size + point.x;
  if (work.slots[start] === slot) return false;
  const region = [start];
  const visited = new Uint8Array(size * size);
  visited[start] = 1;
  for (let i = 0; i < region.length; i++) {
    const y = Math.floor(region[i] / size);
    const x = region[i] % size;
    for (const [nextX, nextY] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) {
      if (nextX < 0 || nextX >= size || nextY < 0 || nextY >= size) continue;
      const next = nextY * size + nextX;
      if (visited[next] || !samePaint(work, start, next)) continue;
      visited[next] = 1;
      region.push(next);
    }
  }
  for (const index of region) paintSlot(work, index, slot);
  return true;
}

function paintLine(from, to, value, width) {
  let {x, y} = from;
  const dx = Math.abs(to.x - x);
  const dy = -Math.abs(to.y - y);
  const stepX = Math.sign(to.x - x);
  const stepY = Math.sign(to.y - y);
  let error = dx + dy;
  let changed = false;
  for (;;) {
    if (paintBrush({x, y}, value, width)) changed = true;
    if (x === to.x && y === to.y) return changed;
    const doubled = error * 2;
    if (doubled >= dy) { error += dy; x += stepX; }
    if (doubled <= dx) { error += dx; y += stepY; }
  }
}

function applyAt(point, value) {
  if (tool === 'fill') return fill(point, value);
  if (tool === 'pick') {
    const slot = pickedSlot(work, point.y * size + point.x);
    if (slot) selectSlot(slot);
    return false;
  }
  return paintBrush(point, value, brushSizes[tool]);
}

function commit(before) {
  past.push(before);
  if (past.length > historyLimit) past.shift();
  future.length = 0;
  commitPixels();
}

function commitPixels() {
  dirty = true;
  draw(context, work.pixels);
  draw(selectedPreview, work.pixels);
  syncControls();
  flushChanges();
}

function swapPixels(from, to) {
  if (busy || stroke || !from.length) return;
  to.push(copyPalettePixels(work));
  Object.assign(work, from.pop());
  syncColor();
  commitPixels();
}

undo.onclick = () => swapPixels(past, future);
redo.onclick = () => swapPixels(future, past);

const clamp = value => Math.min(size - 1, Math.max(0, value));
function pointAt(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: clamp(Math.floor((event.clientX - rect.left) * size / rect.width)),
    y: clamp(Math.floor((event.clientY - rect.top) * size / rect.height)),
  };
}

canvas.onpointerdown = event => {
  if (busy || !work || stroke || event.button !== 0) return;
  canvas.focus({preventScroll: true});
  const point = pointAt(event);
  setCursor(point);
  const before = copyPalettePixels(work);
  const value = activeSlot();
  const width = brushSizes[tool];
  const changed = applyAt(point, value);
  if (!width) {
    if (changed) commit(before);
    return;
  }
  canvas.setPointerCapture(event.pointerId);
  stroke = {id: event.pointerId, before, value, point, changed, width, touch: event.pointerType === 'touch'};
  board.setAttribute('data-aim', '');
  if (changed) draw(context, work.pixels);
};

function extendStroke(event) {
  if (!stroke || stroke.id !== event.pointerId) return;
  const point = pointAt(event);
  if (paintLine(stroke.point, point, stroke.value, stroke.width)) {
    stroke.changed = true;
    draw(context, work.pixels);
  }
  stroke.point = point;
  setCursor(point, stroke.width);
}

function finishStroke(event) {
  if (!stroke || (event && stroke.id !== event.pointerId)) return;
  const finished = stroke;
  stroke = undefined;
  if (finished.touch) board.removeAttribute('data-aim');
  if (canvas.hasPointerCapture(finished.id)) canvas.releasePointerCapture(finished.id);
  if (finished.changed) commit(finished.before);
}

function moveCursor(event) {
  if (busy || !work) return;
  if (stroke) extendStroke(event);
  else if (event.pointerType !== 'touch') {
    setCursor(pointAt(event));
    board.setAttribute('data-aim', '');
  }
}

canvas.onpointerenter = canvas.onpointermove = moveCursor;
canvas.onpointerleave = () => board.removeAttribute('data-aim');
canvas.onpointerup = event => {
  extendStroke(event);
  finishStroke(event);
};
canvas.onpointercancel = canvas.onlostpointercapture = finishStroke;

canvas.onkeydown = event => {
  if (busy || !work || stroke || event.altKey) return;
  const directions = {ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1]};
  if ((event.ctrlKey || event.metaKey) && ['z', 'y'].includes(event.key.toLowerCase())) {
    event.preventDefault();
    const isRedo = event.key.toLowerCase() === 'y' || event.shiftKey;
    if (isRedo) swapPixels(future, past);
    else swapPixels(past, future);
  } else if (directions[event.key] && !event.ctrlKey && !event.metaKey) {
    event.preventDefault();
    const [dx, dy] = directions[event.key];
    setCursor({x: clamp(position.x + dx), y: clamp(position.y + dy)});
  } else if (event.key === ' ' && !event.ctrlKey && !event.metaKey) {
    event.preventDefault();
    const before = copyPalettePixels(work);
    if (applyAt(position, activeSlot())) commit(before);
  }
};

byId('export').onclick = () => {
  const name = label(work.title).replace(/[<>:"/\\|?*]/g, '_');
  canvas.toBlob(blob => {
    if (!blob) {
      message('PNG を書き出せませんでした。', true, dirty);
      return;
    }
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = name + '.png';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, 'image/png');
};

export async function saveEditor() {
  if (busy) return false;
  finishTitleEdit();
  finishStroke();
  return flushChanges();
}

setup();
