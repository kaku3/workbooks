import {content, contentURL, shops} from './data.js';
import {createUI} from './ui.js';
import {createProgressPortal} from './progress-ui.js';
import {createTownTime} from './time.js';
import {createCalendarPortal} from './calendar-ui.js';

let navigate = () => {};
let prepareParkBoard = () => {};
const ui = createUI(content, contentURL, shops, index => navigate(index), () => prepareParkBoard());
ui.update(0, false);
createProgressPortal(content, contentURL);
const time = createTownTime();
const calendar = createCalendarPortal(time, content, contentURL);
prepareParkBoard = calendar.prepareOpen;
const status = document.querySelector('#town-status');
try {
  const {startTown} = await import('./engine.js');
  const engine = startTown(shops, ui, time, calendar.service);
  navigate = engine.goTo;
  status.hidden = true;
} catch (error) {
  status.textContent = '街の3D表示を読み込めませんでした。教材一覧、または通常版からご利用ください。';
  document.body.classList.add('town-unavailable');
  document.querySelector('#quality').hidden = true;
  document.querySelector('#park-tools').hidden = false;
  console.error('WORKBOOKS TOWN:', error);
}
