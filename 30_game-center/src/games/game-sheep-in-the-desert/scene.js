import { animalPose, animalView, attachedPartScale, attachmentPoint, desertObjects, fittedSocket, giraffeBody, HEIGHT, legHips, legLength, neckSocket, restoredNeckLength, sandHorizon, temple, WIDTH } from './rules.js';

const elephantOutline = [
  -58, -7, -56, 18, -47, 31, -30, 35, -5, 36, 15, 34, 25, 27,
  32, 16, 29, -5, 24, -15, 13, -19, -8, -20, -34, -19, -50, -15,
];
const elephantCanvasOutline = elephantOutline.map((coordinate, index) => index % 2 ? -coordinate : coordinate);
const animalShadowWidth = { sheep: 33, giraffe: 43, elephant: 52 };
const desertThresholds = Object.fromEntries(desertObjects.map(({ id, threshold }) => [id, threshold]));
const dustColors = ['#bd875d', '#e4b984', '#f9d6a4'];
const dustOutline = [-1, .23, -.76, -.35, -.23, -.68, .57, -.44, 1, .19, .43, .48];

function dustPuff({ x, y, age, duration, direction, scale }, index) {
  const t = age / duration;
  return {
    x: x - direction * scale * (t * 38 + index * (9 + t * 9)),
    y: y - scale * (t * 20 + index * (4 + t * 6)),
    radius: scale * (12 + t * 23) * (1 - index * .16),
    opacity: (1 - t) ** 1.15 * (.64 + index * .1),
  };
}

const terrain = [
  ['#98bdb0', [0, 0, 720, 0, 720, 207, 0, 207]],
  ['#afc7b6', [0, 45, 720, 116, 720, 0, 0, 0]],
  ['#cfdbbc', [0, 117, 212, 113, 720, 145, 720, 196, 0, 178]],
  ['#b88c80', [0, 175, 0, 131, 52, 105, 110, 122, 175, 156, 248, 150, 318, 91, 355, 100, 438, 149, 527, 144, 613, 97, 648, 108, 702, 133, 720, 127, 720, 205]],
  ['#dbac90', [280, 130, 318, 91, 355, 100, 388, 119, 337, 126, 330, 157]],
  ['#997b79', [526, 144, 613, 97, 592, 136, 645, 164, 720, 175, 720, 205]],
  ['#d4a170', [...sandHorizon, WIDTH, HEIGHT, 0, HEIGHT]],
  ['#e8bb83', [0, 215, 134, 164, 237, 198, 384, 165, 521, 189, 720, 182, 720, 480, 0, 480]],
  ['#c98f62', [0, 216, 141, 195, 239, 198, 189, 230, 48, 255, 0, 249]],
  ['#f0cb91', [0, 274, 125, 242, 277, 225, 441, 228, 566, 200, 720, 207, 720, 480, 0, 480]],
  ['#e7b581', [290, 260, 492, 237, 720, 232, 720, 304, 599, 296, 482, 314]],
  ['#dca675', [0, 324, 147, 306, 282, 369, 365, 396, 203, 407, 0, 390]],
  ['#efc588', [0, 355, 92, 338, 205, 373, 375, 384, 568, 336, 720, 381, 720, 480, 0, 480]],
  ['#d99868', [0, 427, 193, 394, 319, 422, 499, 427, 720, 385, 720, 480, 0, 480]],
  ['#e6af76', [0, 450, 170, 434, 302, 453, 540, 425, 720, 449, 720, 480, 0, 480]],
];

const stones = [[42, 173, 21], [90, 154, 12], [537, 158, 37], [563, 166, 14], [646, 178, 11], [23, 379, 48], [56, 412, 23], [660, 411, 72], [604, 438, 22], [702, 458, 34]];
const ornamentArtwork = {
  door: { x: 146, y: 176, scale: .78, facets: [
    ['#906450', [25, 62, 27, 20, 62, 11, 70, 17, 68, 64]],
    ['#c2845d', [31, 59, 34, 23, 61, 16, 61, 60]],
    ['#f3ca82', [52, 44, 55, 41, 58, 43, 57, 47, 53, 47]],
    ['#e2b17c', [15, 63, 41, 52, 69, 58, 79, 66, 38, 68]],
  ] },
  floatingRock: { x: 588, y: 166, scale: .65, facets: [
    ['#aa7b5c', [21, 64, 40, 59, 67, 60, 78, 64, 58, 67, 34, 67]],
    ['#825a57', [17, 27, 31, 12, 64, 10, 81, 24, 63, 44, 39, 51, 25, 41]],
    ['#c69176', [17, 27, 31, 12, 64, 10, 81, 24, 57, 29, 36, 36]],
    ['#a4756b', [36, 36, 57, 29, 63, 44, 39, 51]],
  ] },
  chair: { x: 31, y: 171, scale: .96, facets: [
    ['#76564b', [26, 41, 35, 40, 31, 65, 25, 65]],
    ['#76564b', [60, 42, 66, 39, 68, 64, 61, 66]],
    ['#985f53', [25, 41, 27, 11, 52, 6, 56, 34, 71, 37, 68, 46, 38, 51]],
    ['#cf8c6e', [30, 16, 49, 12, 52, 34, 32, 38]],
    ['#eda57c', [25, 41, 56, 34, 71, 37, 42, 45]],
  ] },
  moon: { x: 538, y: 153, scale: .87, facets: [
    ['#7d6e64', [29, 64, 33, 57, 68, 57, 73, 63]],
    ['#5f7773', [53, 59, 28, 45, 23, 27, 33, 13, 57, 5, 45, 24, 49, 39, 62, 45, 78, 43, 68, 55]],
    ['#8eb3a6', [33, 13, 57, 5, 45, 24, 49, 39, 62, 45, 78, 43, 63, 51, 46, 46, 33, 34]],
  ] },
};
const launcher = { barrel: '#246864', light: '#80b8a3', trim: '#efad69', dark: '#353e3b', metal: '#f4d69b' };
const hornOutline = [4, -4, 7, 3, 2, 13, -8, 19, -20, 17, -27, 10, -28, -1, -22, -9, -12, -11, -5, -6, -3, 1, -7, 6, -12, 6, -15, 2, -12, -1, -8, 0, -11, -4, -17, -5, -22, 0, -21, 6, -15, 10, -8, 10, -3, 5, -3, -1];
const hornFacets = [
  ['#fff0bd', [5, 3, 1, 12, -8, 18, -17, 16, -13, 12, -7, 12, -2, 8, 1, 4, 2, -2]],
  ['#c08349', [-27, 1, -23, 6, -20, 5, -22, 0, -17, -5, -12, -6, -9, -3, -7, -5, -12, -9, -21, -8]],
  ['#a7673e', [-17, 16, -14, 17, -9, 12, -13, 12]],
  ['#b87b46', [-4, 14, -1, 13, 1, 9, -1, 8]],
];

