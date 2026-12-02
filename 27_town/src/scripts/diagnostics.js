export function createDiagnostics(renderer) {
  const enabled = new URLSearchParams(location.search).get('debug') === '1';
  let output;
  const metrics = {readyMs: 0, fps: 0, calls: 0, triangles: 0, geometries: 0, textures: 0};
  if (enabled) {
    const styles=document.createElement('link'); styles.rel='stylesheet';
    styles.href=new URL('./dev.css',import.meta.url).href; document.head.append(styles);
    output = document.createElement('output');
    output.id = 'town-metrics';
    output.setAttribute('aria-label', '描画計測');
    document.body.append(output);
  }
  let start = performance.now(), frames = 0;
  return {
    enabled, metrics,
    frame(now) {
      if (!metrics.readyMs) metrics.readyMs = performance.now();
      frames++;
      if (now - start < 1000) return;
      Object.assign(metrics, {
        fps: frames * 1000 / (now - start), calls: renderer.info.render.calls,
        triangles: renderer.info.render.triangles, geometries: renderer.info.memory.geometries,
        textures: renderer.info.memory.textures
      });
      start = now; frames = 0;
      if (output) output.textContent = `READY ${metrics.readyMs.toFixed(0)} ms | FPS ${metrics.fps.toFixed(1)}\nDRAW ${metrics.calls} | TRI ${metrics.triangles}\nGEO ${metrics.geometries} | TEX ${metrics.textures}`;
    }
  };
}
