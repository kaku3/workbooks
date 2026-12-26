import { bindModelOrbit } from './model-orbit.js';
import { buildSteps } from './models.js';

const defaultPitch = .38;
const defaultYaw = .6;
const rotationDuration = 18000;
const hitDuration = 150;
const joinDuration = 530;
const danceFrames = new WeakMap();

function drawMesh(context, model, { centerX, centerY, scale, yaw, level, pitch = defaultPitch, completionGlow = 0, step = 0 }) {
  const turnX = Math.cos(yaw);
  const turnZ = Math.sin(yaw);
  const cosine = Math.cos(pitch);
  const sine = Math.sin(pitch);

  function project({ x, y, z }, part) {
    if (model.trot && step && part >= 1 && part <= 4) {
      const stride = step * [1, 1, -1, -1][part - 1];
      const foot = Math.max(0, y);
      x += foot * stride * .48;
      y -= foot * Math.max(0, stride) * .44;
    }
    const horizontal = x * turnX - z * turnZ;
    const turnedDepth = x * turnZ + z * turnX;
    const vertical = y * cosine - turnedDepth * sine;
    const depth = y * sine + turnedDepth * cosine;
    const perspective = 3.8 / (3.8 - depth);
    return {
      x: centerX + horizontal * scale * perspective,
      y: centerY + vertical * scale * perspective,
      depth,
    };
  }

  const projected = [];
  const pointCache = new Map();
  for (const [part, faces] of model.parts.entries()) {
    for (const { vertices, color } of faces) {
      const points = vertices.map(vertex => {
        if (!pointCache.has(vertex)) pointCache.set(vertex, project(vertex, part));
        return pointCache.get(vertex);
      });
      let area = 0;
      let depth = 0;
      for (let index = 0; index < points.length; index++) {
        const point = points[index];
        const next = points[(index + 1) % points.length];
        area += point.x * next.y - next.x * point.y;
        depth += point.depth;
      }
      if (area > .1) projected.push({ points, part, color, area, depth: depth / points.length });
    }
  }
  projected.sort((first, second) => first.depth - second.depth);

  context.lineJoin = 'round';
  context.lineWidth = 1;
  for (const { points, part, color, depth, area } of projected) {
    context.beginPath();
    context.moveTo(points[0].x, points[0].y);
    for (const point of points.slice(1)) context.lineTo(point.x, point.y);
    context.closePath();
    const active = part < level;
    const front = Math.min(1, (depth + 2) / 4);
    const shade = .64 + .18 * front + .13 * Math.min(1, area / (scale * scale * .48));
    const [red, green, blue] = color.map(value => Math.round(value * shade));
    context.fillStyle = active
      ? `rgba(${red}, ${green}, ${blue}, ${.82 + completionGlow * .14})`
      : 'rgba(21, 50, 34, .31)';
    context.fill();
    context.strokeStyle = active
      ? `rgba(184, 255, 162, ${.24 + front * .24 + completionGlow * .22})`
      : 'rgba(116, 227, 152, .18)';
    context.stroke();
  }
  return projected;
}

function createDanceSprites(model) {
  return Array.from({ length: 8 }, (_, index) => {
    const sprite = document.createElement('canvas');
    sprite.width = 128;
    sprite.height = 96;
    const step = Math.sin(index / 8 * 2 * Math.PI);
    drawMesh(sprite.getContext('2d'), model, {
      centerX: 62, centerY: 52, scale: 30, yaw: .44 + step * .3, step, level: buildSteps,
    });
    return sprite;
  });
}

export function drawModelThumbnail(canvas, model, unlocked) {
  const context = canvas.getContext('2d');
  if (!context) return;
  context.clearRect(0, 0, canvas.width, canvas.height);
  drawMesh(context, model, {
    centerX: canvas.width / 2, centerY: canvas.height * .55, scale: canvas.width * .22,
    yaw: defaultYaw, level: unlocked ? buildSteps : 0,
  });
}