function drawPolygon(context, color, vertices) {
  context.fillStyle = color;
  context.beginPath();
  context.moveTo(vertices[0], vertices[1]);
  for (let index = 2; index < vertices.length; index += 2) context.lineTo(vertices[index], vertices[index + 1]);
  context.closePath();
  context.fill();
}

export async function createScene(container) {
  try {
    const T = await import('../../common/three.module.min.js');
    const canvas = document.createElement('canvas');
    const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'low-power' });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(WIDTH, HEIGHT, false);
    const render = makeThreeScene(T, renderer);
    canvas.setAttribute('aria-hidden', 'true');
    container.replaceChildren(canvas);
    container.dataset.renderer = 'three';
    let currentRender = render;
    canvas.addEventListener('webglcontextlost', () => {
      currentRender = createFallback(container);
      renderer.dispose();
    }, { once: true });
    return {
      draw: frame => currentRender.draw(frame),
      sampleTarget: (target, reduced) => currentRender.sampleTarget(target, reduced),
    };
  } catch {
    return createFallback(container);
  }
}

function makeThreeScene(T, renderer) {
  const scene = new T.Scene();
  scene.background = new T.Color('#98bdb0');
  const camera = new T.OrthographicCamera(-WIDTH / 2, WIDTH / 2, HEIGHT / 2, -HEIGHT / 2, 1, 1400);
  camera.position.z = 750;
  scene.add(new T.HemisphereLight('#fff1d2', '#b78e81', 2.15));
  const sun = new T.DirectionalLight('#ffe2b2', 1.75);
  sun.position.set(-170, 280, 250);
  scene.add(sun);

  const sphere = new T.IcosahedronGeometry(1, 0);
  const rounded = new T.IcosahedronGeometry(1, 1);
  const box = new T.BoxGeometry(1, 1, 1);
  const cone = new T.ConeGeometry(1, 1, 6);
  const cylinder = new T.CylinderGeometry(1, 1, 1, 6);
  const disc = new T.CircleGeometry(1, 18);
  const materials = new Map();

  function mesh(parent, geometry, color, x, y, z, sx, sy, sz, flat = false) {
    const key = `${String(color)}/${flat}`;
    if (!materials.has(key)) materials.set(key, flat
      ? new T.MeshBasicMaterial({ color, side: T.DoubleSide })
      : new T.MeshLambertMaterial({ color, flatShading: true }));
    const object = new T.Mesh(geometry, materials.get(key));
    object.position.set(x, y, z);
    object.scale.set(sx, sy, sz);
    parent.add(object);
    return object;
  }

  function place(object, x, y, z = 0) {
    object.position.set(x - WIDTH / 2, HEIGHT / 2 - y, z);
  }

  for (const [index, [color, vertices]] of terrain.entries()) {
    const shape = new T.Shape();
    for (let i = 0; i < vertices.length; i += 2) {
      const x = vertices[i] - WIDTH / 2;
      const y = HEIGHT / 2 - vertices[i + 1];
      if (i === 0) shape.moveTo(x, y);
      else shape.lineTo(x, y);
    }
    mesh(scene, new T.ShapeGeometry(shape), color, 0, 0, -170 + index, 1, 1, 1, true);
  }
  const sunShape = mesh(scene, disc, '#ffdf9f', 0, 0, 0, 42, 42, 1, true);
  place(sunShape, 563, 71, -165.5);
  const grain = [[60, 261], [168, 224], [277, 248], [374, 207], [469, 287], [592, 248], [612, 349], [307, 332], [221, 449], [425, 375], [602, 390], [200, 345], [100, 450]];
  for (const [x, y] of grain) {
    for (let index = 0; index < 3; index++) {
      const fleck = mesh(scene, box, '#c78e62', 0, 0, 0, 9 - index * 2, 1, 1, true);
      place(fleck, x + index * 11, y + index * 3, -148);
      fleck.rotation.z = .15;
    }
  }
  for (const [x, y, size] of stones) {
    const rock = mesh(scene, sphere, y > 350 ? '#98634e' : '#aa765b', 0, 0, 0, size, size * .67, size * .39);
    place(rock, x, y, y > 350 ? 52 : -92);
    rock.rotation.set(.24, x * .01, y * .011);
    const shadow = mesh(scene, disc, '#bb815b', 0, 0, 0, size * 1.28, size * .19, 1, true);
    place(shadow, x + size * .23, y + size * .43, y > 350 ? 12 : -119);
  }

  function polygonShape(vertices) {
    const shape = new T.Shape();
    shape.moveTo(vertices[0], vertices[1]);
    for (let index = 2; index < vertices.length; index += 2) shape.lineTo(vertices[index], vertices[index + 1]);
    shape.closePath();
    return shape;
  }

  const hornVolume = new T.ExtrudeGeometry(polygonShape(hornOutline), { depth: 5, bevelEnabled: false });
  const hornFace = new T.ShapeGeometry(polygonShape(hornOutline));
  const hornDetails = hornFacets.map(([color, vertices]) => [color, new T.ShapeGeometry(polygonShape(vertices))]);
  const dustShape = new T.ShapeGeometry(polygonShape(dustOutline.map((value, index) => index % 2 ? -value : value)));
  const dustMeshes = [];
  const elephantTorso = new T.BufferGeometry();
  // Inset rings give each side a shallow curve without changing the outer silhouette.
  const torsoCenter = { x: -11, y: 7 };
  const rings = [[.46, -22], [.8, -19], [1, -10], [1, 10], [.8, 19], [.46, 22]];
  const ringSize = elephantOutline.length / 2;
  const torsoVertices = [];
  const torsoTriangles = [];
  for (const [scale, z] of rings) {
    for (let i = 0; i < elephantOutline.length; i += 2) {
      torsoVertices.push(
        torsoCenter.x + (elephantOutline[i] - torsoCenter.x) * scale,
        torsoCenter.y + (elephantOutline[i + 1] - torsoCenter.y) * scale,
        z,
      );
    }
  }
  for (let ring = 0; ring < rings.length - 1; ring++) {
    const back = ring * ringSize;
    const front = back + ringSize;
    for (let i = 0; i < ringSize; i++) {
      const next = (i + 1) % ringSize;
      torsoTriangles.push(back + i, front + i, back + next, back + next, front + i, front + next);
    }
  }
  const lastRing = (rings.length - 1) * ringSize;
  for (let i = 1; i < ringSize - 1; i++) {
    torsoTriangles.push(0, i, i + 1, lastRing, lastRing + i + 1, lastRing + i);
  }
  elephantTorso.setAttribute('position', new T.Float32BufferAttribute(torsoVertices, 3));
  elephantTorso.setIndex(torsoTriangles);
  elephantTorso.computeVertexNormals();

  function component(parent, type) {
    const part = new T.Group();
    parent.add(part);
    if (type === 'horn') {
      mesh(part, hornFace, '#554032', .6, -.3, 4, 1.11, 1.1, 1, true);
      mesh(part, hornVolume, '#98603e', 0, 0, 0, 1, 1, 1);
      mesh(part, hornFace, '#eab874', 0, 0, 5.1, 1, 1, 1, true);
      for (const [color, shape] of hornDetails) mesh(part, shape, color, 0, 0, 5.2, 1, 1, 1, true);
    } else if (type === 'neck') {
      const throat = mesh(part, cylinder, '#e6a951', 0, 17, 0, 6, 39, 5);
      throat.rotation.z = -.28;
      mesh(part, sphere, '#f3be69', 8, 38, 1, 10, 7, 6);
      for (const offset of [0, 1, 2]) mesh(part, sphere, '#9d6241', offset * 2, 8 + offset * 9, 5, 4, 4, 1.5);
    } else {
      for (let index = 0; index < 5; index++) {
        mesh(part, rounded, index % 2 ? '#8594b4' : '#a6aec7', index * 6, -Math.sin(index / 4 * Math.PI) * 11, 0, 7 - index * .8, 7 - index * .8, 5);
      }
    }
    return part;
  }

  function animal(kind, fitted = false) {
    const root = new T.Group();
    scene.add(root);
    const shadow = mesh(root, disc, '#b47b54', 5, -26, -17, 33, 5.5, 1, true);
    const body = new T.Group();
    root.add(body);
    const sheep = kind === 'sheep', giraffe = kind === 'giraffe', elephant = kind === 'elephant';
    const coat = sheep ? '#f2e3bf' : giraffe ? '#f4c456' : '#a1aac2';
    const hoof = sheep ? '#392f35' : giraffe ? '#6f493a' : '#5e6687';
    const length = legLength(kind);
    const legs = legHips.map((x, index) => {
      const leg = new T.Group();
      leg.position.set(x, -10, index % 2 ? 8 : -6);
      body.add(leg);
      mesh(leg, box, hoof, 0, -length / 2, 0, sheep ? 5 : elephant ? 10 : 7, length, 6);
      mesh(leg, box, '#5d4544', 1, 2 - length, 1, elephant ? 11 : 8, 5, 7);
      return leg;
    });
    if (elephant) mesh(body, elephantTorso, coat, 0, 0, 0, 1, 1, 1);
    else {
      const torso = giraffe ? giraffeBody : { x: -3, y: 2, width: 29, height: 20, depth: 16 };
      mesh(body, rounded, coat, torso.x, torso.y, 0, torso.width, torso.height, torso.depth).rotation.y = .27;
    }
    if (sheep) {
      for (const [x, y, width] of [[-16, 11, 16], [9, 12, 16]]) {
        mesh(body, rounded, coat, x, y, 3, width, 7, 9).rotation.z = x * .014;
      }
      mesh(body, sphere, '#f5ddb2', -31, 2, -2, 8, 7, 7);
    }
    const head = new T.Group();
    body.add(head);
    head.position.set(23, 11, 10);
    let originalPart, collar;
    if (giraffe) {
      collar = mesh(body, cylinder, '#bc813f', neckSocket.x, neckSocket.y, 2, 13, 8, 11);
      originalPart = new T.Group();
      body.add(originalPart);
      mesh(originalPart, cylinder, coat, 17, 26, 1, 8, restoredNeckLength, 9).rotation.z = -.16;
      for (const [x, y, z] of [[-29, 9, 18], [-13, -4, 17], [4, 12, 14]]) {
        mesh(body, sphere, '#915e40', x, y, z, 6, 5, 1.5);
      }
      for (const [x, y] of [[15, 27], [19, 39]]) mesh(originalPart, sphere, '#915e40', x, y, 9, 5, 5, 1.5);
      for (const x of [-7, 2]) mesh(head, cylinder, '#9c6c45', x, 11, 0, 2.5, 9, 2.5);
    }
    if (sheep) {
      mesh(head, sphere, '#353240', -12, fitted ? 0 : 3, -2, 13, 4.5, 5).rotation.z = fitted ? -.18 : .22;
      mesh(head, sphere, '#766255', 10, fitted ? 4 : 7, -4, 9, 4.2, 4).rotation.z = fitted ? -.42 : -.29;
      mesh(head, rounded, '#51434b', 1, -1, 1, 17, 16, 11).rotation.z = -.14;
      mesh(head, sphere, '#e9d8b1', fitted ? 1 : -1, 10, 1, fitted ? 8 : 10, 3, 6);
      if (fitted) {
        const farHorn = component(head, 'horn');
        farHorn.position.set(4, 7, -11);
        farHorn.rotation.set(-.16, -.56, .25);
        farHorn.scale.setScalar(attachedPartScale.horn * .77);
        const nearHorn = component(head, 'horn');
        nearHorn.position.set(fittedSocket.x, fittedSocket.y, 12);
        nearHorn.rotation.set(.12, .04, .08);
        nearHorn.scale.setScalar(attachedPartScale.horn);
      }
    } else {
      mesh(head, rounded, coat, 3, 0, 2, 17, 14, 12);
    }
    if (elephant) {
      mesh(head, rounded, '#8391b0', -12, 1, 11, 15, 18, 4.5).rotation.z = -.16;
      originalPart = component(head, 'trunk');
      originalPart.position.set(11, -4, 4);
      originalPart.rotation.z = -.67;
    }
    for (const x of [-1, 9]) {
      mesh(head, sphere, '#ffecd0', x, .5, 11, 3.7, 3, 2.5);
      mesh(head, sphere, '#302c33', x + .8, .3, 13, 1.25, 1.8, 1.3);
      mesh(head, box, sheep ? '#574650' : '#92909a', x, 3, 13, 6.5, 1.7, 1);
    }
    const mouth = mesh(head, box, '#322d31', 9, -6, 12, 6, 1.3, 1.8);
    const smile = new T.Group();
    head.add(smile);
    mesh(smile, box, '#362b32', 9, -6, 13.3, 7, 2, 1.8);
    mesh(smile, box, '#362b32', 13, -4.6, 13.2, 4.7, 1.8, 1.8).rotation.z = .60;
    mesh(smile, sphere, '#e6a090', 2, -3, 13, 3, 1.7, 1.8);
    if (!fitted) mesh(head, sphere, '#ba805e', temple.x, temple.y, 11, 2, 2, 1.8);
    const parts = fitted ? {} : Object.fromEntries(['horn', 'neck', 'trunk'].map(type => [type, component(head, type)]));
    for (const part of Object.values(parts)) part.position.set(-8, 11, 9);
    return { root, shadow, body, head, legs, parts, originalPart, collar, mouth, smile };
  }

  const operator = new T.Group();
  scene.add(operator);
  const ink = '#2e3332';
  const seam = '#41443b';
  mesh(operator, disc, '#af7853', 12, -39, -8, 60, 7, 1, true);
  const person = new T.Group();
  operator.add(person);
  mesh(person, rounded, ink, -24, 53, 12, 11, 13, 10, true);
  mesh(person, cylinder, '#343731', -25, 61, 12, 12, 9, 9, true).rotation.z = -.14;
  mesh(person, box, ink, -22, 58, 14, 29, 3.5, 19, true).rotation.z = -.14;
  mesh(person, sphere, ink, -31, 23, 11, 15, 24, 11, true).rotation.z = -.31;
  mesh(person, box, ink, -36, -13, 10, 9, 45, 9, true).rotation.z = -.16;
  mesh(person, box, seam, -23, -14, 16, 10, 43, 10, true).rotation.z = .16;
  mesh(person, box, ink, -35, -35, 10, 17, 7, 10, true);
  mesh(person, box, ink, -17, -35, 18, 16, 7, 10, true);
  const armUpper = mesh(operator, box, seam, 0, 0, 14, 9, 1, 9, true);
  const armLower = mesh(operator, box, ink, 0, 0, 17, 8, 1, 8, true);

  const pump = new T.Group();
  operator.add(pump);
  mesh(pump, box, launcher.dark, 13, -33, 11, 41, 8, 22, true);
  mesh(pump, cylinder, launcher.barrel, 13, -9, 12, 13, 47, 11);
  mesh(pump, box, launcher.light, 10, -9, 22, 5, 29, 1, true);
  mesh(pump, cylinder, launcher.trim, 13, 14, 12, 13.5, 7, 11);
  mesh(pump, cylinder, launcher.trim, 13, -25, 12, 13.5, 6, 11);
  const rod = mesh(pump, cylinder, launcher.metal, 13, 32, 12, 4.5, 37, 4.5, true);
  const handle = mesh(pump, box, launcher.trim, 13, 52, 12, 37, 8, 10, true);
  const hose = new T.CatmullRomCurve3([[24, -25, 16], [36, -32, 17], [58, -29, 19], [66, -12, 20], [53, 8, 21], [56, 23, 21]].map(point => new T.Vector3(...point)));
  mesh(pump, new T.TubeGeometry(hose, 20, 4.7, 6, false), launcher.dark, 0, 0, 0, 1, 1, 1, true);
  mesh(pump, cylinder, launcher.barrel, 57, 27, 22, 7.5, 18, 7.5).rotation.z = -.68;
  mesh(pump, cylinder, launcher.trim, 62, 33, 22, 8.5, 6, 8.5).rotation.z = -.68;

  function limb(object, x1, y1, x2, y2) {
    object.position.x = (x1 + x2) / 2;
    object.position.y = (y1 + y2) / 2;
    object.scale.y = Math.hypot(x2 - x1, y2 - y1) + 4;
    object.rotation.z = Math.atan2(x1 - x2, y2 - y1);
  }

  function poseOperator({ x, y, charge, recoil }, reduced) {
    place(operator, x, y, 119);
    const lean = reduced ? 0 : charge * 3 - recoil * 3;
    const height = 52 - charge * 29 - (reduced ? 0 : recoil * 4);
    person.position.x = lean;
    rod.position.y = (16 + height) / 2;
    rod.scale.y = height - 13;
    handle.position.y = height;
    limb(armUpper, -21 + lean, 36, -12 + lean, height - 10);
    limb(armLower, -12 + lean, height - 10, 7, height);
  }
  const pools = { sheep: [], fittedSheep: [], giraffe: [], elephant: [] };
  const ornaments = Object.fromEntries(desertObjects.map(entry => [entry.id, new T.Group()]));
  for (const group of Object.values(ornaments)) scene.add(group);
  for (const [id, { x, y, scale, facets }] of Object.entries(ornamentArtwork)) {
    const group = ornaments[id];
    place(group, x, y, -64);
    group.scale.setScalar(scale);
    for (const [index, [color, vertices]] of facets.entries()) {
      const shape = polygonShape(vertices.map((coordinate, axis) => axis % 2 ? 64 - coordinate : coordinate - 48));
      mesh(group, new T.ShapeGeometry(shape), color, 0, 0, index * .1, 1, 1, 1, true);
    }
  }
  const { cactus, windmill, oasis, arch, lanterns } = ornaments;
  place(cactus, 83, 157, -74);
  mesh(cactus, cylinder, '#547659', 0, 14, 0, 5, 38, 5).rotation.z = -.08;
  for (const side of [-1, 1]) {
    mesh(cactus, cylinder, '#668b62', side * 7, 13 + side * 5, 1, 3, 15, 3).rotation.z = side * -.54;
  }
  mesh(cactus, sphere, '#e57d73', 2, 35, 0, 7, 4, 3);
  place(windmill, 481, 160, -78);
  mesh(windmill, cone, '#d69465', 0, 22, 0, 19, 54, 13);
  const blades = new T.Group();
  blades.position.set(0, 43, 15);
  windmill.add(blades);
  for (let i = 0; i < 4; i++) {
    const arm = new T.Group();
    arm.rotation.z = i * Math.PI / 2;
    blades.add(arm);
    mesh(arm, box, '#724c43', 0, 15, 0, 2, 29, 2);
    mesh(arm, box, '#e9d49d', 4, 19, 1, 7, 16, 2);
  }
  place(oasis, 257, 154, -82);
  const water = mesh(oasis, disc, '#74a99b', 0, 0, 0, 40, 11, 1, true);
  mesh(oasis, cylinder, '#9b704a', 20, 18, 2, 3, 43, 3).rotation.z = .22;
  for (let i = 0; i < 6; i++) mesh(oasis, sphere, '#658b5c', 16 + (i - 2) * 5, 36 + i % 3 * 4, 3, 14, 3, 6).rotation.z = (i - 2) * .21;
  place(arch, 650, 159, -85);
  for (const [x, y, sx, sy] of [[-29, 25, 12, 36], [34, 25, 13, 35], [0, 58, 47, 12]]) {
    mesh(arch, sphere, '#bd7d59', x, y, 0, sx, sy, 11).rotation.z = x * .006;
  }
  place(lanterns, 332, 142, -67);
  for (let i = 0; i < 4; i++) {
    mesh(lanterns, box, '#8a5642', i * 27, 10 + i * 3, 0, 2, 24 + i * 6, 2);
    mesh(lanterns, sphere, '#ffde85', i * 27, 23 + i * 6, 1, 5, 6, 3, true);
  }

  function pose(model, target, reduced) {
    const { root, shadow, body, legs, head, parts, originalPart, collar, mouth, smile } = model;
    const view = animalView(target, reduced);
    place(root, view.x, view.y, Math.min(108, target.y * .22 + (view.zoom - 1) * 100));
    root.scale.set(view.scale * target.dir, view.scale, view.scale);
    const motion = animalPose(target, reduced);
    const { bounce, tilt, swing, restoredNeck, headVisible, cheerful } = motion;
    body.position.y = bounce;
    body.rotation.z = tilt;
    shadow.position.x = (target.x - view.x) / (view.scale * target.dir) + 5 / view.zoom;
    shadow.position.y = (view.y - target.y) / view.scale - (legLength(target.kind) + 5) / view.zoom;
    shadow.scale.x = (animalShadowWidth[target.kind] - bounce * .6) / view.zoom;
    shadow.scale.y = 5.5 / view.zoom;
    head.position.y = motion.head.y;
    head.rotation.z = motion.head.angle;
    head.visible = headVisible;
    if (collar) collar.visible = !headVisible;
    if (originalPart) originalPart.visible = !target.missing || restoredNeck;
    mouth.visible = !cheerful;
    smile.visible = cheerful;
    legs.forEach((leg, index) => {
      leg.position.x = motion.legs[index].x;
      leg.rotation.z = motion.legs[index].angle;
    });
    for (const [type, part] of Object.entries(parts)) {
      part.visible = target.part === type && !restoredNeck;
      if (!part.visible) continue;
      const contact = attachmentPoint(target);
      const parent = contact.anchor === 'head' ? head : contact.anchor === 'body' ? body : legs[contact.anchor];
      if (part.parent !== parent) parent.add(part);
      part.position.set(contact.x, contact.y, 22);
      part.scale.setScalar(attachedPartScale[type]);
      part.rotation.z = (type === 'trunk' ? -.7 : -.32) + swing * .25;
    }
  }

  for (const [kind, pool] of Object.entries(pools)) {
    pool.push(kind === 'fittedSheep' ? animal('sheep', true) : animal(kind));
  }
  renderer.compile(scene, camera);

  function draw({ targets, dust = [], operator: player, total, time, reduced }) {
    for (const entry of desertObjects) ornaments[entry.id].visible = total >= entry.threshold;
    blades.rotation.z = reduced ? -.4 : time * .75;
    water.scale.x = 40 + (reduced ? 0 : Math.sin(time * 2) * 2);
    poseOperator(player, reduced);
    const used = { sheep: 0, fittedSheep: 0, giraffe: 0, elephant: 0 };
    for (const target of targets) {
      const appearance = target.fittedHorn ? 'fittedSheep' : target.kind;
      const pool = pools[appearance];
      const index = used[appearance]++;
      const model = pool[index] ?? (pool[index] = animal(target.kind, target.fittedHorn));
      model.root.visible = true;
      pose(model, target, reduced);
    }
    for (const [kind, pool] of Object.entries(pools)) {
      for (let index = used[kind]; index < pool.length; index++) pool[index].root.visible = false;
    }
    let usedDust = 0;
    for (const trail of dust) {
      // Keep the dust near the ground depth where the animal kicked it up.
      const depth = trail.laneY * .22 - 14;
      for (const [index, color] of dustColors.entries()) {
        let puff = dustMeshes[usedDust++];
        if (!puff) {
          const material = new T.MeshBasicMaterial({ color, transparent: true, depthWrite: false });
          puff = new T.Mesh(dustShape, material);
          scene.add(puff);
          dustMeshes.push(puff);
        }
        const { x, y, radius, opacity } = dustPuff(trail, index);
        puff.visible = true;
        puff.material.opacity = opacity;
        puff.scale.set(radius * trail.direction, radius, 1);
        place(puff, x, y, depth + index * .1);
      }
    }
    for (let i = usedDust; i < dustMeshes.length; i++) dustMeshes[i].visible = false;
    renderer.render(scene, camera);
  }

  const probes = new Map();
  const ray = new T.Raycaster();
  ray.ray.direction.set(0, 0, -1);
  function sampleTarget(target, reduced) {
    const kind = target.kind ?? 'sheep';
    let model = probes.get(kind);
    if (!model) {
      model = animal(kind);
      scene.remove(model.root);
      probes.set(kind, model);
    }
    pose(model, target, reduced);
    model.root.updateMatrixWorld(true);
    const meshes = [];
    model.body.traverseVisible(object => { if (object.isMesh) meshes.push(object); });
    return point => {
      ray.ray.origin.set(point.x - WIDTH / 2, HEIGHT / 2 - point.y, camera.position.z);
      const hit = ray.intersectObjects(meshes, false)[0];
      if (!hit) return null;
      for (let parent = hit.object.parent; parent && parent !== model.body; parent = parent.parent) {
        if (parent === model.head) return { anchor: 'head', depth: hit.point.z };
        const leg = model.legs.indexOf(parent);
        if (leg !== -1) return { anchor: leg, depth: hit.point.z };
      }
      return { anchor: 'body', depth: hit.point.z };
    };
  }
  return { draw, sampleTarget };
}

