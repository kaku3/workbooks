const frameWidth = 96;
const frameHeight = 112;
const figureHeight = 40;
const stride = 32;
const rimLight = 'drop-shadow(0 -1px 0 #ffe3adad) drop-shadow(0 1px 1px #191522d9)';
const images = new Map();

export function loadFigurine(character) {
  const file = character === 0 ? 'fork-figurine.webp' : 'character-figurines.webp';
  if (!images.has(file)) {
    const image = new Image();
    image.src = new URL(`./${file}`, import.meta.url).href;
    images.set(file, image);
  }
  return images.get(file);
}

export function drawFigurine(context, image, {
  character, x, feet, direction, phase, distance = 0, velocity = 0, landingAge = Infinity, chargeLevel = 0,
  roll = 0, defeated = false, lit = false, reduced = false, height = figureHeight, opacity = 1,
}) {
  const fork = character === 0;
  const moving = phase === 'walk' && !reduced;
  const step = moving ? distance % stride / stride : 0;
  const angle = step * 2 * Math.PI;
  const stridePose = phase === 'air' || (moving && Math.abs(Math.sin(angle)) > .56);
  const frame = fork
    ? phase === 'air' ? 8 : phase === 'charge' ? 7 : moving ? 1 + Math.floor(step * 6) : 0
    : (character - 1) * 2 + Number(stridePose);
  const columns = fork ? 3 : 8;
  const grounded = !defeated && phase !== 'air';
  let lean = 0;
  let squash = !fork && phase === 'charge' ? .12 + .12 * chargeLevel : 0;
  if (!reduced) {
    if (defeated) lean = Math.PI;
    else if (roll) lean = roll * 2 * Math.PI * direction;
    else if (phase === 'air') {
      lean = .1 * Math.tanh(velocity / 190) * direction;
      squash = -.08 * Math.tanh(Math.max(0, velocity) / 190);
    } else if (moving) {
      lean = (fork ? .065 : .095) * Math.sin(angle) * direction;
      squash = .12 * Math.exp(-landingAge / .075) + (fork ? .025 : .042) * Math.cos(angle * 2);
    } else if (phase === 'charge' && !fork) {
      lean = .08 * direction;
    }
  }

  context.save();
  if (opacity < 1) context.globalAlpha = opacity;
  if (grounded && opacity === 1) {
    context.fillStyle = '#2017137a';
    context.beginPath();
    context.ellipse(x + 1, feet + .35, 9, 1.65, 0, 0, Math.PI * 2);
    context.fill();
  }
  context.translate(x, feet - 1);
  if (roll || defeated) {
    context.translate(0, -height * .46);
    context.rotate(lean);
    context.translate(0, height * .46);
  } else context.rotate(lean);
  context.scale(direction * (1 + squash * .6), 1 - squash);
  if (opacity === 1) {
    context.filter = `${lit ? 'brightness(1.32) saturate(1.18)' : 'brightness(1.18) saturate(1.14)'} ${rimLight}`;
  }
  const width = height * frameWidth / frameHeight;
  context.drawImage(image, frame % columns * frameWidth, Math.floor(frame / columns) * frameHeight, frameWidth, frameHeight,
    -width / 2, -height, width, height);
  context.restore();
}