export function createMathWireframe(canvas, reducedMotion, { centered = false, interactive = false } = {}) {
  const context = canvas.getContext('2d');
  if (!context) return { show() {}, setModel() {} };

  let level = 0;
  let model;
  let dancers = 0;
  let joinStart;
  let pulse;
  let frame = 0;
  let rotationStart;
  let rotationDelay = 0;
  let hitUntil = 0;
  const orbit = interactive ? bindModelOrbit(canvas, reducedMotion, scheduleDraw) : null;

  function draw(now) {
    frame = 0;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (!model || !width || !height) return;

    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const pixelWidth = Math.round(width * ratio);
    const pixelHeight = Math.round(height * ratio);
    if (canvas.width !== pixelWidth) canvas.width = pixelWidth;
    if (canvas.height !== pixelHeight) canvas.height = pixelHeight;
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.clearRect(0, 0, width, height);

    const rotating = !reducedMotion.matches;
    rotationStart ??= now;
    if (pulse && (!rotating || now - pulse.start >= pulse.duration)) pulse = null;
    if (joinStart !== undefined && (!rotating || now - joinStart >= joinDuration)) joinStart = undefined;
    const time = pulse ? Math.max(0, (now - pulse.start) / pulse.duration) : 0;
    const energy = pulse ? 1 - time : 0;
    const completionGlow = pulse?.kind === 'complete' ? Math.sin(Math.PI * time) : 0;
    const hitRemaining = rotating ? Math.max(0, hitUntil - now) : 0;
    const settle = Math.min(1, hitRemaining / (hitDuration - 28));
    const hitScale = 1 + .22 * settle * settle * (2.7 * settle - 1.7);
    const scale = Math.min(width * (centered ? .255 : .196), height * (interactive ? .31 : .39)) * hitScale;
    const centerX = centered ? width / 2 : width - scale * 1.68;
    const centerY = height * .55 - (centered ? completionGlow * scale * .22 : 0);
    const rotationTime = now + hitRemaining - rotationDelay - rotationStart;
    const yaw = defaultYaw + (rotating ? (rotationTime % rotationDuration) / rotationDuration * 2 * Math.PI : 0);
    const view = orbit?.view(now, { yaw, pitch: defaultPitch });

    let incoming;
    if (dancers) {
      if (!danceFrames.has(model)) danceFrames.set(model, createDanceSprites(model));
      const danceSprites = danceFrames.get(model);
      const columns = Math.max(3, Math.floor(width / 65), Math.ceil(Math.sqrt(dancers) * 1.5));
      const cellWidth = width * .84 / columns;
      const rowHeight = height * (centered ? .34 : .28) / Math.max(2, Math.ceil(dancers / columns));
      const size = Math.min(cellWidth * .89, rowHeight * 1.65, 88);
      for (let index = dancers - 1; index >= 0; index--) {
        const row = Math.floor(index / columns);
        const x = width * .95 - (index % columns + .5) * cellWidth;
        const y = height * (centered ? .42 : .34) - (row + .5) * rowHeight;
        if (index === dancers - 1 && joinStart !== undefined) {
          incoming = { x, y, size };
          continue;
        }
        const phase = rotating ? ((now + index * 63) % 450) / 450 : 0;
        const bounce = Math.abs(Math.sin(phase * 2 * Math.PI));
        const sway = Math.sin(phase * 2 * Math.PI);
        context.save();
        context.translate(x, y - bounce * size * .25);
        context.rotate(sway * .24);
        context.globalAlpha = .84;
        context.drawImage(danceSprites[Math.floor(phase * danceSprites.length)], -size / 2, -size * .375, size, size * .75);
        context.restore();
      }
    }

    let projected;
    if (incoming) {
      const elapsed = Math.max(0, now - joinStart);
      const travel = Math.min(1, Math.max(0, (elapsed - hitDuration) / (joinDuration - hitDuration)));
      const slide = travel * travel * (3 - 2 * travel);
      if (travel > 0) {
        context.save();
        context.globalAlpha = Math.min(1, travel * 2);
        drawMesh(context, model, { centerX, centerY, scale, yaw, level });
        context.restore();
      }
      projected = drawMesh(context, model, {
        centerX: centerX + (incoming.x - centerX) * slide,
        centerY: centerY + (incoming.y - centerY) * slide - Math.sin(Math.PI * travel) * incoming.size * .47,
        scale: scale + (incoming.size * .25 - scale) * slide,
        yaw: yaw + (.44 - yaw) * slide,
        level: buildSteps,
        completionGlow,
      });
    } else {
      projected = drawMesh(context, model, {
        centerX, centerY, scale, yaw: view?.yaw ?? yaw, pitch: view?.pitch, level, completionGlow,
      });
    }

    if (rotating && (!view || view.moving)) scheduleDraw();
    if (!pulse) return;
    let largest;
    let hitFace;
    for (const face of projected) {
      if (!largest || face.area > largest.area) largest = face;
      if (face.part === pulse.part && (!hitFace || face.area > hitFace.area)) hitFace = face;
    }
    const outline = hitFace ?? largest;
    if (!outline) return;
    const { points } = outline;

    context.save();
    context.beginPath();
    context.moveTo(points[0].x, points[0].y);
    context.lineTo(points[1].x, points[1].y);
    if (pulse.kind === 'wrong') {
      context.strokeStyle = `rgba(255, 190, 104, ${energy})`;
      context.shadowColor = '#ffbe68';
    } else {
      for (const point of points.slice(2)) context.lineTo(point.x, point.y);
      context.closePath();
      const perimeter = points.reduce((total, point, index) => {
        const next = points[(index + 1) % points.length];
        return total + Math.hypot(next.x - point.x, next.y - point.y);
      }, 0);
      const trail = perimeter * .26;
      context.setLineDash([trail, perimeter]);
      context.lineDashOffset = trail - time * (perimeter + trail);
      context.strokeStyle = `rgba(209, 255, 169, ${.55 + energy * .45})`;
      context.shadowColor = '#87ff6e';
    }
    context.lineWidth = 2.5;
    context.lineCap = 'round';
    context.shadowBlur = 10 * ratio;
    context.stroke();
    context.restore();
  }

  function scheduleDraw() {
    if (!frame) frame = requestAnimationFrame(draw);
  }

  new ResizeObserver(scheduleDraw).observe(canvas);
  reducedMotion.addEventListener('change', () => {
    if (reducedMotion.matches) {
      rotationDelay = 0;
      hitUntil = 0;
    }
    scheduleDraw();
  });

  return {
    setModel(nextModel) {
      model = nextModel;
      rotationStart = undefined;
      orbit?.reset();
      scheduleDraw();
    },
    show(nextLevel, reaction, nextDancers = 0) {
      const joined = nextDancers > dancers;
      const advanced = nextLevel > level;
      const kind = reaction === 'correct' && (joined || (advanced && nextLevel === buildSteps))
        ? 'complete' : reaction;
      level = nextLevel;
      dancers = nextDancers;
      canvas.toggleAttribute('data-dancing', dancers > 0 && !centered);
      if (!level && !dancers && !reaction) {
        rotationStart = undefined;
        rotationDelay = 0;
        hitUntil = 0;
        joinStart = undefined;
      }
      if (kind && !reducedMotion.matches) {
        const now = performance.now();
        if (reaction === 'correct') {
          // Extend an active hold on rapid hits while preserving the current angle.
          rotationDelay += now + hitDuration - Math.max(now, hitUntil);
          hitUntil = now + hitDuration;
        }
        if (joined && !centered) joinStart = now;
        const part = advanced ? level - 1 : null;
        pulse = { kind, part, start: now, duration: kind === 'complete' ? 620 : 340 };
      } else {
        pulse = null;
      }
      scheduleDraw();
    },
  };
}
