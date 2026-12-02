const periods = [
  {id:'deep', label:'深夜', start:0, sky:0x111c32, skyLight:0x9aaed1, groundLight:0x434b66, sun:0xb5c6e5, sunPower:.25, ambient:1.05, sunX:-20, sunY:14, night:1, cars:.25, people:.25, shadow:2},
  {id:'morning', label:'朝', start:5, sky:0xe5e8df, skyLight:0xffead7, groundLight:0x7c8793, sun:0xffd9b0, sunPower:2.15, ambient:1.8, sunX:-28, sunY:12, night:0, cars:.8, people:.8, shadow:9},
  {id:'day', label:'昼', start:9, sky:0xe8e5dd, skyLight:0xffffff, groundLight:0x63718b, sun:0xfff2dd, sunPower:2.7, ambient:2.1, sunX:-12, sunY:20, night:0, cars:1, people:1, shadow:4},
  {id:'evening', label:'夕方', start:16, sky:0xe1b69e, skyLight:0xffdfc4, groundLight:0x6c657b, sun:0xffb47c, sunPower:2.2, ambient:1.6, sunX:28, sunY:8, night:.18, cars:.9, people:.85, shadow:13},
  {id:'night', label:'夜', start:19, sky:0x1c2c46, skyLight:0xa7bad8, groundLight:0x53596f, sun:0xc3d0ec, sunPower:.42, ambient:1.2, sunX:24, sunY:16, night:1, cars:.6, people:.6, shadow:2}
];
const colors = ['sky','skyLight','groundLight','sun'];
const scalars = ['sunPower','ambient','sunX','sunY','night','cars','people','shadow'];
const smooth = value => value * value * (3 - 2 * value);
function mixColor(a,b,t) {
  const channels = [16,8,0].map(shift => Math.round(((a>>shift)&255) * (1-t) + ((b>>shift)&255) * t));
  return channels[0]*65536 + channels[1]*256 + channels[2];
}

export function lightingAt(date) {
  const hour = date.getHours() + date.getMinutes()/60 + date.getSeconds()/3600;
  const period = [...periods].reverse().find(period => hour >= period.start);
  let from = period, to = period, amount = 0;
  for (const [index,boundary] of periods.entries()) {
    const distance = ((hour - boundary.start + 36) % 24) - 12;
    if (Math.abs(distance) <= .25) {
      from = periods[(index + periods.length - 1) % periods.length];
      to = boundary; amount = smooth((distance + .25)/.5); break;
    }
  }
  const state = {id:period.id, label:period.label};
  for (const key of colors) state[key] = mixColor(from[key],to[key],amount);
  for (const key of scalars) state[key] = from[key]*(1-amount)+to[key]*amount;
  return state;
}

// @development-start
export function parsePreviewDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?(Z|[+-]\d{2}:\d{2})?$/.test(value)) return null;
  const day = value.slice(0,10), calendar = new Date(day+'T00:00:00Z');
  if (!Number.isFinite(calendar.getTime()) || calendar.toISOString().slice(0,10) !== day) return null;
  if (Number(value.slice(11,13))>23 || Number(value.slice(14,16))>59 || (value[16]===':' && Number(value.slice(17,19))>59)) return null;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date : null;
}
// @development-end

export function initialTime(search, deviceDate = new Date()) {
// @development-start
  const params = new URLSearchParams(search);
  const preview = params.get('debug') === '1' ? parsePreviewDate(params.get('at')) : null;
  return {date: preview || deviceDate, source: preview ? 'debug' : 'device'};
// @development-end
  return {date:deviceDate,source:'device'};
}

function inputValue(date) {
  const pad = value => String(value).padStart(2,'0');
  return `${date.getFullYear()}-${pad(date.getMonth()+1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function createTownTime() {
  const initial = initialTime(location.search);
  let preview = initial.source === 'debug' ? initial.date : null;
  let current = initial.date, sample = lightingAt(current), lastLabel = '';
  const listeners = new Set();
  const display = document.querySelector('#town-time'), label = document.querySelector('#town-period');
  let input, notice;
  function update(force = false) {
    const next = preview ? new Date(preview) : new Date();
    if (!force && next.getTime() === current.getTime()) return;
    current = next; sample = lightingAt(current);
    const value = current.toLocaleTimeString('ja-JP',{hour:'2-digit',minute:'2-digit',hour12:false});
    const labelKey=inputValue(current)+sample.id;
    if (labelKey !== lastLabel || force) {
      display.textContent = value; display.dateTime = current.toISOString();
      display.title = current.toLocaleString('ja-JP'); label.textContent = sample.label;
      lastLabel = labelKey;
    }
    for (const listener of listeners) listener({date:new Date(current),lighting:sample,source:preview?'debug':'device'});
  }
  function setPreview(value) {
// @development-start
    if (new URLSearchParams(location.search).get('debug') !== '1') return false;
    const next = value ? parsePreviewDate(value) : null;
    if (value && !next) { if (notice) notice.textContent = '有効な日時を指定してください。'; return false; }
    preview = next;
    if (input) input.value = preview ? inputValue(preview) : '';
    if (notice) notice.textContent = preview ? '指定日時をプレビュー中' : '端末の現在時刻';
    update(true); return true;
// @development-end
    return false;
  }
// @development-start
  if (new URLSearchParams(location.search).get('debug') === '1') {
    const controls = document.createElement('div'); controls.id = 'town-time-controls'; controls.dataset.noPan = 'true';
    const title = document.createElement('label'); title.textContent = '日時プレビュー'; title.htmlFor = 'town-preview-time';
    input = document.createElement('input'); input.type = 'datetime-local'; input.id = 'town-preview-time';
    input.value = preview ? inputValue(preview) : ''; input.addEventListener('change',()=>setPreview(input.value));
    const reset = document.createElement('button'); reset.type = 'button'; reset.textContent = '端末の時刻に戻す'; reset.onclick = ()=>setPreview('');
    notice = document.createElement('span'); notice.textContent = preview ? '指定日時をプレビュー中' : '端末の現在時刻';
    controls.append(title,input,reset,notice); document.body.append(controls);
  }
// @development-end
  update(true);
  const interval = setInterval(()=>{if(!document.hidden)update();},1000);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)update(true);});
  return {
    read:()=>({date:new Date(current),lighting:sample,source:preview?'debug':'device'}),
    subscribe(listener){listeners.add(listener);return ()=>listeners.delete(listener);},
    setPreview,
    dispose(){clearInterval(interval);listeners.clear();}
  };
}