export function drawPart(context, type, size = 1, trace) {
  context.save();
  context.scale(size, size);
  const polygon = (color, points) => {
    drawPolygon(context, color, points);
    trace?.(points);
  };
  if (type === 'neck') {
    // The flying neck spans y = -28 to 10 before scaling.
    context.scale(1, restoredNeckLength / (38 * attachedPartScale.neck));
    polygon('#d48c41', [-7, 10, -6, -17, 3, -28, 14, -27, 14, -17, 4, -14, 5, 10]);
    polygon('#ecb65c', [-3, 10, 0, -16, 6, -24, 14, -24, 14, -17, 5, -13, 6, 10]);
    context.fillStyle = '#99623f';
    for (const y of [-13, -5, 4]) context.fillRect(-2, y, 5, 3);
  } else if (type === 'trunk') {
    polygon('#7887ad', [-15, -7, -4, -5, 5, 4, 14, 5, 18, -1, 21, 1, 18, 10, 7, 13, -5, 7, -15, 4]);
    polygon('#aab2cd', [-15, -7, -4, -5, 5, 4, 14, 5, 18, -1, 21, 1, 15, 8, 5, 8, -5, 1, -15, 0]);
  } else {
    context.scale(1, -1);
    drawPolygon(context, '#eab874', hornOutline);
    context.strokeStyle = '#5c4030';
    context.lineWidth = 2.8;
    context.lineJoin = 'round';
    context.stroke();
    for (const [color, vertices] of hornFacets) drawPolygon(context, color, vertices);
  }
  context.restore();
}

