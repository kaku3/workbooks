import {paintExhibit, exhibition, archive} from './exhibits.js';
import {mountShowroom} from './showroom.js';
import {cloudEnabled, cloudRequest, ensureCloudSession, replaceExpiredCloudSession} from '../../scripts/cloud-save.js';

const find = id => document.getElementById(id);
const hall = find('hall-track');
const scrollbar = find('hall-scrollbar');
const position = find('hall-position');
const heading = find('exhibition-title');
const pastWorks = find('past-works');
const exhibitionView = find('exhibition');
const editor = find('editor');
const galleryHeading = find('gallery-heading');
const startDrawing = find('start-drawing');
let editorModule;
let aimRoom;
let hallProgress = 0;
let archiveOpen = false;
let drawing = false;
let returning = false;
let totals;
let loadingLikes;
const likeButtons = new Map();
const pendingLikes = new Set();
const likeStatus = find('like-status');

function showLikeStatus(message = '') {
  likeStatus.textContent = message;
  likeStatus.hidden = !message;
}

function renderLike(id) {
  const button = likeButtons.get(id);
  if (!button) return;
  const record = totals?.get(id);
  button.disabled = !cloudEnabled || pendingLikes.has(id);
  button.setAttribute('aria-pressed', String(record?.liked ?? false));
  button.textContent = totals ? `${record?.liked ? '♥' : '♡'} ${record?.count ?? 0}` : '♡ —';
}

function refreshLikes() {
  if (!cloudEnabled || pendingLikes.size) return;
  loadingLikes ??= (async () => {
    try {
      const result = await cloudRequest('/gallery/likes').catch(error => {
        if (error.status !== 401) throw error;
        return cloudRequest('/gallery/likes', {public: true});
      });
      totals = new Map(result.likes.map(record => [record.id, record]));
      for (const id of likeButtons.keys()) renderLike(id);
      showLikeStatus();
    } catch {
      showLikeStatus('いいねの合計を読み込めませんでした。');
    }
  })().finally(() => { loadingLikes = undefined; });
  return loadingLikes;
}

async function toggleLike(id) {
  if (pendingLikes.has(id)) return;
  if (loadingLikes) await loadingLikes;
  if (!totals) await refreshLikes();
  if (!totals || pendingLikes.has(id)) return;
  pendingLikes.add(id);
  renderLike(id);
  try {
    await ensureCloudSession();
    const liked = !totals.get(id)?.liked;
    const update = () => cloudRequest(`/gallery/likes/${encodeURIComponent(id)}`, {method: 'POST', body: {liked}});
    const record = await update().catch(async error => {
      if (error.status !== 401) throw error;
      await replaceExpiredCloudSession();
      return update();
    });
    totals.set(id, record);
    showLikeStatus();
  } catch {
    showLikeStatus('いいねを更新できませんでした。もう一度お試しください。');
  } finally {
    pendingLikes.delete(id);
    renderLike(id);
  }
}

function workCard(work) {
  const item = document.createElement('li');
  const picture = document.createElement(work.image ? 'img' : 'canvas');
  const frame = document.createElement('div');
  const name = document.createElement('span');
  const like = document.createElement('button');
  frame.className = 'exhibit-frame';
  picture.width = picture.height = 32;
  if (work.image) {
    picture.src = work.image;
    picture.alt = '';
    picture.loading = 'lazy';
  } else {
    picture.setAttribute('aria-hidden', 'true');
    paintExhibit(picture.getContext('2d'), work);
  }
  frame.append(picture);
  name.textContent = work.title;
  if (work.displayName) {
    const author = document.createElement('small');
    author.textContent = work.displayName;
    name.append(author);
  }
  like.type = 'button';
  like.className = 'like';
  like.setAttribute('aria-label', `${work.title}にいいね`);
  likeButtons.set(work.id, like);
  renderLike(work.id);
  like.onclick = () => void toggleLike(work.id);
  const caption = document.createElement('div');
  caption.className = 'exhibit-caption';
  caption.append(name, like);
  item.className = 'exhibit';
  item.append(frame, caption);
  return item;
}

function renderExhibition(published = []) {
  likeButtons.clear();
  const featured = [...published, ...exhibition].slice(0, 10);
  find('on-display').replaceChildren(...featured.map(workCard));
  pastWorks.replaceChildren(...[...published.slice(10), ...archive].map(workCard));
  find('open-archive').parentElement.hidden = false;
}

