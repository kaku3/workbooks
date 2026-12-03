import {content, contentURL, shops} from './data.js';
import {createUI} from './ui.js';
import {createProgressPortal} from './progress-ui.js';
import {createTownTime} from './time.js';
import {createCalendarPortal} from './calendar-ui.js';
import {workbookId} from './progress-adapters.js';
import {returningShop} from './return-source.js';
import './pwa.js';

let navigate = () => {};
let enter = (index,open) => open();
let prepareParkBoard = () => {};
const ui = createUI(content, contentURL, shops, index => navigate(index), () => prepareParkBoard(), (index,open) => enter(index,open));
ui.update(0, false);
createProgressPortal(content, contentURL);
// Leave modified clicks, downloads and links to other tabs to the browser.
document.addEventListener('click',event=>{
  if(event.defaultPrevented||event.button!==0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
  const link=event.target instanceof Element?event.target.closest('a[data-workbook-id]'):null;
  if(!link||link.hasAttribute('download')||(link.target&&link.target!=='_self'))return;
  const index=shops.findIndex(shop=>shop.items.some(item=>item.kind!=='book'&&workbookId(item.href)===link.dataset.workbookId));
  if(index<0)return;
  event.preventDefault();
  const href=link.href;
  enter(index,()=>location.assign(href));
});
const time = createTownTime();
const calendar = createCalendarPortal(time, content, contentURL);
prepareParkBoard = calendar.prepareOpen;
const status = document.querySelector('#town-status');
try {
  const {startTown} = await import('./engine.js');
  const engine = startTown(shops, ui, time, calendar.service, returningShop(shops));
  navigate = engine.goTo;
  enter = engine.enter;
  // Keep the loading screen until the engine has painted its first frame.
  await new Promise(requestAnimationFrame);
  status.hidden = true;
} catch (error) {
  status.textContent = '街の3D表示を読み込めませんでした。教材一覧、または通常版からご利用ください。';
  document.body.classList.add('town-unavailable');
  document.querySelector('#quality').hidden = true;
  document.querySelector('#park-tools').hidden = false;
  console.error('WORKBOOKS TOWN:', error);
} finally {
  document.body.classList.remove('town-loading');
}
