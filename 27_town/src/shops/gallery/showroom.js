export async function mountShowroom(host) {
  const T = await import('https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js');
  const scene = new T.Scene();
  scene.background = new T.Color(0xc4cec0);
  scene.fog = new T.Fog(0xc4cec0, 23, 46);
  const camera = new T.PerspectiveCamera(54, 1, .1, 55);
  camera.position.set(0, 2.6, 6.5);
  const renderer = new T.WebGLRenderer({antialias: true, powerPreference: 'low-power'});
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  host.append(renderer.domElement);

  const materials = new Map();
  function mesh(geometry, color, x, y, z) {
    if (!materials.has(color)) materials.set(color, new T.MeshStandardMaterial({color, roughness: .95, flatShading: true}));
    const object = new T.Mesh(geometry, materials.get(color));
    object.position.set(x, y, z);
    scene.add(object);
    return object;
  }
  const box = (w, h, d, color, x, y, z) => mesh(new T.BoxGeometry(w, h, d), color, x, y, z);
  const cylinder = (top, bottom, h, color, x, y, z) => mesh(new T.CylinderGeometry(top, bottom, h, 10), color, x, y, z);
  const sage = 0x899b88;
  const wood = 0xaa8d6f;
  const ink = 0x617367;
  const paper = 0xe5e3d4;

  scene.add(new T.HemisphereLight(0xfff8e9, 0x788b76, 2.1));
  const windowLight = new T.DirectionalLight(0xffe6bd, 2.3);
  windowLight.position.set(-7, 8, 4);
  scene.add(windowLight);

  // The camera is inside the room, with the same eye-level perspective as the town atelier.
  box(41, .2, 19, wood, 0, -.12, -.6);
  for (let i = 0; i < 50; i++) {
    box(.8, .02, 18.9, [0xc4b194, 0xc0ac8c, 0xc9b69b][i % 3], (i - 24.5) * .82, -.01, -.6);
  }
  box(41, 5.8, .22, paper, 0, 2.8, -9.2);
  box(.22, 5.8, 19, 0xb1bfac, -20.4, 2.8, 0);
  box(.22, 5.8, 19, 0xcbd4c3, 20.4, 2.8, 0);
  box(41, .16, 19, 0xefebde, 0, 5.76, -.6);
  box(41, .22, .16, ink, 0, .11, -9.02);
  box(41, .15, .22, sage, 0, 1.05, -9.01);
  box(41, 1, .035, 0xcbd5c2, 0, .55, -9.1);

  for (const z of [-7.6, -3.6, .4, 4.4]) box(41, .17, .23, wood, 0, 5.59, z);
  box(35, .11, .1, ink, 0, 5.19, -6.6);
  for (let x = -16; x <= 16; x += 3.2) {
    cylinder(.075, .075, .28, ink, x, 5.06, -6.6);
    cylinder(.13, .25, .24, sage, x, 4.88, -6.6);
    cylinder(.17, .17, .026, 0xffe6aa, x, 4.75, -6.6);
  }

  for (const x of [-15, 15]) {
    box(3.9, 3.25, .14, sage, x, 3.1, -9.02);
    box(3.56, 2.92, .06, 0xbdd1c8, x, 3.1, -8.92);
    for (const offset of [-.86, .86]) box(1.62, 1.35, .02, 0xd5e2d3, x + offset, 3.83, -8.88);
    box(.08, 2.95, .06, paper, x, 3.1, -8.84);
    box(3.58, .08, .06, paper, x, 3.1, -8.84);
    box(4, .15, .52, 0xe9dcc2, x, 1.55, -8.82);
  }

  function plant(x, z, height) {
    cylinder(.34, .24, .45, 0xb98a6c, x, .225, z);
    cylinder(.33, .33, .06, 0x9d775e, x, .45, z);
    cylinder(.028, .035, height * .7, ink, x, height * .45, z);
    for (const [dx, dy, dz, size] of [[-.25, .65, 0, .3], [.24, .78, .12, .35], [0, .97, -.1, .33], [.17, .55, -.2, .26]]) {
      mesh(new T.DodecahedronGeometry(size, 0), dx < 0 ? 0x6b866b : 0x819b78, x + dx, height * dy, z + dz).scale.y = .73;
    }
  }
  plant(-4.9, -5.4, 1.9);
  plant(6.8, -6.4, 1.6);
  plant(17, -5.7, 2.2);

  // Low bench in the main bay and paper shelves in the archive bay.
  box(3.65, .13, .72, wood, .3, .54, -6.8);
  for (const x of [-1.22, 1.82]) box(.14, .53, .61, ink, x, .265, -6.8);
  box(3.7, 2.48, .62, sage, 10, 1.24, -8.68);
  for (const y of [.36, 1.02, 1.74, 2.45]) box(3.83, .11, .78, wood, 10, y, -8.38);
  for (const y of [.64, 1.3, 2.02]) {
    for (let i = 0; i < 9; i++) {
      box(.21, .43 + (i % 3) * .06, .55, [0xbbab87, 0xb0c0ad, 0xd4cbb9][i % 3], 8.45 + i * .38, y, -8.3);
    }
  }

  // Drawing desk in the left bay, with a paper tray, a lamp and a dot study.
  const deskX = -8.2;
  const deskZ = -4.9;
  box(3.8, .15, 1.7, wood, deskX, .97, deskZ);
  for (const dx of [-1.65, 1.65]) {
    for (const dz of [-.65, .65]) box(.12, .9, .12, ink, deskX + dx, .45, deskZ + dz);
  }
  box(1.4, .035, 1, 0x738f80, deskX + .3, 1.066, deskZ + .24);
  box(1.06, .022, .72, 0xf7f0d9, deskX + .3, 1.093, deskZ + .24);
  box(.82, .74, .09, 0x6d8271, deskX + .4, 1.55, deskZ - .63);
  box(.73, .65, .026, 0xf7f0d9, deskX + .4, 1.55, deskZ - .57);
  const study = ['00100', '01110', '11211', '01110', '00100'];
  for (const [row, line] of study.entries()) {
    for (const [column, cell] of [...line].entries()) {
      if (cell !== '0') box(.091, .091, .02, cell === '1' ? 0x789989 : 0xe1b969,
        deskX + .4 + (column - 2) * .091, 1.55 - (row - 2) * .091, deskZ - .545);
    }
  }
  cylinder(.2, .23, .07, sage, deskX - 1.28, 1.09, deskZ - .36);
  cylinder(.037, .037, .69, ink, deskX - 1.28, 1.43, deskZ - .36);
  cylinder(.14, .36, .26, sage, deskX - 1.28, 1.86, deskZ - .36);
  cylinder(.25, .25, .026, 0xffe3a8, deskX - 1.28, 1.73, deskZ - .36);
  const taskLight = new T.PointLight(0xffd59a, .62, 2.4);
  taskLight.position.set(deskX - 1.28, 1.68, deskZ - .36);
  scene.add(taskLight);
  cylinder(.19, .15, .31, 0xc1c9b4, deskX + 1.4, 1.2, deskZ - .28);
  for (const [index, pencil] of [0xb17b68, 0xc1a96f, 0x738c78].entries()) {
    cylinder(.021, .021, .5, pencil, deskX + 1.31 + index * .09, 1.48, deskZ - .28).rotation.z = (index - 1) * .17;
  }
  const stoolZ = deskZ + 1.46;
  cylinder(.49, .46, .13, sage, deskX, .51, stoolZ);
  cylinder(.063, .075, .44, ink, deskX, .23, stoolZ);
  cylinder(.36, .36, .07, ink, deskX, .055, stoolZ);

  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const galleryPosition = camera.position.clone();
  const deskPosition = new T.Vector3(deskX, 1.58, stoolZ);
  const deskLook = deskPosition.clone().setZ(deskZ);
  const look = new T.Vector3(-1.9, 2.17, -5.35);
  let frame = 0;
  let journey;

  function draw(now) {
    frame = 0;
    if (!host.clientWidth || !host.clientHeight) return;
    let arrived;
    if (journey) {
      const progress = reducedMotion.matches ? 1 : Math.max(0, Math.min(1, (now - journey.started) / journey.duration));
      if (progress === 1) {
        camera.position.copy(journey.to);
        look.copy(journey.lookTo);
        arrived = journey.finish;
        journey = undefined;
      } else {
        const eased = progress * progress * (3 - 2 * progress);
        camera.position.lerpVectors(journey.from, journey.to, eased);
        look.lerpVectors(journey.lookFrom, journey.lookTo, eased);
      }
    }
    camera.lookAt(look);
    renderer.render(scene, camera);
    arrived?.();
    if (journey) schedule();
  }

  function schedule() {
    if (!frame) frame = requestAnimationFrame(draw);
  }

  function resize() {
    const {clientWidth: width, clientHeight: height} = host;
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.fov = width < 500 ? 61 : 54;
    camera.updateProjectionMatrix();
    schedule();
  }

  new ResizeObserver(resize).observe(host);
  return (view, position, transition = false) => {
    const drawing = view === 'desk';
    const yaw = view === 'archive' ? .58 : reducedMotion.matches ? -.16 : -.16 + position * .43;
    const targetPosition = drawing ? deskPosition : galleryPosition;
    const targetLook = drawing ? deskLook :
      new T.Vector3(Math.sin(yaw) * 12, 2.17, galleryPosition.z - Math.cos(yaw) * 12);
    journey?.finish();
    journey = undefined;
    if (!transition || reducedMotion.matches) {
      camera.position.copy(targetPosition);
      look.copy(targetLook);
      schedule();
      return Promise.resolve();
    }
    return new Promise(finish => {
      journey = {
        from: camera.position.clone(),
        to: targetPosition,
        lookFrom: look.clone(),
        lookTo: targetLook,
        started: performance.now(),
        duration: drawing ? 620 : 480,
        finish,
      };
      schedule();
    });
  };
}