function drawAnimal(ctx, target, reduced, trace) {
  let anchor;
  const record = points => { if (anchor !== undefined) trace?.(anchor, points); };
  const polygon = (color, ...points) => {
    drawPolygon(ctx, color, points);
    record(points);
  };
  const { x, y, scale, dir, part, kind, missing } = target;
  const length = legLength(kind);
  const motion = animalPose(target, reduced);
  const { restoredNeck, headVisible, cheerful } = motion;
  const color = kind === 'giraffe' ? '#efba4f' : kind === 'elephant' ? '#aab0c9' : '#f2e3bf';
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale * dir, scale);
  const floor = length + 5;
  const shadowWidth = animalShadowWidth[kind];
  polygon('#ad7858', -shadowWidth, floor - 2, shadowWidth * .7, floor - 5, shadowWidth + 3, floor + 3, -19, floor + 5);
  ctx.restore();
  const view = animalView(target, reduced);
  ctx.save();
  ctx.translate(view.x, view.y);
  ctx.scale(view.scale * dir, view.scale);
  ctx.translate(0, -motion.bounce);
  ctx.rotate(-motion.tilt);
  for (const [index, leg] of motion.legs.entries()) {
    anchor = index;
    ctx.save();
    ctx.translate(leg.x, -leg.y);
    ctx.rotate(-leg.angle);
    const width = kind === 'elephant' ? 5 : 3;
    polygon('#59464a', -width, 0, width, 0, width, length, -width, length);
    polygon('#59464a', -width, length - 3, width + 2, length - 3, width + 2, length + 2, -width, length + 2);
    ctx.restore();
  }
  anchor = 'body';
  if (kind === 'sheep') polygon('#f5ddb2', -39, -3, -34, -9, -26, -5, -28, 4, -35, 5);
  if (kind === 'elephant') {
    polygon(color, ...elephantCanvasOutline);
    polygon('#8792ad', -58, 7, -38, 11, -9, 12, 18, 12, 24, 15, 13, 19, -8, 20, -34, 19, -50, 15);
  } else {
    ctx.save();
    if (kind === 'giraffe') {
      ctx.translate(giraffeBody.x + 3, 2 - giraffeBody.y);
      ctx.scale(giraffeBody.width / 29, giraffeBody.height / 20);
    }
    polygon(color, -30, 4, -26, -12, -14, -21, 9, -20, 24, -12, 28, 3, 19, 14, 0, 20, -24, 13);
    polygon(kind === 'sheep' ? '#dfc9a3' : '#93828b', -30, 4, -9, 8, 6, 6, 19, 14, 0, 20, -24, 13);
    ctx.restore();
  }
  if (kind === 'sheep') polygon('#f9edce', -27, -9, -14, -21, 9, -20, 22, -13, -1, -13, -15, -7);
  if (kind === 'giraffe') {
    if (headVisible) {
      polygon(color, 10, 3, 13, -52, 25, -61, 29, -54, 23, 2);
    } else {
      ctx.save();
      ctx.translate(neckSocket.x, -neckSocket.y);
      polygon('#bc813f', -7, 3, -6, -3, 4, -4, 7, -1, 6, 4, -3, 5);
      ctx.restore();
    }
    polygon('#915e40', -35, -8, -25, -13, -21, -7, -29, -2);
    polygon('#915e40', -17, 2, -7, 0, -5, 6, -15, 9);
    polygon('#915e40', 0, -10, 8, -15, 11, -9, 4, -5);
  }
  if (headVisible) {
    ctx.save();
    ctx.translate(motion.head.x, -motion.head.y);
    ctx.rotate(-motion.head.angle);
    anchor = 'head';
    if (target.fittedHorn) {
      ctx.save();
      ctx.translate(6, -9);
      ctx.rotate(-.25);
      ctx.filter = 'brightness(.76)';
      drawPart(ctx, 'horn', attachedPartScale.horn * .77);
      ctx.restore();
    }
    polygon(kind === 'sheep' ? '#554450' : color, -14, -9, -3, -16, 11, -11, 17, -1, 12, 12, 1, 15, -11, 9);
    if (kind === 'sheep') {
      polygon('#f0d6a4', -15, -9, -10, -16, 3, -18, 12, -10, 2, -9);
      polygon('#67505a', -12, -7, -24, -11, -24, -5, -14, -2);
    }
    if (kind === 'giraffe') {
      polygon('#9c6c45', -9, -12, -10, -23, -5, -24, -4, -11);
      polygon('#9c6c45', 0, -13, 0, -24, 5, -25, 5, -13);
    }
    if (kind === 'elephant') {
      polygon('#8391b0', -8, -12, -20, -14, -25, -5, -24, 8, -13, 15, -7, 8);
      if (!missing) {
        ctx.save(); ctx.translate(16, 9); ctx.rotate(.53); drawPart(ctx, 'trunk', .8, record); ctx.restore();
      }
    }
    ctx.fillStyle = '#f9e7c4';
    ctx.fillRect(-4, -3, 6, 4); ctx.fillRect(6, -3, 6, 4);
    ctx.fillStyle = '#30292f';
    ctx.fillRect(-2, -2, 2, 3); ctx.fillRect(8, -2, 2, 3); ctx.fillRect(6, 6, 6, 1);
    if (!target.fittedHorn) {
      ctx.fillStyle = '#ba805e';
      ctx.fillRect(temple.x - 1, -temple.y - 1, 2, 2);
    }
    if (cheerful) polygon('#30292f', 10, 7, 15, 3, 15, 6, 12, 8);
    if (target.fittedHorn) {
      ctx.translate(fittedSocket.x, -fittedSocket.y);
      ctx.rotate(-.08);
      drawPart(ctx, 'horn', attachedPartScale.horn);
    }
    ctx.restore();
  }
  if (part && !restoredNeck && !target.fittedHorn) {
    const contact = attachmentPoint(target);
    const anchor = contact.anchor === 'head' ? motion.head : motion.legs[contact.anchor];
    if (anchor) {
      ctx.translate(anchor.x, -anchor.y);
      ctx.rotate(-anchor.angle);
    }
    ctx.translate(contact.x, -contact.y);
    ctx.rotate(-motion.swing * .25 + (part === 'trunk' ? .7 : .32));
    drawPart(ctx, part, attachedPartScale[part]);
  }
  ctx.restore();
}

