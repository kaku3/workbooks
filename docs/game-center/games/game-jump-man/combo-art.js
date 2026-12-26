const flightTime = .42;
const burstTime = .34;

function anchor(node, bounds, horizontal = .5) {
  const box = node.getBoundingClientRect();
  return {
    x: Math.max(0, Math.min(1, (box.left + box.width * horizontal - bounds.left) / bounds.width)),
    y: Math.max(0, Math.min(1, (box.top + box.height / 2 - bounds.top) / bounds.height)),
  };
}

function arcPoint(from, to, progress, width, height) {
  const sx = from.x * width, sy = from.y * height;
  const tx = to.x * width, ty = to.y * height;
  const lift = Math.max(26, Math.min(112, Math.hypot(tx - sx, ty - sy) * .43));
  const cx = sx + (tx - sx) * .62;
  const cy = Math.max(6, Math.min(sy, ty) - lift);
  const t = progress * (2 - progress), back = 1 - t;
  return {
    x: back ** 2 * sx + 2 * back * t * cx + t ** 2 * tx,
    y: back ** 2 * sy + 2 * back * t * cy + t ** 2 * ty,
  };
}

function drawOrb(context, flight, target, width, height) {
  const progress = flight.age / flightTime;
  context.save();
  context.shadowColor = '#ffbe73';
  context.shadowBlur = 8;
  context.fillStyle = '#ffd68f';
  for (let index = 6; index >= 1; index--) {
    const previous = progress - index * .035;
    if (previous < 0) continue;
    const tail = arcPoint(flight.origin, target, previous, width, height);
    context.globalAlpha = .76 - index * .1;
    context.beginPath();
    context.arc(tail.x, tail.y, 3.4 - index * .43, 0, Math.PI * 2);
    context.fill();
  }
  const head = arcPoint(flight.origin, target, progress, width, height);
  context.globalAlpha = 1;
  context.shadowBlur = 0;
  const glow = context.createRadialGradient(head.x, head.y, 0, head.x, head.y, 12);
  glow.addColorStop(0, '#fffef5');
  glow.addColorStop(.24, '#fff4c7');
  glow.addColorStop(.4, '#ffc370c9');
  glow.addColorStop(1, '#ffae5200');
  context.fillStyle = glow;
  context.fillRect(head.x - 12, head.y - 12, 24, 24);
  context.restore();
}

function drawBurst(context, target, time, width, height) {
  const progress = time / burstTime;
  const x = target.x * width, y = target.y * height;
  const spread = 5 + 23 * (1 - (1 - progress) ** 2);
  context.save();
  context.globalAlpha = (1 - progress) ** 1.4;
  context.shadowBlur = 5;
  context.shadowColor = '#ffdb99';
  for (let index = 0; index < 8; index++) {
    const angle = index * Math.PI / 4 + .16;
    const radius = spread * (index % 2 ? .72 : 1);
    const px = x + Math.cos(angle) * radius;
    const py = y + Math.sin(angle) * radius;
    const size = (index % 2 ? 2.4 : 4.4) * (1 - progress * .42);
    context.fillStyle = index % 2 ? '#a9e1ff' : '#fff0c1';
    context.beginPath();
    context.moveTo(px, py - size);
    context.lineTo(px + size * .25, py - size * .25);
    context.lineTo(px + size, py);
    context.lineTo(px + size * .25, py + size * .25);
    context.lineTo(px, py + size);
    context.lineTo(px - size * .25, py + size * .25);
    context.lineTo(px - size, py);
    context.lineTo(px - size * .25, py - size * .25);
    context.closePath();
    context.fill();
  }
  context.restore();
}

export function createComboFeedback(canvas, label, countLabel, pointsLabel, praise) {
  const context = canvas.getContext('2d');
  let owner;
  let count = 0;
  let bonus = 0;
  let burst = burstTime;
  const queue = [];

  function clearFlight() {
    queue.length = 0;
    burst = burstTime;
    canvas.hidden = true;
    label.toggleAttribute('data-impact', false);
  }

  function showCount(expiring) {
    label.hidden = count === 0 && queue.length === 0;
    const text = `COMBO ${count}`;
    const points = count ? `+${bonus} pts` : '';
    if (countLabel.textContent !== text) countLabel.textContent = text;
    if (pointsLabel.textContent !== points) pointsLabel.textContent = points;
    label.toggleAttribute('data-expiring', expiring);
  }

  function reset() {
    owner = null;
    count = bonus = 0;
    clearFlight();
    showCount(false);
  }

  function update(game, gain, seconds, reduced) {
    if (owner !== game) {
      reset();
      owner = game;
    }
    const expiring = game.comboTime > 0 && game.comboTime <= 1;
    if (!game.combo || reduced || !context) {
      clearFlight();
      count = game.combo;
      bonus = game.comboBonus;
      showCount(expiring);
      return;
    }
    if (!gain && !queue.length && burst >= burstTime) {
      count = game.combo;
      bonus = game.comboBonus;
      showCount(expiring);
      return;
    }

    const bounds = canvas.parentElement.getBoundingClientRect();
    if (!bounds.width || !bounds.height) {
      clearFlight();
      count = game.combo;
      bonus = game.comboBonus;
      showCount(expiring);
      return;
    }
    if (gain) {
      if (gain.combo !== (queue.at(-1)?.count ?? count) + 1) {
        clearFlight();
        count = gain.combo - 1;
        bonus = 0;
      }
      queue.push({ count: gain.combo, bonus: gain.bonus, origin: anchor(praise, bounds), age: 0 });
    }
    burst = Math.min(burstTime, burst + seconds);
    if (queue.length) {
      const flight = queue[0];
      flight.age += seconds;
      if (flight.age >= flightTime) {
        queue.shift();
        count = flight.count;
        bonus = flight.bonus;
        burst = flight.age - flightTime;
      }
    }
    showCount(expiring);
    label.toggleAttribute('data-impact', burst < burstTime);
    canvas.hidden = !queue.length && burst >= burstTime;
    if (canvas.hidden) return;
    const ratio = Math.min(devicePixelRatio || 1, 2);
    const width = Math.round(bounds.width * ratio), height = Math.round(bounds.height * ratio);
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.clearRect(0, 0, bounds.width, bounds.height);
    const target = anchor(countLabel, bounds, .82);
    if (queue.length) drawOrb(context, queue[0], target, bounds.width, bounds.height);
    if (burst < burstTime) drawBurst(context, target, burst, bounds.width, bounds.height);
  }

  return { update, reset };
}
