import { HEIGHT, stageNames } from './rules.js';

const dioramaSkies = [
  [114, 124, 87], [26, 36, 70], [44, 91, 113], [76, 62, 104], [49, 79, 70], [105, 58, 43], [128, 91, 107],
];
const twilight = [27, 42, 77];
const space = [10, 15, 35];
const images = new Map();

export function loadDioramaImage(stage, priority = 'auto') {
  return loadBackgroundImage(`${stageNames[stage].toLowerCase()}-diorama.webp`, priority);
}

export function loadBackgroundImage(file, priority = 'auto') {
  if (!images.has(file)) {
    const image = new Image();
    image.alt = '';
    image.fetchPriority = priority;
    image.src = new URL(`./${file}`, import.meta.url).href;
    images.set(file, image);
  } else if (priority === 'auto' && images.get(file).fetchPriority === 'low') {
    images.get(file).fetchPriority = priority;
  }
  return images.get(file);
}

function transition(ascent, start, end) {
  const progress = Math.max(0, Math.min(1, (ascent - start) / (end - start)));
  return progress * progress * (3 - 2 * progress);
}

function mix(from, to, fraction) {
  return from.map((channel, index) => Math.round(channel + (to[index] - channel) * fraction));
}

export function jumpBackdrop(stage, ascent, reducedMotion) {
  const sky = mix(mix(dioramaSkies[stage], twilight, transition(ascent, 140, 950)),
    space, transition(ascent, 820, 1740));
  return {
    sky: `rgb(${sky.join(', ')})`,
    upperOpacity: transition(ascent, 310, 1120),
    groundDrift: reducedMotion ? 0 : Math.min(ascent * .14 / HEIGHT, .34),
    upperDrift: reducedMotion ? .3 : transition(ascent, 520, 1720) * .375,
  };
}