export function createCollectionIcon(id) {
  const canvas = document.createElement('canvas');
  canvas.width = 96;
  canvas.height = 72;
  canvas.setAttribute('aria-hidden', 'true');
  const ctx = canvas.getContext('2d');
  const polygon = (color, ...points) => drawPolygon(ctx, color, points);
  polygon('#476761', 0, 0, 96, 0, 96, 65, 0, 65);
  polygon('#b18662', 0, 48, 32, 41, 61, 46, 96, 39, 96, 72, 0, 72);
  polygon('#d6ad75', 0, 56, 45, 51, 96, 55, 96, 72, 0, 72);
  if (id === 'sheep' || id === 'giraffe' || id === 'elephant') {
    drawAnimal(ctx, { x: 46, y: id === 'giraffe' ? 35 : 42, scale: .79, dir: 1, kind: id, missing: id !== 'sheep', gait: 0, stop: 0 }, true);
  } else if (id === 'cactus') {
    polygon('#466859', 42, 62, 42, 44, 31, 39, 26, 25, 33, 22, 40, 34, 44, 35, 45, 15, 54, 12, 61, 18, 60, 35, 65, 32, 69, 24, 76, 27, 72, 43, 59, 50, 58, 62);
    polygon('#89a76e', 45, 59, 48, 19, 53, 14, 54, 59);
    polygon('#f5a092', 44, 16, 43, 8, 50, 10, 55, 5, 61, 10, 68, 10, 64, 17, 54, 20);
  } else if (id === 'windmill') {
    polygon('#c78d61', 29, 62, 40, 28, 55, 27, 67, 62);
    polygon('#875b47', 46, 61, 47, 49, 55, 48, 57, 61);
    ctx.save();
    ctx.translate(48, 29);
    ctx.rotate(.4);
    for (let blade = 0; blade < 4; blade++) {
      ctx.rotate(Math.PI / 2);
      polygon('#f4daab', 0, 0, 0, -25, 8, -23, 9, -14, 3, -6);
    }
    ctx.restore();
  } else if (id === 'oasis') {
    polygon('#699e98', 10, 58, 31, 50, 60, 49, 81, 54, 88, 61, 62, 67, 25, 64);
    polygon('#c4e4bf', 25, 58, 45, 55, 67, 56, 55, 58);
    polygon('#765541', 52, 57, 55, 24, 62, 22, 58, 57);
    polygon('#87a765', 32, 35, 39, 22, 51, 18, 47, 13, 57, 17, 64, 12, 67, 19, 82, 21, 89, 32, 71, 29, 63, 28, 66, 37, 56, 27, 47, 33);
  } else if (id === 'arch') {
    polygon('#985e4c', 14, 64, 18, 35, 29, 22, 61, 15, 80, 22, 87, 57, 77, 62, 67, 37, 54, 31, 37, 36, 30, 64);
    polygon('#dc9f70', 18, 35, 29, 22, 61, 15, 80, 22, 69, 29, 53, 26, 31, 31);
    polygon('#bd805f', 14, 64, 18, 35, 31, 31, 26, 62);
  } else if (id === 'lanterns') {
    for (const [x, y] of [[21, 40], [47, 26], [74, 16]]) {
      polygon('#634739', x - 2, 62, x - 2, y, x + 2, y, x + 2, 62);
      polygon('#ffce77', x - 7, y + 2, x, y - 6, x + 7, y + 2, x + 5, y + 10, x - 5, y + 10);
      polygon('#fff2b7', x - 3, y + 2, x, y - 3, x + 3, y + 2, x + 2, y + 7, x - 2, y + 7);
    }
  } else if (ornamentArtwork[id]) {
    for (const [color, vertices] of ornamentArtwork[id].facets) drawPolygon(ctx, color, vertices);
  }
  return canvas;
}