renderExhibition();
void refreshLikes();
function refreshVisibleLikes() {
  if (!document.hidden && !drawing) void refreshLikes();
}
document.addEventListener('visibilitychange', refreshVisibleLikes);
window.addEventListener('focus', refreshVisibleLikes);
window.addEventListener('online', refreshVisibleLikes);
window.setInterval(refreshVisibleLikes, 30_000);
void fetch(new URL('published.json', import.meta.url)).then(response => {
  if (!response.ok) throw new Error('catalog_unavailable');
  return response.json();
}).then(catalog => {
  if (catalog.version === 1 && Array.isArray(catalog.works) && catalog.works.length) renderExhibition(catalog.works);
}).catch(() => {
  // The sample exhibition remains available if the published catalog is unavailable.
});

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
function aimCurrentRoom(animate = false) {
  const view = drawing ? 'desk' : archiveOpen ? 'archive' : 'hall';
  return aimRoom?.(view, hallProgress, animate);
}

void mountShowroom(find('showroom-model')).then(aim => {
  aimRoom = aim;
  aimCurrentRoom();
}).catch(() => {
  // Keep the HTML exhibition available if WebGL or the Three.js module is unavailable.
});
reducedMotion.addEventListener('change', () => aimCurrentRoom());

function moveHall(direction) {
  hall.scrollBy({left: direction * hall.clientWidth * .8, behavior: reducedMotion.matches ? 'instant' : 'smooth'});
}

find('hall-left').onclick = () => moveHall(-1);
find('hall-right').onclick = () => moveHall(1);

function syncHall() {
  const range = hall.scrollWidth - hall.clientWidth;
  scrollbar.hidden = archiveOpen || range <= 0;
  if (range <= 0 || archiveOpen) return;
  const previous = hallProgress;
  hallProgress = Math.min(1, Math.max(0, hall.scrollLeft / range));
  position.value = Math.round(hallProgress * Number(position.max));
  if (!drawing && !returning && hallProgress !== previous) aimCurrentRoom();
}

position.addEventListener('input', () => {
  const range = hall.scrollWidth - hall.clientWidth;
  hall.scrollTo({left: range * position.valueAsNumber / Number(position.max), behavior: 'instant'});
});
hall.addEventListener('scroll', syncHall, {passive: true});
new ResizeObserver(() => {
  if (hall.scrollWidth > 0) {
    position.style.setProperty('--thumb-size', `${100 * hall.clientWidth / hall.scrollWidth}%`);
  }
  syncHall();
}).observe(hall);

function showArchive(open) {
  archiveOpen = open;
  aimCurrentRoom(true);
  heading.textContent = open ? '過去の作品' : '展示中の作品';
  pastWorks.hidden = !open;
  hall.hidden = open;
  scrollbar.hidden = open || hall.scrollWidth <= hall.clientWidth;
  find('exhibition-controls').hidden = open;
  find('back-to-exhibition').hidden = !open;
  if (open) heading.focus();
  else find('open-archive').focus();
}

find('open-archive').onclick = () => showArchive(true);
find('back-to-exhibition').onclick = () => showArchive(false);

startDrawing.onclick = async () => {
  startDrawing.disabled = true;
  drawing = true;
  exhibitionView.inert = true;
  exhibitionView.classList.toggle('approaching-desk', Boolean(aimRoom && !reducedMotion.matches));
  try {
    const [module] = await Promise.all([editorModule ?? import('./gallery.js'), aimCurrentRoom(true)]);
    editorModule = module;
    exhibitionView.hidden = true;
    galleryHeading.hidden = true;
    editor.hidden = false;
    find('editor-title').focus();
  } catch {
    drawing = false;
    aimCurrentRoom(true);
    find('editor-loading-error').hidden = false;
  } finally {
    exhibitionView.classList.remove('approaching-desk');
    exhibitionView.inert = false;
    startDrawing.disabled = false;
    if (!drawing) startDrawing.focus();
  }
};
async function leaveEditor() {
  if (!await editorModule.saveEditor()) return;
  drawing = false;
  returning = true;
  editor.hidden = true;
  galleryHeading.hidden = false;
  exhibitionView.hidden = false;
  exhibitionView.inert = true;
  await aimCurrentRoom(true);
  returning = false;
  exhibitionView.inert = false;
  startDrawing.focus();
}
for (const exit of editor.querySelectorAll('[data-exit-editor]')) exit.onclick = leaveEditor;
