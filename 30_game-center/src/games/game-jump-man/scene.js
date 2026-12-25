import { createStage, drawOutlinedPixels, drawPixels } from '../../common/stage.js';
import { drawJumpBackground } from './background.js';
import { drawHazards } from './hazard-art.js';
import { barrierWarning, cardEffect, hasCardPower } from './cards.js';
import { characterFrame, FRAME_WIDTH, FRAME_HEIGHT } from './character-art.js';
import { characterPalette } from './characters.js';
import { drawFigurine, loadFigurine } from './figurine.js';
import { drawBarrierFloor, drawPlatform } from './platform-art.js';
import { HEIGHT, START_SCROLL, WIDTH, hasFloorBarrier, jumpChargeHeight, jumpChargeLevel, stageNames } from './rules.js';

const spriteSize = 3;
const spriteHalfWidth = Math.floor(FRAME_WIDTH * spriteSize / 2);
const chargedPalette = { 1: '#ffe987', 2: '#fff0b6', 3: '#fcffcb', 4: '#d49835',
  5: '#ffbc40', 6: '#fff8d6', 7: '#745130' };
const chargeColors = ['#529b9c', '#abf9ff', '#e3fff5'];
const powerTrail = ['#264551', '#3e6976', '#66a7a1'];
const feverColors = ['#54e7ec', '#ffe28e', '#f396df'];
const feverTrail = ['#4f4d9e', '#3d99a8', '#b477b8'];

const dioramaImages = new Map();

function loadDioramaImage(stage) {
  if (!dioramaImages.has(stage)) {
    const image = new Image();
    image.alt = '';
    image.src = new URL(`./${stageNames[stage].toLowerCase()}-diorama.webp`, import.meta.url).href;
    dioramaImages.set(stage, image);
  }
  return dioramaImages.get(stage);
}

export function jumpPreview(canvas, onSceneryLoad) {
  const context = canvas.getContext('2d');
  const scenery = document.createElement('canvas');
  scenery.width = canvas.width = WIDTH;
  scenery.height = canvas.height = 176;
  const background = scenery.getContext('2d');
  if (!context || !background) return () => null;

  const ground = 136;
  let lastStage;
  const pendingImages = new WeakSet();
  const paint = context => (x, y, w, h, color) => {
    context.fillStyle = color;
    context.fillRect(x, y, w, h);
  };
  const land = paint(background);
  const sprite = paint(context);
  return (stage, character, time) => {
    if (stage !== lastStage) {
      const image = loadDioramaImage(stage);
      if (!image.complete && !pendingImages.has(image)) {
        pendingImages.add(image);
        image.addEventListener('load', () => {
          if (lastStage !== stage) return;
          lastStage = undefined;
          onSceneryLoad();
        }, { once: true });
      }
      if (image.naturalWidth) {
        background.drawImage(image, 0, image.naturalHeight * .39, image.naturalWidth,
          image.naturalWidth * ground / WIDTH, 0, 0, WIDTH, ground);
      } else {
        drawJumpBackground(land, land, { stage, ascent: 0, reducedMotion: true, height: ground });
      }
      drawPlatform(land, { x: 0, y: 0, w: WIDTH, h: canvas.height - ground }, ground, stage);
      lastStage = stage;
    }
    context.drawImage(scenery, 0, 0);
    const edge = 26;
    const lane = WIDTH - edge * 2;
    const figure = loadFigurine(character);
    if (!figure.complete && !pendingImages.has(figure)) {
      pendingImages.add(figure);
      figure.addEventListener('load', onSceneryLoad, { once: true });
    }
    const distance = figure.naturalWidth ? time * .042 : Math.floor(time * .042);
    const offset = distance % (lane * 2);
    const x = time ? edge + Math.min(offset, lane * 2 - offset) : WIDTH / 2;
    const direction = offset < lane ? 1 : -1;
    if (figure.naturalWidth) {
      drawFigurine(context, figure, { character, x, feet: ground, direction, phase: 'walk', distance, reduced: !time });
    } else {
      const pattern = characterFrame(character, 'walk', direction, distance);
      drawOutlinedPixels(sprite, pattern, x - spriteHalfWidth, ground - FRAME_HEIGHT * spriteSize - 1,
        spriteSize, characterPalette(character));
    }
    return { x, direction, walkDistance: distance };
  };
}