function createFallback(container) {
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  canvas.setAttribute('aria-hidden', 'true');
  const ctx = canvas.getContext('2d');
  container.replaceChildren(canvas);
  container.dataset.renderer = 'canvas';
  const polygon = (color, ...points) => drawPolygon(ctx, color, points);

  function player({ x, y, charge, recoil }, reduced) {
    ctx.save();
    ctx.translate(x, y);
    const handle = -52 + charge * 29 + (reduced ? 0 : recoil * 4);
    polygon('#af7853', -57, 38, -18, 31, 68, 32, 66, 42, -19, 46);
    polygon('#2e3332', -49, 35, -44, 28, -43, -5, -48, -20, -40, -36, -32, -42, -36, -49, -35, -59, -31, -64, -16, -63, -12, -56, -6, -57, -5, -53, -15, -51, -14, -43, -22, -42, -20, -37, -15, -26, -19, -8, -22, 11, -12, 33, -4, 35, -4, 39, -23, 39, -33, 14, -34, 34, -31, 39, -50, 39);
    ctx.strokeStyle = '#2e3332';
    ctx.lineWidth = 8;
    ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(-23, -34); ctx.lineTo(-12, handle + 10); ctx.lineTo(7, handle); ctx.stroke();
    polygon(launcher.dark, -7, 31, 31, 29, 35, 37, -8, 38);
    polygon(launcher.barrel, 0, -15, 26, -15, 26, 33, 0, 34);
    polygon(launcher.light, 5, -11, 12, -12, 12, 28, 5, 28);
    polygon(launcher.trim, 0, -18, 27, -18, 27, -11, 0, -11);
    polygon(launcher.trim, 0, 22, 26, 22, 26, 28, 0, 28);
    polygon(launcher.metal, 9, handle, 17, handle, 17, -16, 9, -16);
    polygon(launcher.trim, -6, handle - 4, 32, handle - 4, 32, handle + 4, -6, handle + 4);
    ctx.strokeStyle = launcher.dark;
    ctx.lineWidth = 9;
    ctx.beginPath(); ctx.moveTo(24, 25); ctx.bezierCurveTo(69, 50, 76, 9, 57, -5); ctx.quadraticCurveTo(46, -16, 56, -24); ctx.stroke();
    polygon(launcher.barrel, 48, -25, 58, -36, 66, -31, 66, -26, 57, -19);
    polygon(launcher.trim, 55, -35, 60, -39, 69, -32, 64, -27);
    ctx.restore();
  }

  function draw({ targets, dust = [], operator, total, time, reduced }) {
    for (const [index, [color, vertices]] of terrain.entries()) {
      drawPolygon(ctx, color, vertices);
      if (index === 2) { ctx.fillStyle = '#ffdf9f'; ctx.beginPath(); ctx.arc(563, 71, 42, 0, 2 * Math.PI); ctx.fill(); }
    }
    for (const [x, y, size] of stones) {
      polygon('#96644f', x - size, y + size * .3, x - size * .5, y - size * .47, x + size * .4, y - size * .54, x + size, y + size * .37, x, y + size * .56);
      polygon('#b47c5c', x - size, y + size * .3, x - size * .5, y - size * .47, x + size * .4, y - size * .54, x, y + size * .28);
    }
    if (total >= desertThresholds.cactus) {
      polygon('#557b60', 75, 164, 78, 132, 81, 120, 89, 123, 86, 165);
      polygon('#de7f69', 78, 125, 82, 119, 89, 119, 92, 125);
    }
    if (total >= desertThresholds.windmill) {
      polygon('#a76851', 463, 160, 476, 111, 489, 115, 500, 160);
      ctx.save(); ctx.translate(481, 115); ctx.rotate(reduced ? .2 : time * .75);
      for (let i = 0; i < 4; i++) { ctx.rotate(Math.PI / 2); polygon('#f0d6a4', 0, 0, 1, -31, 9, -30, 8, -14); }
      ctx.restore();
    }
    if (total >= desertThresholds.oasis) {
      polygon('#79a89f', 211, 155, 238, 143, 283, 142, 299, 152, 278, 163, 236, 164);
      polygon('#81634b', 264, 151, 272, 108, 276, 109, 270, 150);
      polygon('#6e8c60', 244, 119, 266, 105, 291, 109, 304, 121, 275, 115);
    }
    if (total >= desertThresholds.arch) polygon('#a96c51', 608, 158, 616, 108, 648, 94, 685, 99, 695, 146, 673, 151, 669, 119, 640, 120, 633, 154);
    if (total >= desertThresholds.lanterns) {
      for (let i = 0; i < 4; i++) {
        const x = 334 + 27 * i, y = 124 - i * 6;
        polygon('#835843', x, y, x + 2, y, x + 2, 146, x, 146);
        polygon('#f8db8f', x - 4, y, x + 6, y, x + 6, y + 8, x - 4, y + 8);
      }
    }
    for (const { id, threshold } of desertObjects) {
      const art = ornamentArtwork[id];
      if (!art || total < threshold) continue;
      ctx.save();
      ctx.translate(art.x - 48 * art.scale, art.y - 64 * art.scale);
      ctx.scale(art.scale, art.scale);
      for (const [color, vertices] of art.facets) drawPolygon(ctx, color, vertices);
      ctx.restore();
    }
    const backToFront = [...dust, ...targets].sort((a, b) => (a.laneY ?? a.y) - (b.laneY ?? b.y));
    for (const item of backToFront) {
      if (item.type === 'escapeDust') {
        for (const [index, color] of dustColors.entries()) {
          const { x, y, radius, opacity } = dustPuff(item, index);
          ctx.save();
          ctx.translate(x, y);
          ctx.scale(radius * item.direction, radius);
          ctx.globalAlpha = opacity;
          drawPolygon(ctx, color, dustOutline);
          ctx.restore();
        }
      } else if (!item.focus) {
        drawAnimal(ctx, item, reduced);
      }
    }
    for (const item of backToFront) if (item.focus) drawAnimal(ctx, item, reduced);
    player(operator, reduced);
  }

  const probe = document.createElement('canvas').getContext('2d');
  function sampleTarget(target, reduced) {
    const areas = [];
    drawAnimal(probe, target, reduced, (anchor, points) => {
      const matrix = probe.getTransform();
      const path = new Path2D();
      for (let index = 0; index < points.length; index += 2) {
        const x = matrix.a * points[index] + matrix.c * points[index + 1] + matrix.e;
        const y = matrix.b * points[index] + matrix.d * points[index + 1] + matrix.f;
        if (index === 0) path.moveTo(x, y);
        else path.lineTo(x, y);
      }
      path.closePath();
      areas.push({ anchor, path });
    });
    return point => {
      for (let index = areas.length - 1; index >= 0; index--) {
        if (probe.isPointInPath(areas[index].path, point.x, point.y)) return { anchor: areas[index].anchor, depth: target.y };
      }
      return null;
    };
  }
  return { draw, sampleTarget };
}
