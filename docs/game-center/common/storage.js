const prefix = 'workbooks-game-center:v1:';
const memory = new Map();
const mathHistoryLimit = 10;

export function load(key, fallback) {
  if (memory.has(key)) return memory.get(key);
  try {
    return JSON.parse(localStorage.getItem(prefix + key)) ?? fallback;
  } catch {
    return fallback;
  }
}

export function save(key, value) {
  memory.set(key, value);
  try {
    localStorage.setItem(prefix + key, JSON.stringify(value));
  } catch {
    // Keep the game playable for this page visit.
  }
}

export function mathRecord(key) {
  const value = load('math:' + key, {});
  const count = Number.isFinite(value?.count) ? value.count : 0;
  return {
    count,
    best: Number.isFinite(value?.best) ? value.best : null,
    plays: Number.isFinite(value?.plays) ? value.plays : count,
    history: Array.isArray(value?.history) ? value.history : [],
  };
}

export function recordMath(key, points, { timed, recordable, finished }) {
  const { count, best, plays, history } = mathRecord(key);
  const value = {
    count: count + Number(recordable),
    best: recordable && (best === null || (timed ? points < best : points > best)) ? points : best,
    plays: plays + 1,
    history: finished ? [...history, { play: plays + 1, points }].slice(-mathHistoryLimit) : history,
  };
  save('math:' + key, value);
  return value;
}
