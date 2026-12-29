import {audioManager} from './audio/audio-manager.js';
import {JOB_COLLECTION_KEY, bonusRarity, copiesOf, createJobTransactions, jobAvailability, readJobCollection, totalCopies} from './job-collection.js';
import {jobElement, jobNameElement, jobNumber, jobStars, renderJobCard, renderJobSources} from './job-card.js';
import {cloudEnabled, cloudSave, claimCloudCard, getCloudSession, refreshCloudSave, subscribeCloudSave} from './cloud-save.js';

const dateLabel = new Intl.DateTimeFormat('ja-JP',{timeZone:'Asia/Tokyo',month:'numeric',day:'numeric',weekday:'short',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
const dataURL = new URL('../data/workbooks-town-jobs-2026-v3.json',import.meta.url);
const noticeKey = 'workbooks-town:job-notice-v1';

export function createJobCollection(storage, session) {
  const get = id => document.getElementById(id);
  const park = get('park-board'), atlas = get('job-atlas'), detail = get('job-detail');
  const pickup = get('job-pickup'), bonus = get('job-bonus'), status = get('job-park-status');
  const retry = get('job-park-retry'), atlasRetry = get('job-atlas-retry');
  const grid = get('job-grid'), sort = get('job-sort'), flip = get('job-flip');
  const frontFace = get('job-front'), backFace = get('job-back'), turn = get('job-card-turn');
  const stage = turn.closest('.job-card-stage');
  const motion = turn.parentElement;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const announcement = get('job-card-announcement'), cardStatus = get('job-card-status');
  const shelfCount = get('job-shelf-count');
  const guideNotice = get('guide-job-notice');
  const previous = get('job-prev'), next = get('job-next');
  const readFailure = 'カードの記録を読み込めませんでした。もう一度お試しください。';
  let data, transact, state, timer, loading, failure = '', claiming = false;
  let current = null, back = false, ordered = [], lastCounts = '', snapshot = {};
  let swipeStart;
  let slideAnimation;
  const listeners = new Set();
  let acknowledged = {}, shown = {};
  try { acknowledged = JSON.parse(session?.getItem(noticeKey) || '{}') || {}; } catch { /* Keep the notice state in memory. */ }

  function offerNotice(available) {
    const pickupKey = available.pickup ? (state.lastPickupAtMs ?? 'initial') : null;
    const bonusDate = available.bonus ? available.dateJst : null;
    shown = {};
    if (pickupKey !== null && pickupKey !== acknowledged.pickup) shown.pickup = pickupKey;
    if (bonusDate !== null && bonusDate !== acknowledged.bonus) shown.bonus = bonusDate;
    guideNotice.hidden = Object.keys(shown).length === 0;
  }

  guideNotice.querySelector('button').onclick = () => {
    acknowledged = {...acknowledged,...shown};
    shown = {};
    guideNotice.hidden = true;
    try { session?.setItem(noticeKey,JSON.stringify(acknowledged)); } catch { /* Keep the notice state in memory. */ }
  };

  function renderAtlas() {
    const message = get('job-atlas-status');
    message.textContent = failure || (!data ? '職業図鑑を読み込んでいます。' : '');
    atlasRetry.hidden = !failure;
    if (!state) {
      grid.replaceChildren(); get('job-totals').hidden = true; sort.disabled = true; lastCounts = '';
      shelfCount.hidden = true;
      return;
    }
    const counts = data.JOBS.map(job => copiesOf(state,job));
    const key = JSON.stringify([sort.value,counts,totalCopies(state)]);
    if (key === lastCounts) return;
    lastCounts = key;
    get('job-totals').hidden = false;
    const discovered = counts.filter(Boolean).length;
    get('job-found').textContent = `発見 ${discovered} / ${data.JOBS.length}種`;
    shelfCount.textContent = `(${discovered}/${data.JOBS.length})`;
    shelfCount.hidden = false;
    get('job-count').textContent = `集めた枚数 ${totalCopies(state)}枚`;
    sort.disabled = false;
    const shortest = sort.value === 'hours-short';
    const axis = data.AXES.find(entry => entry.key === (shortest ? 'hours' : sort.value));
    ordered = [...data.JOBS].sort((a,b) => {
      const aCopies = copiesOf(state,a), bCopies = copiesOf(state,b);
      if (sort.value === 'copies') return bCopies - aCopies || a.no - b.no;
      if (axis) {
        const availability = Number(bCopies > 0) - Number(aCopies > 0);
        if (availability) return availability;
        if (aCopies) {
          const difference = (b.v[axis.key] - a.v[axis.key]) * (shortest ? -1 : 1);
          if (difference) return difference;
        }
      }
      return a.no - b.no;
    });
    const focused = document.activeElement?.dataset.jobId;
    const tiles = ordered.map(job => {
      const copies = copiesOf(state,job);
      const tile = jobElement(copies ? 'button' : 'li',undefined,`job-tile${copies ? '' : ' is-unseen'}`);
      tile.append(jobElement('small',jobNumber(job),'job-tile-number'));
      if (!copies) {
        tile.append(jobElement('span','未取得'));
        return tile;
      }
      tile.type = 'button'; tile.dataset.jobId = job.id;
      const title = jobElement('span',undefined,'job-tile-title');
      title.append(jobStars(job),jobNameElement('strong',job.name));
      const footer = jobElement('span',undefined,'job-tile-footer');
      if (axis) {
        const metric = jobElement('span',undefined,'job-tile-metric');
        metric.append(jobElement('small',axis.label),jobElement('span',`${job.v[axis.key]}${axis.unit}`,'job-sort-value'));
        footer.append(metric);
      }
      footer.append(jobElement('small',`所持 ${copies}枚`,sort.value === 'copies' ? 'job-sort-value' : undefined));
      tile.append(title,footer);
      tile.onclick = () => showCard(job,false);
      const item = jobElement('li'); item.append(tile); return item;
    });
    grid.replaceChildren(...tiles);
    if (focused) [...grid.querySelectorAll('button')].find(button => button.dataset.jobId === focused)?.focus({preventScroll:true});
  }

  function neighbors() {
    const owned = ordered.filter(job => copiesOf(state,job) > 0);
    const index = owned.indexOf(current?.job);
    return index === -1 ? [] : [owned[index-1],owned[index+1]];
  }

  function renderDetail() {
    if (!current || !state || !copiesOf(state,current.job)) return;
    const [before,after] = neighbors();
    detail.toggleAttribute('data-browsing',!current.acquired);
    detail.toggleAttribute('data-acquired',current.acquired);
    previous.disabled = !before;
    next.disabled = !after;
    const copies = copiesOf(state,current.job);
    frontFace.replaceChildren(renderJobCard(current.job,copies,data,{back:false}));
    backFace.replaceChildren(renderJobCard(current.job,copies,data,{back:true,related:name => {
      const job = data.JOBS.find(entry => entry.name === name);
      if (!job || !copiesOf(state,job)) return jobNameElement('span',`${name}（未取得）`);
      const button = jobNameElement('button',name); button.type = 'button';
      button.dataset.relatedJob = job.id;
      button.onclick = () => { if (!slideAnimation) selectCard(job); };
      return button;
    }}));
  }

  function showSide(showBack) {
    back = showBack;
    turn.classList.toggle('is-back',back);
    frontFace.inert = back;
    backFace.inert = !back;
    frontFace.setAttribute('aria-hidden',String(back));
    backFace.setAttribute('aria-hidden',String(!back));
    const label = back ? '表を見る' : '裏を見る';
    flip.setAttribute('aria-label',label);
    flip.title = label;
    (back ? backFace : frontFace).scrollTop = 0;
  }

  function selectCard(job, control=flip) {
    if (!job) return;
    if (current.acquired) {
      clearAnnouncement();
      current.acquired = false;
      get('job-detail-title').textContent = '職業カード';
    }
    current.job = job;
    renderDetail(); showSide(back);
    cardStatus.textContent = `${jobNumber(job)}、${job.name}`;
    (control.disabled ? flip : control).focus({preventScroll:true});
  }

  async function slideToNeighbor(button) {
    if (!current || !state || slideAnimation) return;
    const job = neighbors()[button === next ? 1 : 0];
    if (!job) return;
    if (reducedMotion.matches) {
      selectCard(job,button);
      return;
    }
    const distance = button === next ? 24 : -24;
    const resting = {transform:'translateX(0)',filter:'blur(0px)',opacity:1};
    const blurred = offset => ({transform:`translateX(${offset}px)`,filter:'blur(5px)',opacity:0});
    detail.setAttribute('data-sliding','');
    let animation = motion.animate([resting,blurred(-distance)],{duration:110,easing:'ease-in',fill:'forwards'});
    slideAnimation = animation;
    try {
      await animation.finished;
      if (!detail.open || !state || !copiesOf(state,job)) return;
      selectCard(job,button);
      animation.cancel();
      animation = motion.animate([blurred(distance),resting],{duration:160,easing:'ease-out'});
      slideAnimation = animation;
      await animation.finished;
    } catch (error) {
      if (error.name !== 'AbortError') throw error;
    } finally {
      if (slideAnimation === animation) {
        animation.cancel();
        slideAnimation = null;
        detail.removeAttribute('data-sliding');
      }
    }
  }

  function clearAnnouncement() {
    announcement.hidden = true;
    detail.removeAttribute('data-first');
    cardStatus.textContent = '';
  }

  function showCard(job, acquired, result) {
    clearAnnouncement();
    current = {job,acquired};
    get('job-detail-title').textContent = acquired ? 'カードを手に入れました' : '職業カード';
    renderDetail(); showSide(false);
    if (!detail.open) detail.showModal();
    if (!result) return;
    const isNew = result.copies === 1;
    const completion = result.completed ? '　職業図鑑がそろいました' : '';
    const line = isNew ? 'あたらしいカードだ' : 'これ、持ってるやつだ……';
    cardStatus.textContent = announcement.textContent = `${line}${completion}`;
    detail.toggleAttribute('data-first',isNew);
    announcement.hidden = false;
  }

  function render() {
    clearTimeout(timer);
    const now = Date.now();
    const available = state ? jobAvailability(state,now) : {};
    const total = state ? totalCopies(state) : 0;
    pickup.setAttribute('aria-disabled',String(claiming || !available.pickup));
    bonus.setAttribute('aria-disabled',String(claiming || !available.bonus));
    status.textContent = failure || (!state ? '職業カードを読み込んでいます。' : available.pickup ? 'ベンチの近くにカードが落ちています。' :
      `次のカードは ${dateLabel.format(available.nextPickup)} ごろ`);
    retry.hidden = !failure;
    get('job-sunday').hidden = !available.sunday;
    bonus.hidden = !available.bonus;
    get('job-bonus-label').textContent = available.bonus ? 'ご自由にどうぞ（お一人様一枚）' : '本日分はいただきました';
    get('job-bonus-rules').textContent = !available.bonus ? '' : data.JOBS.every(job => copiesOf(state,job) > 0) ?
      '図鑑がそろったので、★4・★5のカードが入ります。' :
      `いまは★${bonusRarity(total)}まで。集めた枚数が5・15・30枚になると上限が上がります。受け取れる星の中で、未取得の★4・★5を優先し、次にほかの未取得カードを選びます。`;
    const ready = !!(available.pickup || available.bonus);
    offerNotice(available);
    for (const id of ['park-board-open','park-menu-open','catalog-park-open','job-park-map-marker']) get(id)?.toggleAttribute('data-job-ready',ready);
    const view = {pickup:!!available.pickup,bonus:!!available.bonus,sunday:!!available.sunday};
    if (Object.keys(view).some(key => view[key] !== snapshot[key])) {
      snapshot = view;
      for (const listener of listeners) listener(view);
    }
    const previousCounts = lastCounts;
    renderAtlas();
    if (detail.open && current && previousCounts !== lastCounts) {
      if (!state || !copiesOf(state,current.job)) detail.close();
      else {
        const face = back ? backFace : frontFace;
        const scroll = face.scrollTop, focused = document.activeElement?.dataset.relatedJob;
        renderDetail();
        face.scrollTop = scroll;
        if (focused) [...face.querySelectorAll('[data-related-job]')].find(button=>button.dataset.relatedJob===focused)?.focus({preventScroll:true});
      }
    }
    if (state) {
      const boundary = Math.min(available.nextMidnight,available.pickup ? Infinity : available.nextPickup);
      timer = setTimeout(refresh,Math.max(1,boundary-now));
    }
  }

  async function renderSave() {
    if (data) {
      try {
        if (cloudEnabled && !cloudSave()?.cards) {
          const session = await getCloudSession();
          state = cloudSave()?.cards ?? (session ? null : readJobCollection(storage));
        } else {
          state = cloudSave()?.cards ?? readJobCollection(storage);
        }
        if (state && failure === readFailure) failure = '';
      }
      catch { state = null; failure = readFailure; }
    }
    render();
  }

  function refresh() {
    void renderSave();
    if (cloudEnabled) void refreshCloudSave().catch(() => {
      if (!data || state) return;
      failure ||= readFailure;
      render();
    });
  }

  async function load() {
    if (loading) return;
    loading = true; failure = '';
    render();
    try {
      if (!data) {
        const response = await fetch(dataURL);
        if (!response.ok) throw new Error('Job data unavailable');
        const nextData = await response.json();
        if (!nextData.JOBS?.length || !nextData.AXES?.length) throw new Error('Invalid job data');
        get('job-source-content').replaceChildren(...renderJobSources(nextData));
        data = nextData;
        transact = cloudEnabled ? async kind => {
          const { state: next, acquired } = await claimCloudCard(kind);
          return acquired ? { ...acquired, state: next, job: data.JOBS.find(job => job.id === acquired.jobId) } : null;
        } : createJobTransactions({storage,jobs:data.JOBS});
      }
      refresh();
    } catch {
      failure = '職業図鑑のデータを読み込めませんでした。もう一度お試しください。';
      render();
    } finally { loading = false; }
  }

  async function claim(kind) {
    if (!data || !state || claiming || !jobAvailability(state,Date.now())[kind]) return;
    claiming = true; failure = '';
    render();
    try {
      const result = await transact(kind);
      if (!result) { refresh(); return; }
      state = result.state;
      render();
      void audioManager.effect('card_pick');
      showCard(result.job,true,result);
    } catch {
      failure = 'カードを保存できませんでした。もう一度お試しください。';
      refresh();
    } finally { claiming = false; render(); }
  }

  pickup.onclick = () => claim('pickup');
  bonus.onclick = () => claim('bonus');
  retry.onclick = atlasRetry.onclick = load;
  sort.onchange = renderAtlas;
  flip.onclick = () => { if (!slideAnimation) showSide(!back); };
  previous.onclick = () => slideToNeighbor(previous);
  next.onclick = () => slideToNeighbor(next);
  detail.addEventListener('keydown',event => {
    if (!current || event.defaultPrevented || event.isComposing || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const button = event.key === 'ArrowLeft' ? previous : event.key === 'ArrowRight' ? next : null;
    if (!button) return;
    event.preventDefault();
    button.click();
  });
  stage.addEventListener('pointerdown',event => {
    if (event.pointerType !== 'touch' || current?.acquired) return;
    swipeStart = event.isPrimary && !event.target.closest('button,a')
      ? {id:event.pointerId,x:event.clientX,y:event.clientY}
      : undefined;
  });
  stage.addEventListener('pointerup',event => {
    if (swipeStart?.id !== event.pointerId) return;
    const x = event.clientX - swipeStart.x;
    const y = event.clientY - swipeStart.y;
    swipeStart = undefined;
    if (Math.abs(x) >= 40 && Math.abs(x) > Math.abs(y)*1.5) slideToNeighbor(x < 0 ? next : previous);
  });
  stage.addEventListener('pointercancel',() => { swipeStart = undefined; });
  get('job-detail-close').onclick = () => detail.close();
  detail.addEventListener('close',() => {
    swipeStart = undefined;
    slideAnimation?.cancel();
    clearAnnouncement();
    detail.removeAttribute('data-acquired');
    if (park.open && !atlas.open && document.activeElement === document.body) pickup.focus({preventScroll:true});
    current = null;
  });
  get('job-atlas-close').onclick = () => atlas.close();
  get('job-shop-atlas').onclick = () => { refresh(); atlas.showModal(); };
  addEventListener('storage',event => { if (event.key === JOB_COLLECTION_KEY || event.key === null) refresh(); });
  if (cloudEnabled) subscribeCloudSave(renderSave);
  addEventListener('pageshow',refresh);
  addEventListener('focus',refresh);
  document.addEventListener('visibilitychange',() => { if (!document.hidden) refresh(); });
  void load();
  return {claim, refresh, subscribe(listener) { listeners.add(listener); listener(snapshot); }};
}
