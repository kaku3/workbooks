import * as T from './three.module.min.js';

function mountArcadeRoom() {
  const canvas = document.createElement('canvas');
  canvas.className = 'arcade-room';
  canvas.setAttribute('aria-hidden', 'true');
  let renderer;
  try {
    renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'low-power' });
  } catch {
    return;
  }

  const scene = new T.Scene();
  scene.background = new T.Color(0x20243b);
  scene.fog = new T.FogExp2(0x20243b, .035);
  const camera = new T.PerspectiveCamera(57, 1, .1, 45);
  const geometry = new T.BoxGeometry(1, 1, 1);
  const materials = new Map();
  const unlit = new Map();
  function box(width, height, depth, color, x, y, z, parent = scene, glow = false) {
    const cache = glow ? unlit : materials;
    if (!cache.has(color)) {
      cache.set(color, glow ? new T.MeshBasicMaterial({ color }) : new T.MeshLambertMaterial({ color }));
    }
    const mesh = new T.Mesh(geometry, cache.get(color));
    mesh.scale.set(width, height, depth);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  }

  scene.add(new T.HemisphereLight(0xffe9e0, 0x5c6caf, 2.05));
  const light = new T.DirectionalLight(0xffd4aa, 1.5);
  light.position.set(-4, 8, 5);
  scene.add(light);

  box(18, 5.5, .3, 0x373655, 0, 2.75, -8.2);
  for (const side of [-1, 1]) {
    box(.3, 5.5, 21, 0x343750, side * 9, 2.75, 2);
    box(.08, .06, 20, 0x8adbd7, side * 8.8, 3.35, 2, scene, true);
  }
  box(18, .18, 21, 0x2a2c45, 0, 5.5, 2);
  box(18, .35, .08, 0x52526d, 0, 3.38, -8);
  box(18, .05, .09, 0xeba0ac, 0, 3.38, -7.94, scene, true);

  for (let row = 0; row < 10; row++) {
    for (let column = 0; column < 9; column++) {
      box(2, .16, 2, (row + column) % 2 ? 0x393b56 : 0x51536a, column * 2 - 8, -.08, row * 2 - 7);
    }
  }
  for (const z of [-5, -1, 3, 7]) {
    for (const x of [-4, 4]) {
      box(2.8, .14, .34, 0x23263b, x, 5.36, z);
      box(2.5, .06, .19, 0xffe6bf, x, 5.26, z, scene, true);
    }
  }

  // Original pixel patterns for the arcade monitors.
  const patterns = [
    ['  ##      ', ' ## ##    ', ' ## ##    ', '  ##     #', '     # #  ', '    ##### ', '     # #  '],
    ['###  ## ##', '  #       ', '# #### ## ', '#      #  ', ' ### # ###', '     #    ', '## ## ####'],
    ['    ##    ', '   ####   ', '   ####   ', '    ##    ', '    ##    ', '  ######  ', ' ######## '],
  ];
  function cabinet(x, z, rotation, color, trim, pattern) {
    const group = new T.Group();
    group.position.set(x, 0, z);
    group.rotation.y = rotation;
    scene.add(group);

    const panel = 0x2b2e45;
    box(1.38, .16, 1.18, panel, 0, .08, .06, group);
    box(1.26, 1.14, .98, color, 0, .73, 0, group);
    box(1.07, 1.56, .72, color, 0, 2.03, -.22, group);
    box(1.27, 1.09, .91, panel, 0, 1.99, -.12, group);
    for (const side of [-1, 1]) {
      box(.12, 1.58, .9, color, side * .59, 2.02, -.15, group);
      box(.035, 1.45, .045, trim, side * .64, 2.01, .31, group, true);
    }
    box(1.03, .75, .06, 0x161e37, 0, 2, .36, group, true);
    box(1.28, .33, .87, color, 0, 2.68, -.09, group);
    box(1.02, .15, .03, trim, 0, 2.69, .36, group, true);
    box(1.38, .17, .54, panel, 0, 1.34, .32, group);
    box(1.32, .045, .025, trim, 0, 1.34, .6, group, true);
    box(.03, .14, .03, 0xd8dbd3, -.4, 1.48, .41, group);
    box(.12, .095, .12, trim, -.4, 1.56, .41, group, true);
    for (const offset of [.12, .31]) {
      box(.12, .045, .12, trim, offset, 1.44, .42, group, true);
    }
    box(.25, .29, .04, panel, 0, .82, .51, group);
    box(.085, .02, .023, trim, 0, .87, .54, group, true);

    const screen = document.createElement('canvas');
    screen.width = 120;
    screen.height = 84;
    const ink = screen.getContext('2d');
    if (!ink) return group;
    ink.fillStyle = '#141e36';
    ink.fillRect(0, 0, 120, 84);
    ink.fillStyle = '#' + trim.toString(16);
    for (const [row, line] of patterns[pattern].entries()) {
      for (const [column, pixel] of [...line].entries()) {
        if (pixel === '#') ink.fillRect(15 + column * 9, 10 + row * 9, 7, 7);
      }
    }
    const map = new T.CanvasTexture(screen);
    map.colorSpace = T.SRGBColorSpace;
    map.magFilter = T.NearestFilter;
    const face = new T.Mesh(new T.PlaneGeometry(.94, .66), new T.MeshBasicMaterial({ map }));
    face.position.set(0, 2, .398);
    group.add(face);
    return group;
  }

  const coral = [0xae536e, 0xffb2c0, 0];
  const teal = [0x477c85, 0x9af2d8, 1];
  const amber = [0xb07f50, 0xffd496, 2];
  const math = cabinet(-5.8, 2.4, .65, ...teal);
  const zombie = cabinet(5.8, 2.4, -.65, ...coral);
  cabinet(-5.1, -.2, .52, ...coral);
  const tower = cabinet(5.1, -.2, -.52, ...amber);
  cabinet(-4.3, -2.8, .4, ...amber);
  cabinet(4.3, -2.8, -.4, ...teal);
  const jump = cabinet(-2.2, -6.3, .16, ...coral);
  const sheep = cabinet(0, -6.7, 0, ...teal);
  cabinet(2.2, -6.3, -.16, ...amber);

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const views = new Map([['math', [math, 1.4]], ['jump', [jump, 1.6]], ['tower', [tower, -1.4]], ['zombie', [zombie, -1.4]], ['sheep', [sheep, 1.4]]]);
  const selectedView = document.body.dataset.arcadeCabinet;
  const destination = new T.Vector3(), destinationLook = new T.Vector3(), look = new T.Vector3();
  let frame, travel, renderWidth, renderHeight;

  function cameraView(name, width, height) {
    const portrait = width < height;
    const view = views.get(name);
    if (view) {
      const [cabinet, offset] = view;
      cabinet.localToWorld(destination.set(offset * .55, 2.35, portrait ? 6 : 4.9));
      cabinet.localToWorld(destinationLook.set(offset * (portrait ? .52 : 1), 1.55, .3));
      return;
    }
    const scroll = reduced.matches ? 0 : Math.min(scrollY / height, 1);
    destination.set(0, 2.75, portrait ? 11 : 8.1);
    destinationLook.set(scroll * .56, (portrait ? -1.8 : 2.3) - scroll * .3, -6);
  }

  function draw(now) {
    frame = undefined;
    const { clientWidth: width, clientHeight: height } = canvas;
    if (!width || !height) return;
    if (width !== renderWidth || height !== renderHeight) {
      renderWidth = width; renderHeight = height;
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height, false);
    }
    cameraView(travel?.name ?? selectedView, width, height);
    const progress = travel && !reduced.matches ? T.MathUtils.clamp((now - travel.started) / 620, 0, 1) : 1;
    if (travel && progress < 1) {
      const ease = progress * progress * (3 - 2 * progress);
      camera.position.lerpVectors(travel.from, destination, ease);
      look.lerpVectors(travel.fromLook, destinationLook, ease);
    } else {
      camera.position.copy(destination);
      look.copy(destinationLook);
    }
    camera.lookAt(look);
    renderer.render(scene, camera);
    if (progress < 1) schedule();
    else if (travel && !travel.departing) {
      const selection = travel;
      selection.departing = true;
      requestAnimationFrame(() => { if (travel === selection) location.assign(selection.href); });
    }
  }
  function schedule() {
    frame ??= requestAnimationFrame(draw);
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  document.body.prepend(canvas);
  for (const link of document.querySelectorAll('.arcade-game-link[data-arcade-cabinet]')) {
    link.addEventListener('click', event => {
      const name = link.dataset.arcadeCabinet;
      if (event.defaultPrevented || event.button !== 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey ||
          (link.target && link.target !== '_self') || link.hasAttribute('download') || !views.get(name)?.[0] ||
          reduced.matches || !renderWidth || renderer.getContext().isContextLost()) return;
      event.preventDefault();
      travel = { name, href: link.href, started: performance.now(), from: camera.position.clone(), fromLook: look.clone() };
      schedule();
    });
  }
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    canvas.style.visibility = 'hidden';
    if (travel && !travel.departing) location.assign(travel.href);
  });
  canvas.addEventListener('webglcontextrestored', () => {
    canvas.style.visibility = '';
    schedule();
  });
  addEventListener('resize', schedule);
  addEventListener('scroll', () => { if (!selectedView && !reduced.matches) schedule(); }, { passive: true });
  addEventListener('pageshow', event => {
    if (event.persisted) { travel = undefined; schedule(); }
  });
  reduced.addEventListener('change', schedule);
  schedule();
}

mountArcadeRoom();
