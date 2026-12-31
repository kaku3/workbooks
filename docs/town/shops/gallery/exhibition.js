import {paintExhibit, exhibition, archive} from './exhibits.js';
import {mountShowroom} from './showroom.js';

const find = id => document.getElementById(id);
const storageKey = 'workbooks-town-gallery-likes';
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
let likes = new Set();

try {
  const stored = JSON.parse(localStorage.getItem(storageKey));
  if (Array.isArray(stored)) likes = new Set(stored);
} catch {
  // The exhibition also works in browsers that disable storage.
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
  const renderLike = () => {
    const liked = likes.has(work.id);
    like.setAttribute('aria-pressed', String(liked));
    like.textContent = liked ? '♥ 1' : '♡ 0';
  };
  renderLike();
  like.onclick = () => {
    if (likes.has(work.id)) likes.delete(work.id);
    else likes.add(work.id);
    try {
      localStorage.setItem(storageKey, JSON.stringify([...likes]));
    } catch {
      // Keep the current view usable when browser storage is unavailable.
    }
    renderLike();
  };
  const caption = document.createElement('div');
  caption.className = 'exhibit-caption';
  caption.append(name, like);
  item.className = 'exhibit';
  item.append(frame, caption);
  return item;
}

function renderExhibition(published = []) {
  const featured = [...published, ...exhibition].slice(0, 10);
  find('on-display').replaceChildren(...featured.map(workCard));
  pastWorks.replaceChildren(...[...published.slice(10), ...archive].map(workCard));
  find('open-archive').parentElement.hidden = false;
}

renderExhibition();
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