function drawFeverParticles(rect, travel) {
  for (let index = 0; index < 28; index++) {
    const x = (index * 73 + Math.floor(travel / 3)) % WIDTH;
    const y = HEIGHT - (index * 61 + travel * (1 + index % 3)) % HEIGHT;
    const color = feverColors[index % feverColors.length];
    if (index % 4 === 0) {
      rect(x - 4, y - 1, 9, 2, color);
      rect(x - 1, y - 4, 3, 8, color);
      rect(x - 1, y - 1, 3, 2, '#fffbdc');
    } else {
      rect(x, y, 2, 6 + index % 5 * 4, color);
      rect(x + 2, y - 5, 2, 4, color);
    }
  }
}

function drawTakeoff(rect, { x, y, strength, progress }, scroll, reducedMotion) {
  const age = reducedMotion ? 0 : progress;
  const floorY = Math.round(y + scroll);
  const spread = Math.round((12 + 32 * strength) * (.35 + .65 * age));
  const size = Math.max(1, Math.round((2 + 4 * strength) * (1 - .65 * age)));
  const lift = Math.round((8 + 18 * strength) * (.25 + .75 * age));
  for (const side of [-1, 1]) {
    rect(Math.round(x + side * spread) - size, floorY - size, 2 * size, size, '#afff82');
    rect(Math.round(x + side * spread * .72), floorY - lift, size, size, '#ffe29c');
    rect(Math.round(x + side * spread * .4), floorY - lift - size * 2, size, size, '#f7ffdc');
  }
}

function drawChargeArc(rect, x, y, radius, color) {
  const size = 2;
  for (let inset = 0; inset <= radius * Math.SQRT1_2; inset += size) {
    const reach = Math.round(Math.sqrt(radius ** 2 - inset ** 2));
    const upper = y - Math.round(reach * .72);
    const lower = y - Math.round(inset * .72);
    rect(x - inset, upper, size, size, color);
    rect(x + inset, upper, size, size, color);
    // Thinner, spaced pixels taper the tips and let the scene show through.
    const tip = inset < radius / 5 ? 1 : size;
    rect(x - reach, lower, tip, tip, color);
    rect(x + reach, lower, tip, tip, color);
  }
  const curl = Math.round(radius * .16);
  for (let tail = 2; tail <= curl; tail += 2) {
    const spread = Math.round(Math.sqrt(radius ** 2 - (tail / .72) ** 2));
    rect(x - spread + 1, y + tail, 1, 1, color);
    rect(x + spread, y + tail, 1, 1, color);
  }
}

function drawCharge(rect, game, x, level, reducedMotion) {
  const footY = Math.round(game.y + game.scroll);
  const y = footY - 2;
  const apexY = Math.round(footY - jumpChargeHeight(game));
  const markerY = Math.max(4, apexY);
  const markerX = Math.max(14, Math.min(WIDTH - 14, x));
  const markerColor = level === 1 ? '#ffe889' : '#abf9ff';
  rect(markerX - 13, markerY, 8, 2, markerColor);
  rect(markerX + 5, markerY, 8, 2, markerColor);
  rect(markerX - 1, markerY - 2, 2, 2, markerColor);
  if (apexY < markerY) rect(markerX - 3, markerY, 6, 2, markerColor);

  if (level === 1) {
    drawChargeArc(rect, x, y, 31, '#ffb943');
    drawChargeArc(rect, x, y, 24, '#ffe889');
    rect(x - 13, y, 26, 2, '#ffe889');
    return;
  }

  const travel = reducedMotion ? 0 : game.charge / 320;
  const outerRadius = reducedMotion ? 70 : 70 + level * 24;
  for (let ring = 0; ring < chargeColors.length; ring++) {
    const progress = (travel + ring / chargeColors.length) % 1;
    const radius = Math.round(10 + (outerRadius - 10) * (1 - progress));
    const color = chargeColors[Math.floor(progress * chargeColors.length)];
    drawChargeArc(rect, x, y, radius, color);
  }
}

