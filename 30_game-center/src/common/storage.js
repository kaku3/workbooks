const prefix = 'workbooks-game-center:v1:';
const memory = new Map();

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
  return {
    count: Number.isFinite(value?.count) ? value.count : 0,
    best: Number.isFinite(value?.best) ? value.best : null,
  };
}

export function recordMath(key, points, timed) {
  const { count, best } = mathRecord(key);
  const value = {
    count: count + 1,
    best: best === null ? points : timed ? Math.min(best, points) : Math.max(best, points),
  };
  save('math:' + key, value);
  return value;
}
