// Both arcade games draw in top-left logical pixel coordinates.
export async function createStage(container, width, height, draw, { transparent = false } = {}) {
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  const ratio = Math.min(devicePixelRatio || 1, 2);
  let render;
  try {
    const T = await import('./three.module.min.js');
    const renderer = new T.WebGLRenderer({ canvas, antialias: false, alpha: transparent });
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
    const camera = new T.OrthographicCamera(0, width, 0, height, -5, 5);
    const scene = new T.Scene();
    const geometry = new T.PlaneGeometry(1, 1);
    const material = new T.MeshBasicMaterial({ side: T.DoubleSide, depthTest: false });
    const batch = new T.InstancedMesh(geometry, material, 4096);
    batch.frustumCulled = false;
    batch.instanceMatrix.setUsage(T.DynamicDrawUsage);
    scene.add(batch);
    const transform = new T.Object3D();
    const color = new T.Color();
    render = () => {
      batch.count = 0;
      draw((x, y, w, h, fill) => {
        const index = batch.count++;
        transform.position.set(x + w / 2, y + h / 2, 0);
        transform.scale.set(w, h, 1);
        transform.updateMatrix();
        batch.setMatrixAt(index, transform.matrix);
        batch.setColorAt(index, color.set(fill));
      });
      batch.instanceMatrix.needsUpdate = true;
      if (batch.instanceColor) batch.instanceColor.needsUpdate = true;
      renderer.render(scene, camera);
    };
    container.replaceChildren(canvas);
    container.dataset.renderer = 'three';
  } catch {
    const fallback = document.createElement('canvas');
    fallback.setAttribute('aria-hidden', 'true');
    fallback.width = width * ratio;
    fallback.height = height * ratio;
    const context = fallback.getContext('2d');
    if (!context) throw new Error('Canvas is unavailable');
    context.scale(ratio, ratio);
    render = () => {
      if (transparent) context.clearRect(0, 0, width, height);
      draw((x, y, w, h, fill) => {
        context.fillStyle = fill;
        context.fillRect(x, y, w, h);
      });
    };
    container.replaceChildren(fallback);
    container.dataset.renderer = 'canvas';
  }
  render();
  return render;
}

export function drawPixels(rect, pattern, x, y, size, palette) {
  pattern.forEach((line, row) => {
    [...line].forEach((pixel, column) => {
      if (palette[pixel]) rect(x + column * size, y + row * size, size, size, palette[pixel]);
    });
  });
}

export function drawOutlinedPixels(rect, pattern, x, y, size, palette, rim = '#d7e8ff', width = 1) {
  for (const [padding, color] of [[width + 1, '#130f24'], [width, rim]]) {
    drawPixels((px, py, w, h) => {
      rect(px - padding, py - padding, w + padding * 2, h + padding * 2, color);
    }, pattern, x, y, size, palette);
  }
  drawPixels(rect, pattern, x, y, size, palette);
}