function drawRollingFigure(rect, pattern, x, headY, palette, roll) {
  const angle = roll.direction * roll.progress * 2 * Math.PI;
  const horizontal = Math.cos(angle);
  const vertical = Math.sin(angle);
  const centerX = x + .5;
  const centerY = headY + FRAME_HEIGHT * spriteSize / 2;
  drawOutlinedPixels((px, py, w, h, fill) => {
    const offsetX = px + w / 2 - centerX;
    const offsetY = py + h / 2 - centerY;
    const rotatedX = centerX + offsetX * horizontal - offsetY * vertical;
    const rotatedY = centerY + offsetX * vertical + offsetY * horizontal;
    rect(Math.round(rotatedX) - (w + 1) / 2, Math.round(rotatedY) - (h + 1) / 2, w + 1, h + 1, fill);
  }, pattern, x - spriteHalfWidth, headY, spriteSize, palette);
}

function drawWallKick(rect, { side, y, progress }, scroll, reducedMotion) {
  const age = reducedMotion ? 0 : progress;
  const edge = side < 0 ? 0 : WIDTH;
  const centerY = Math.round(y + scroll);
  const reach = Math.round(15 + 23 * age);
  const spread = Math.round(8 + 13 * age);
  const size = Math.max(1, Math.round(4 - 3 * age));
  const tipX = edge - side * reach;
  const trailX = edge - side * Math.round(reach * .55);
  rect(tipX - size, centerY, size * 2, size, '#ffe29c');
  rect(trailX - 1, centerY - spread, size, size, '#abf9ff');
  rect(trailX - 1, centerY + spread, size, size, '#abf9ff');
  rect(side < 0 ? 0 : WIDTH - 2, centerY - size, 2, size * 2, '#f7ffdc');
}

function drawImpact(rect, x, y, blocked) {
  const edge = blocked ? '#83e8ff' : '#ff796b';
  const center = blocked ? '#e2fbff' : '#fff0a8';
  for (const side of [-1, 1]) {
    rect(x + side * 22 - 3, y - 1, 6, 3, edge);
    rect(x + side * 20 - 2, y - 1, 4, 2, center);
    for (const vertical of [-1, 1]) {
      rect(x + side * 15 - 2, y + vertical * 12, 4, 3, center);
      rect(x + side * 19 - 1, y + vertical * 16, 2, 2, edge);
    }
  }
}

export function jumpFramePosition(game, reducedMotion) {
  let dx = 0;
  let dy = 0;
  if (game.shake && !reducedMotion) {
    const { progress, strength } = game.shake;
    const amplitude = strength * (1 - progress);
    dx = Math.round(Math.sin(progress * 29) * amplitude);
    dy = Math.round(Math.cos(progress * 37) * amplitude);
  }
  const footY = game.y + game.scroll;
  const fallDistance = Math.max(64, HEIGHT - footY + FRAME_HEIGHT * spriteSize + 4);
  const fall = reducedMotion ? 0 : fallDistance * (game.defeatProgress ?? 0) ** 1.7;
  return {
    x: Math.round(game.x),
    headY: Math.round(footY + fall) - FRAME_HEIGHT * spriteSize - (game.phase === 'charge' ? -3 : 1),
    feet: footY + fall,
    dx,
    dy,
  };
}

