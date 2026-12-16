export const JOB_COLLECTION_KEY = 'workbooks-town:job-collection-v1';
export const PICKUP_INTERVAL = 6 * 60 * 60 * 1000;
const DAY = 24 * 60 * 60 * 1000;
const TOKYO_OFFSET = 9 * 60 * 60 * 1000;

export function readJobCollection(storage) {
  if (!storage) throw new Error('Job collection storage unavailable');
  const raw = storage.getItem(JOB_COLLECTION_KEY);
  if (raw === null) return {schemaVersion:1, countsById:{}, lastPickupAtMs:null, lastBonusDateJst:null, completedAtMs:null};
  const state = JSON.parse(raw);
  const counts = state?.countsById;
  if (state?.schemaVersion !== 1 || !counts || typeof counts !== 'object' || Array.isArray(counts) ||
      !Object.values(counts).every(count => Number.isSafeInteger(count) && count >= 0) ||
      ![state.lastPickupAtMs,state.completedAtMs].every(ms => ms === null || (Number.isSafeInteger(ms) && ms >= 0 && ms <= 8.64e15 - DAY)) ||
      (state.lastBonusDateJst !== null && !/^\d{4}-\d{2}-\d{2}$/.test(state.lastBonusDateJst))) {
    throw new Error('Invalid job collection save');
  }
  return state;
}

export const copiesOf = (state, job) => Object.hasOwn(state.countsById, job.id) ? state.countsById[job.id] : 0;
export const totalCopies = state => Object.values(state.countsById).reduce((sum,count) => sum + count,0);

export function bonusRarity(total) {
  if (total < 5) return 2;
  if (total < 15) return 3;
  if (total < 30) return 4;
  return 5;
}

export function jobAvailability(state, now) {
  // JST has a fixed UTC+09:00 offset. Read the shifted date with UTC methods.
  const jst = new Date(now + TOKYO_OFFSET);
  const dateJst = jst.toISOString().slice(0,10);
  const sunday = jst.getUTCDay() === 0;
  const nextMidnight = (Math.floor((now + TOKYO_OFFSET) / DAY) + 1) * DAY - TOKYO_OFFSET;
  const nextPickup = state.lastPickupAtMs === null ? null : state.lastPickupAtMs + PICKUP_INTERVAL;
  return {dateJst, sunday, nextMidnight, nextPickup, pickup:nextPickup === null || now >= nextPickup,
    bonus:sunday && state.lastBonusDateJst !== dateJst};
}

export function drawPickup(jobs, random) {
  const total = jobs.reduce((sum,job) => sum + job.drawWeight,0);
  let ticket = random() * total;
  for (const job of jobs) {
    if (ticket < job.drawWeight) return job;
    ticket -= job.drawWeight;
  }
  return jobs.at(-1);
}

export function bonusPool(jobs, state) {
  if (jobs.every(job => copiesOf(state,job) > 0)) {
    const rare = jobs.filter(job => job.rarity >= 4);
    return rare.length ? rare : jobs;
  }
  const eligible = jobs.filter(job => job.rarity <= bonusRarity(totalCopies(state)));
  const unseen = eligible.filter(job => copiesOf(state,job) === 0);
  const rare = unseen.filter(job => job.rarity >= 4);
  if (rare.length) return rare;
  return unseen.length ? unseen : eligible;
}

export function acquireJob(jobs, state, kind, now, random) {
  if (kind !== 'pickup' && kind !== 'bonus') return null;
  const available = jobAvailability(state,now);
  if (!available[kind]) return null;
  const pool = kind === 'bonus' ? bonusPool(jobs,state) : null;
  const job = pool ? pool[Math.floor(random() * pool.length)] : drawPickup(jobs,random);
  const copies = copiesOf(state,job) + 1;
  const next = {...state, countsById:{...state.countsById,[job.id]:copies}};
  if (kind === 'pickup') next.lastPickupAtMs = now;
  else next.lastBonusDateJst = available.dateJst;
  const completed = next.completedAtMs === null && jobs.every(entry => copiesOf(next,entry) > 0);
  if (completed) next.completedAtMs = now;
  return {job, copies, completed, state:next};
}

export function createJobTransactions({storage, jobs, locks=globalThis.navigator?.locks, now=Date.now, random=Math.random}) {
  let pending = false;
  return async kind => {
    if (pending) return null;
    pending = true;
    const commit = () => {
      const result = acquireJob(jobs,readJobCollection(storage),kind,now(),random);
      if (result) storage.setItem(JOB_COLLECTION_KEY,JSON.stringify(result.state));
      return result;
    };
    try { return locks ? await locks.request(JOB_COLLECTION_KEY,commit) : commit(); }
    finally { pending = false; }
  };
}
