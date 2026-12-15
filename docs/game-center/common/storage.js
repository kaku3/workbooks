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

function dateKey(now) {
  return [now.getFullYear(), now.getMonth() + 1, now.getDate()].join('-');
}

export function starsForPlays(count) {
  if (count >= 10) return Math.min(Math.floor(count / 20) + 3, 6);
  return count >= 4 ? 2 : Number(count >= 1);
}

export function mathRecord(key, now = new Date()) {
  const value = load('math:' + key, {});
  return {
    count: Number.isFinite(value?.count) ? value.count : 0,
    best: Number.isFinite(value?.best) ? value.best : null,
    today: value?.day === dateKey(now) && Number.isFinite(value?.today) ? value.today : 0,
  };
}

export function recordMath(key, points, timed, now = new Date()) {
  const { count, best, today } = mathRecord(key, now);
  const value = {
    count: count + 1,
    best: best === null ? points : timed ? Math.min(best, points) : Math.max(best, points),
    day: dateKey(now),
    today: today + 1,
  };
  save('math:' + key, value);
  return value;
}