export async function jumpScene(element, currentGame) {
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const backdrop = document.createElement('div');
  backdrop.className = 'jump-diorama-backdrop';
  backdrop.hidden = true;
  backdrop.setAttribute('aria-hidden', 'true');
  const figureLayer = document.createElement('canvas');
  figureLayer.className = 'jump-figure-layer';
  figureLayer.setAttribute('aria-hidden', 'true');
  figureLayer.hidden = true;
  const ratio = Math.min(devicePixelRatio || 1, 2);
  figureLayer.width = WIDTH * ratio;
  figureLayer.height = HEIGHT * ratio;
  const figureContext = figureLayer.getContext('2d');
  figureContext?.scale(ratio, ratio);
  let lastGame;
  let previousScroll = 0;
  const trail = [];
  const render = await createStage(element, WIDTH, HEIGHT, screenRect => {
    const game = currentGame();
    if (!game) return;
    if (game !== lastGame) {
      trail.length = 0;
      previousScroll = game.scroll;
      lastGame = game;
    }
    const reduced = reducedMotion.matches;
    const { x, headY, feet, dx, dy } = jumpFramePosition(game, reduced);
    const rect = dx || dy ? (x, y, w, h, fill) => screenRect(x + dx, y + dy, w, h, fill) : screenRect;
    const diorama = loadDioramaImage(game.stage);
    backdrop.hidden = !diorama.naturalWidth;
    if (!backdrop.hidden && !backdrop.contains(diorama)) backdrop.replaceChildren(diorama);
    drawJumpBackground(rect, screenRect, { stage: game.stage,
      ascent: Math.max(0, game.scroll - START_SCROLL), reducedMotion: reduced,
      paintDiorama: backdrop.hidden ? undefined : (sky, opacity, drift) => {
        backdrop.style.backgroundColor = sky;
        diorama.style.opacity = opacity;
        diorama.style.transform = `translateY(${drift * 100}%)`;
      },
    });
    const feverTime = cardEffect(game, 'barrier');
    const warningGlow = barrierWarning(feverTime, reduced);
    const feverTravel = reduced ? 0 : Math.round(feverTime * 118);
    if (feverTime && !reduced) drawFeverParticles(rect, feverTravel);
    const boost = game.powerFlash;
    const powered = boost > 0 || hasCardPower(game);
    const figure = figureContext && loadFigurine(game.character.id);
    const useFigure = Boolean(figure?.naturalWidth);
    figureLayer.hidden = !useFigure;
    if (useFigure) figureContext.clearRect(0, 0, WIDTH, HEIGHT);
    const scroll = game.scroll - previousScroll;
    if (powered && !feverTime && !reduced && (scroll > .1 || boost > 0)) {
      const length = Math.min(120, Math.round(12 + scroll * 9 + boost * 42));
      for (let index = 0; index < 13; index++) {
        const lineX = (index * 71 + 12) % WIDTH;
        const top = (Math.round(game.scroll * (1 + boost)) + index * 91) % HEIGHT;
        rect(lineX, top, index % 3 === 0 ? 2 : 1, length, boost ? '#376665' : '#294956');
        if (boost) rect(lineX, top + Math.round(length * .35), 1, Math.round(length * .45), '#61abad');
      }
    }
    previousScroll = game.scroll;
    const barrierRows = new Set();
    for (const platform of game.platforms) {
      const y = Math.round(platform.y + game.scroll);
      if (y > HEIGHT || y + platform.h < 0) continue;
      drawPlatform(rect, platform, y, game.stage);
      if (hasFloorBarrier(game, platform)) barrierRows.add(y);
    }
    for (const y of barrierRows) {
      drawBarrierFloor(rect, y);
      for (let x = -(feverTravel % 48); x < WIDTH; x += 48) {
        rect(x, y + 2, 14, 4, feverColors[1]);
        rect(x + 14, y + 2, 7, 4, feverColors[2]);
      }
      if (warningGlow) {
        rect(0, y, WIDTH, 2, '#fffbdc');
        rect(0, y + 6, WIDTH, 2, '#ffe28e');
      }
    }
    drawHazards(rect, game, HEIGHT, reduced);
    if (game.hitStop || game.defeatProgress !== null) {
      if (useFigure) {
        drawFigurine(figureContext, figure, {
          character: game.character.id,
          x: game.x + dx, feet: feet + dy, direction: game.direction,
          phase: game.hitStop?.phase ?? 'air', defeated: !game.hitStop, reduced,
        });
      } else {
        const body = characterFrame(game.character.id, game.hitStop?.phase ?? 'air', game.direction);
        if (!game.hitStop) body.reverse();
        drawOutlinedPixels(rect, body, x - spriteHalfWidth, headY, spriteSize, characterPalette(game.character.id));
      }
      if (game.hitStop) drawImpact(rect, x, headY + 15, game.hitStop.blocked);
      trail.length = 0;
      return;
    }
    if (game.takeoff) drawTakeoff(rect, game.takeoff, game.scroll, reduced);
    const charging = game.phase === 'charge';
    const chargeLevel = charging ? jumpChargeLevel(game) : 0;
    const fullCharge = chargeLevel === 1;
    if (charging) drawCharge(rect, game, x, chargeLevel, reduced);

    const roll = !reduced && game.roll?.progress ? game.roll : null;
    const direction = roll?.direction ?? game.direction;
    const walkDistance = game.phase === 'walk' && !reduced ? game.walkDistance : 0;
    const pattern = characterFrame(game.character.id, game.phase, direction, walkDistance);
    const tremble = fullCharge && !reduced ? Math.round(Math.sin(game.charge / 18) * 1.5) : 0;
    const palette = fullCharge ? chargedPalette : characterPalette(game.character.id);
    if ((boost || feverTime) && !fullCharge) {
      palette[1] = '#caffee';
      palette[3] = feverTime ? '#ffe9a5' : '#a3ffe2';
    }
    if (powered && !reduced) {
      trail.push({ x, feet: feet - game.scroll, worldY: headY - game.scroll });
      if (trail.length > 12) trail.shift();
      for (let index = 0; index < trail.length - 1; index += useFigure ? 4 : 2) {
        const echo = trail[index];
        if (useFigure) {
          drawFigurine(figureContext, figure, {
            character: game.character.id, x: echo.x + dx, feet: echo.feet + game.scroll + dy,
            direction, phase: game.phase, distance: walkDistance,
            opacity: .12 + .15 * index / trail.length,
          });
        } else {
          const color = (feverTime ? feverTrail : powerTrail)[Math.floor(index / 4)];
          drawPixels(rect, pattern, echo.x - spriteHalfWidth, Math.round(echo.worldY + game.scroll), spriteSize,
            { 1: color, 2: color, 3: color, 4: color, 5: color, 6: color, 7: color });
        }
      }
    } else trail.length = 0;
    if (useFigure) {
      drawFigurine(figureContext, figure, {
        character: game.character.id,
        x: game.x + dx, feet: feet + dy, direction, phase: game.phase,
        distance: walkDistance, velocity: game.velocity, landingAge: game.y < 0 ? game.landingAge : Infinity,
        chargeLevel, roll: roll?.progress, lit: Boolean(fullCharge || boost || feverTime), reduced,
      });
    } else if (roll) drawRollingFigure(rect, pattern, x, headY, palette, roll);
    else drawOutlinedPixels(rect, pattern, x - spriteHalfWidth + tremble, headY, spriteSize, palette);
    if (game.hazardGrace > 0) {
      const color = '#fff1ac';
      rect(x - 15, headY + 7, 2, 15, color);
      rect(x + 13, headY + 7, 2, 15, color);
    }
    if (game.wallKick) drawWallKick(rect, game.wallKick, game.scroll, reduced);
  }, { transparent: true });
  element.prepend(backdrop);
  if (figureContext) element.append(figureLayer);
  return render;
}
