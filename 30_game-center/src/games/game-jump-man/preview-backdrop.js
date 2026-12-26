import { loadDioramaImage } from './background.js';
import { stageNames, WIDTH } from './rules.js';

const fadeTime = 270;

// Horizontal image samples average into a motion blur without blurring the sprite or HUD.
function drawBlur(context, image, alpha, spread, shift) {
  const overscan = spread + Math.abs(shift);
  const offsets = [0, -spread, spread, -spread / 2, spread / 2];
  for (const [index, offset] of offsets.entries()) {
    context.globalAlpha = alpha / (offsets.length - (offsets.length - 1 - index) * alpha);
    context.drawImage(image, shift + offset - overscan, 0, WIDTH + overscan * 2, image.height);
  }
  context.globalAlpha = 1;
}

export function createPreviewBackdrop(height, paintScene, onSceneryLoad) {
  const surfaces = Array.from({ length: 3 }, () => {
    const canvas = document.createElement('canvas');
    canvas.width = WIDTH;
    canvas.height = height;
    return canvas;
  });
  const [outgoing, incoming, visible] = surfaces;
  const [previousContext, nextContext, context] = surfaces.map(canvas => canvas.getContext('2d'));
  if (!previousContext || !nextContext || !context) return null;

  let requestedStage;
  let paintedStage;
  let paintedImage;
  let startedAt = null;
  let direction = 1;
  const pending = new WeakSet();
  return (stage, time, reducedMotion) => {
    const image = loadDioramaImage(stage);
    if (stage !== requestedStage) {
      requestedStage = stage;
      if (stage > 0) loadDioramaImage(stage - 1, 'low');
      if (stage + 1 < stageNames.length) loadDioramaImage(stage + 1, 'low');
    }
    if (!image.complete && !pending.has(image)) {
      pending.add(image);
      const ready = () => { if (requestedStage === stage) onSceneryLoad(); };
      image.addEventListener('load', ready, { once: true });
      image.addEventListener('error', ready, { once: true });
    }

    const art = image.complete && image.naturalWidth ? image : null;
    if (paintedStage === undefined || (image.complete && (paintedStage !== stage || paintedImage !== art))) {
      const switching = paintedStage !== undefined;
      if (switching) previousContext.drawImage(visible, 0, 0);
      direction = Math.sign(stage - paintedStage) || 1;
      paintedStage = stage;
      paintedImage = art;
      paintScene(nextContext, stage, art);
      startedAt = switching && !reducedMotion ? time : null;
    }

    const progress = startedAt === null || reducedMotion ? 1 : Math.max(0, Math.min(1, (time - startedAt) / fadeTime));
    if (progress === 1) {
      startedAt = null;
      context.drawImage(incoming, 0, 0);
    } else if (progress === 0) {
      context.drawImage(outgoing, 0, 0);
    } else {
      const blend = progress * progress * (3 - 2 * progress);
      const spread = 7 * Math.sin(Math.PI * progress);
      drawBlur(context, outgoing, 1, spread, -4 * direction * blend);
      drawBlur(context, incoming, blend, spread, 4 * direction * (1 - blend));
    }
    return visible;
  };
}
