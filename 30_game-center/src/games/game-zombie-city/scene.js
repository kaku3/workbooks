import * as THREE from '../../common/three.module.min.js';
import { burstDuration, canPunch, defeatedLifetime, displayTables, elevation, enemyAimHeight, enemyBlastHeight, enemyFallDuration, exitDistance, hitDuration, impactDuration, isBurnStunned, isDock, isLab, isShip, labStart, launcherTargets, monsters,
  grappleShakeDuration, labFloor, labLiftHeight, labLiftStage, labLiftZ, labWalk, playerDepth, playerHitDuration, punchDuration, punchStagger, radarPosition, reloadTime, routeDistance,
  sectionSpacing, shotgunCrossSection, shotgunSpread, stages, stageOffset, targetAt, upgrades, weapons } from './rules.js';

const cube = new THREE.BoxGeometry();
const materials = new Map();
const point = new THREE.Vector3();
const angleOf = view => -view * Math.PI / 2;

function worldPosition(view, x, y, z, travel) {
  const angle = angleOf(view);
  const depth = z - playerDepth;
  return {
    x: x * Math.cos(angle) + depth * Math.sin(angle),
    y,
    z: playerDepth - travel - x * Math.sin(angle) + depth * Math.cos(angle),
  };
}

function surface(color, glow = 0) {
  const key = glow ? `${color}:${glow}` : color;
  if (!materials.has(key)) {
    materials.set(key, new THREE.MeshStandardMaterial({
      color, roughness: .88, flatShading: true, emissive: color, emissiveIntensity: glow,
    }));
  }
  return materials.get(key);
}

function block(parent, color, x, y, z, width, height, depth) {
  const mesh = new THREE.Mesh(cube, typeof color === 'number' ? surface(color) : color);
  mesh.position.set(x, y, z);
  mesh.scale.set(width, height, depth);
  parent.add(mesh);
  return mesh;
}

function batchStaticBlocks(group) {
  const batches = new Map();
  for (const child of group.children) {
    if (child.geometry !== cube || !child.isMesh || child.isInstancedMesh) continue;
    const blocks = batches.get(child.material) ?? [];
    blocks.push(child);
    batches.set(child.material, blocks);
  }
  for (const [material, blocks] of batches) {
    if (blocks.length < 2) continue;
    const mesh = new THREE.InstancedMesh(cube, material, blocks.length);
    blocks.forEach((item, index) => {
      item.updateMatrix();
      mesh.setMatrixAt(index, item.matrix);
    });
    mesh.userData.backgroundBatch = true;
    mesh.computeBoundingSphere();
    group.remove(...blocks);
    group.add(mesh);
  }
  for (const child of group.children) {
    if (child.isGroup) batchStaticBlocks(child);
  }
}

function backgroundOccluders(root, sections, shutter) {
  const entries = [];
  const transform = new THREE.Matrix4();
  root.updateMatrixWorld(true);
  root.traverse(mesh => {
    if (!mesh.isMesh || (mesh.isInstancedMesh && !mesh.userData.backgroundBatch)) return;
    if (mesh.geometry !== cube && mesh.geometry.type !== 'PlaneGeometry') return;
    let group = mesh.parent;
    while (group !== root && !sections.includes(group)) group = group.parent;
    if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
    const count = mesh.isInstancedMesh ? mesh.count : 1;
    for (let index = 0; index < count; index++) {
      const matrix = mesh.isInstancedMesh ? new THREE.Matrix4() : null;
      if (matrix) mesh.getMatrixAt(index, matrix);
      transform.copy(mesh.matrixWorld);
      if (matrix) transform.multiply(matrix);
      const bounds = mesh.geometry.boundingBox.clone().applyMatrix4(transform);
      if (bounds.max.y > .38) {
        entries.push({ root, group, mesh, index, matrix, bounds, moving: mesh.parent === shutter, hidden: false });
      }
    }
  });
  return entries;
}

function label(parent, text, x, y, z, width, height, color = '#edfae4', background = '#273d37') {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const context = canvas.getContext('2d');
  context.fillStyle = background;
  context.fillRect(0, 0, 512, 128);
  context.fillStyle = color;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.font = 'bold 66px monospace';
  context.fillText(text, 256, 67, 470);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshBasicMaterial({ map: texture }));
  mesh.position.set(x, y, z);
  parent.add(mesh);
}

function makeFlameTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const context = canvas.getContext('2d');
  for (const [x, y, radius] of [[32, 41, 25], [22, 30, 14], [39, 28, 19], [35, 17, 12], [28, 10, 7]]) {
    const glow = context.createRadialGradient(x, y + 2, 0, x, y, radius);
    glow.addColorStop(0, '#fff4b9');
    glow.addColorStop(.29, '#ffbd4fe0');
    glow.addColorStop(.66, '#ff631b88');
    glow.addColorStop(1, '#dc310000');
    context.fillStyle = glow;
    context.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }
  return canvas;
}

function makeSmokeTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const context = canvas.getContext('2d');
  for (const [x, y, radius] of [[62, 67, 39], [44, 78, 30], [81, 69, 34], [83, 48, 26],
    [56, 41, 28], [34, 57, 22], [69, 88, 27], [96, 75, 17], [73, 33, 17]]) {
    const mist = context.createRadialGradient(x - 3, y - 5, radius * .08, x, y, radius);
    mist.addColorStop(0, '#d8d4ccae');
    mist.addColorStop(.42, '#c6c2ba75');
    mist.addColorStop(.73, '#9e9a922b');
    mist.addColorStop(1, '#9e9a9200');
    context.fillStyle = mist;
    context.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }
  return canvas;
}

function buildShop(scene) {
  const tileCount = 36;
  block(scene, 0x303e3a, 0, -.14, playerDepth - 2, tileCount, .24, tileCount);
  const tiles = new THREE.InstancedMesh(cube, surface(0xffffff), tileCount ** 2);
  const placement = new THREE.Object3D();
  const tileColor = new THREE.Color();
  placement.scale.set(.972, .035, .972);
  for (let row = 0; row < tileCount; row++) {
    for (let column = 0; column < tileCount; column++) {
      const index = row * tileCount + column;
      placement.position.set(column - 17.5, -.015, row - 17.5 + playerDepth - 2);
      placement.updateMatrix();
      tiles.setMatrixAt(index, placement.matrix);
      tileColor.setHex((row + column) % 2 === 0 ? 0x7c8876 : 0x67746b);
      tiles.setColorAt(index, tileColor);
    }
  }
  scene.add(tiles);
  block(scene, 0x233633, 0, 6.1, playerDepth - 2, 36, .25, 36);
  const crates = [0xccae52, 0x5d8c9a, 0xb95853, 0xc7be9a, 0x8a9a5d];
  const wingNames = ['FRESH MART', 'PRODUCE', 'ENTRANCE', 'STOCKROOM'];
  const lampMaterial = new THREE.MeshBasicMaterial({ color: 0xd2ebc6 });
  for (const [view, name] of wingNames.entries()) {
    const aisle = new THREE.Group();
    aisle.position.z = playerDepth;
    aisle.rotation.y = angleOf(view);
    scene.add(aisle);
    const banner = [0x995c46, 0x5f7746, 0x4a6c74, 0x796742][view];
    block(aisle, 0x475c54, 0, 3.05, -17.1, 34, 6.1, .22);
    block(aisle, banner, 0, 2.9, -16.96, 34, .46, .06);
    block(aisle, 0x243733, 0, 1.5, -16.88, 3.5, 3.02, .12);
    for (let slat = 0; slat < 10; slat++) {
      block(aisle, slat % 2 ? 0x385750 : 0x45645a, 0, .2 + slat * .28, -16.78, 3.2, .21, .12);
    }
    label(aisle, name, 0, 3.75, -16.77, 5.5, .83);
    label(aisle, String(view + 1).padStart(2, '0'), -4.35, 2.25, -11.2, .94, .46);
    block(aisle, 0x4c685c, 0, .006, -12.8, 8.6, .018, 4.4);
    block(aisle, 0xd9ba68, 0, .016, -10.56, 8.6, .02, .1);
    for (const x of [-5.5, 5.5]) {
      for (const z of [-7.8, -11.2, -14.6]) {
        block(aisle, 0x314f46, x, 1.03, z, .17, 2.08, 2.55);
        for (let level = 0; level < 3; level++) {
          const y = .22 + level * .67;
          block(aisle, 0x5d7770, x, y, z, 1.65, .09, 2.55);
          for (let item = 0; item < 4; item++) {
            const h = .27 + .08 * ((level + item) % 3);
            const color = crates[(item * 2 + level + view) % crates.length];
            block(aisle, color, x * .935, y + .05 + h / 2, z - .87 + item * .55, .43, h, .38);
          }
        }
      }
    }
    for (const z of [-4.2, -8.4, -12.6]) {
      block(aisle, 0x32453c, 0, 5.6, z, 4.2, .13, .4);
      const lamp = new THREE.Mesh(cube, lampMaterial);
      lamp.position.set(0, 5.51, z);
      lamp.scale.set(3.85, .06, .22);
      aisle.add(lamp);
    }
  }
  scene.add(new THREE.HemisphereLight(0xdaf3e5, 0x37494b, 2.35));
  const key = new THREE.DirectionalLight(0xffdfa4, 2.1);
  key.position.set(-4, 8, 3);
  scene.add(key);
  const exitLight = new THREE.PointLight(0x94ffba, 25, 9, 1.7);
  exitLight.position.set(0, 3, -9);
  scene.add(exitLight);
}

function createDisplayTables(scene) {
  for (const { x, z, width, depth, height } of displayTables) {
    block(scene, 0x557365, x, .35, z, width - .08, .7, depth - .08);
    block(scene, 0xc2b89c, x, height - .055, z, width, .11, depth);
  }
}

function buildSections(scene) {
  const checkout = new THREE.Group();
  const produce = new THREE.Group();
  const loading = new THREE.Group();
  for (const group of [checkout, produce, loading]) scene.add(group);

  for (const x of [-4.65, 4.65]) {
    block(checkout, 0x536d61, x, .44, -4.75, .92, .88, 2.7);
    block(checkout, 0x263935, x, .91, -4.75, .98, .12, 2.76);
    block(checkout, 0x8daea0, x, 1.14, -5.25, .53, .36, .18);
    block(checkout, 0xc19546, x, 2.4, -5.25, .15, 2.75, .15);
    label(checkout, x < 0 ? '01' : '02', x, 3.64, -5.11, .73, .44);
    for (const z of [-3.6, -6.15, -8.5]) {
      block(produce, 0x51483a, x, .4, z, 1.14, .8, 1.65);
      for (let item = 0; item < 6; item++) {
        const colors = [0xdeab55, 0x81a655, 0xb95853];
        block(produce, colors[item % colors.length], x + (item % 2 ? .25 : -.25), .86,
          z + (Math.floor(item / 2) - 1) * .42, .43, .26, .38);
      }
    }
  }
  label(produce, 'FRESH AISLE', 0, 4.55, -9.4, 4.9, .61);

  const gateZ = -8.6;
  for (const x of [-4.15, 4.15]) {
    block(loading, 0x63756e, x, 2, gateZ, 4.7, 4, .36);
    block(loading, 0x86755a, x * .42, 1.63, gateZ + .25, .26, 3.25, .5);
    for (let level = 0; level < 3; level++) {
      block(loading, 0x826d4a, x, .36 + level * .55, gateZ + 1.45, 1.46 - level * .16, .54, .88);
    }
  }
  block(loading, 0x63756e, 0, 3.64, gateZ, 3.9, .73, .56);
  label(loading, 'LOADING BAY  /  EXIT', 0, 3.62, gateZ + .3, 3.56, .44, '#e9f3cb', '#314f42');
  const shutter = new THREE.Group();
  shutter.position.z = gateZ;
  loading.add(shutter);
  for (let row = 0; row < 12; row++) {
    block(shutter, row % 2 ? 0x718582 : 0x8e9e98, 0, .14 + row * .265, 0, 3.52, .265, .17);
  }
  const outdoors = new THREE.PointLight(0x9bf5e0, 25, 9, 1.5);
  outdoors.position.set(0, 2.7, gateZ - 2.5);
  loading.add(outdoors);
  block(loading, 0x39474e, 0, .005, gateZ - 3.5, 8, .04, 7);
  return { sections: [checkout, produce, loading], shutter };
}

function buildNightDock(dock) {
  dock.add(new THREE.HemisphereLight(0xa8c9ed, 0x404b57, 2.05));
  const moonlight = new THREE.DirectionalLight(0xc5dfff, 1.5);
  moonlight.position.set(-11, 15, -25);
  dock.add(moonlight);
  const water = new THREE.MeshBasicMaterial({ color: 0x10283f });
  const waterline = new THREE.MeshBasicMaterial({ color: 0x254962 });
  const lamp = new THREE.MeshBasicMaterial({ color: 0xffdb9f });
  const harborLight = new THREE.MeshBasicMaterial({ color: 0x8cdedd });
  const sea = new THREE.Mesh(cube, water);
  sea.position.set(-24, -1.15, -22);
  sea.scale.set(84, .15, 117);
  dock.add(sea);
  for (let index = 0; index < 42; index++) {
    const reflection = new THREE.Mesh(cube, waterline);
    reflection.scale.set(1.4 + (index % 5) * .58, .008, .04);
    reflection.position.set(-14 - (index % 7) * 2.65, -1.06, 11 - index * 1.48);
    dock.add(reflection);
  }
  const moon = new THREE.Mesh(new THREE.SphereGeometry(2, 12, 8), new THREE.MeshBasicMaterial({ color: 0xc8e0ec, fog: false }));
  moon.position.set(-21, 10.5, -60);
  dock.add(moon);

  // The marked service lane links the quay, the container stacks and the gangway.
  block(dock, 0x3a4750, 1.8, -.31, -15, 28, .62, 55);
  block(dock, 0x5b6a75, -11.7, -.18, -15, .25, .36, 55);
  for (let index = 0; index < 24; index++) {
    const z = 10 - index * 2.23;
    block(dock, 0x7b8179, 0, .011, z, .1, .018, 1);
    block(dock, index % 2 ? 0xcdab64 : 0x28353d, -11.51, .02, z, .2, .028, 1.95);
  }
  for (const z of [5, -6, -18, -31, -40]) {
    block(dock, 0x33434c, -9.8, 2.9, z, .18, 5.8, .18);
    block(dock, 0x495d68, -8.85, 5.75, z, 2, .16, .22);
    const fixture = new THREE.Mesh(cube, lamp);
    fixture.position.set(-8, 5.66, z);
    fixture.scale.set(.72, .09, .32);
    dock.add(fixture);
    block(dock, 0x222e38, -11.05, .33, z, .32, .66, .32);
    block(dock, 0x222e38, -11.05, .61, z, .62, .16, .32);
  }
  const runway = [
    ['QUAYSIDE', -5.7],
    ['CONTAINER YARD', -sectionSpacing - 5.6],
    ['BOARDING RAMP', -2 * sectionSpacing - 4.9],
  ];
  for (const [name, z] of runway) {
    const y = 5.65;
    for (const x of [-5.35, 5.35]) block(dock, 0x536977, x, y / 2, z, .13, y, .16);
    block(dock, 0x536977, 0, y, z, 10.8, .16, .17);
    label(dock, name, 0, y + .23, z + .13, 4.9, .63, '#e1edf0', '#203948');
  }

  for (const x of [-7.7, 7.6]) {
    // Low cargo at the exposed quay leaves the water and equipment in view.
    for (let stack = 0; stack < 3; stack++) {
      const z = -2.9 - stack * 2.1;
      block(dock, 0x7a6c53, x, .46, z, 1.75, .92, 1.53);
      for (const belt of [-.47, .47]) block(dock, 0xa39677, x + belt, .48, z + .78, .13, .95, .055);
    }
    const colors = x < 0 ? [0x285d68, 0x445e76, 0x7b4f48] : [0x894c3d, 0x3c5769, 0x706743];
    for (let stack = 0; stack < colors.length; stack++) {
      const z = -13.2 - stack * 6.2;
      const levels = stack === 1 ? 2 : 1;
      for (let level = 0; level < levels; level++) {
        const y = 1.2 + level * 2.42;
        const shade = colors[(stack + level) % colors.length];
        block(dock, shade, x, y, z, 2.85, 2.4, 5.45);
        const side = x - Math.sign(x) * 1.445;
        for (let rib = 0; rib < 12; rib++) block(dock, shade, side, y, z - 2.51 + rib * .455, .13, 2.15, .095);
        block(dock, 0x364756, x, y + 1.15, z, 2.96, .13, 5.5);
        label(dock, x > 0 && stack === 0 ? '◆ LAB CARGO' : 'CARGO', x, y + .38, z + 2.74, 1.95, .36, '#d4e3e5', '#3a4d56');
      }
    }
  }
  for (const z of [-9, -27]) {
    block(dock, 0x465c6b, -13.9, 4.2, z, .34, 8.9, .34);
    block(dock, 0x465c6b, -19, 8.45, z, 11.4, .28, .35);
    block(dock, 0x687987, -18, 6.8, z, .045, 3.1, .045);
  }

  const deckZ = -48;
  block(dock, 0x263c53, 0, -.6, deckZ - 2, 10.8, 1.5, 16);
  block(dock, 0x617681, 0, .045, deckZ - 1.2, 10.7, .16, 14);
  block(dock, 0x849399, 0, .035, -42.7, 3.65, .14, 5.8);
  for (const x of [-1.86, 1.86]) {
    for (const z of [-40.5, -42, -43.55, -45]) block(dock, 0x92a8ac, x, .48, z, .1, .9, .1);
    block(dock, 0x92a8ac, x, .93, -42.75, .11, .11, 4.6);
  }
  block(dock, 0x879da8, 0, 1.5, -54.4, 10, 3, 4.25);
  block(dock, 0x303f54, 0, 3.05, -54.5, 10.7, .21, 4.7);
  label(dock, 'EVACUATION', 0, 2.62, -52.24, 4.65, .58, '#ddf3e8', '#324955');
  for (const x of [-3.55, 3.55]) {
    const cabin = new THREE.Mesh(cube, harborLight);
    cabin.position.set(x, 1.91, -52.25);
    cabin.scale.set(1.7, .56, .06);
    dock.add(cabin);
  }
}

function buildSinkingShip(ship) {
  const hull = new THREE.Group();
  const boat = new THREE.Group();
  ship.add(hull, boat);
  ship.add(new THREE.HemisphereLight(0xaecbd4, 0x5b4a51, 2.15));
  const deckLight = new THREE.DirectionalLight(0xffd1aa, 1.2);
  deckLight.position.set(-6, 8, -4);
  ship.add(deckLight);

  const ocean = new THREE.Mesh(cube, new THREE.MeshBasicMaterial({ color: 0x143446 }));
  ocean.position.set(0, -1.55, -25);
  ocean.scale.set(150, .1, 142);
  ship.add(ocean);
  const reflections = new THREE.MeshBasicMaterial({ color: 0x366775 });
  for (let index = 0; index < 36; index++) {
    const x = (index % 2 ? -1 : 1) * (15 + (index % 5) * 3.8);
    block(ship, reflections, x, -1.48, 7 - index * 1.95, 1.4 + index % 3, .014, .06);
  }
  block(hull, 0x263c49, 0, -.72, -16.65, 27.4, 1.45, 55.7);
  block(hull, 0x52636a, 0, -.09, -16.65, 26.9, .18, 55.2);
  for (const x of [-12.95, 12.95]) {
    for (let z = 9; z > -44; z -= 2.65) {
      block(hull, 0x9eadab, x, .58, z, .11, 1.15, .11);
    }
    for (const y of [.35, 1.12]) block(hull, 0x9eadab, x, y, -16.65, .11, .11, 55.2);
  }

  for (const x of [-6.35, 6.35]) {
    for (const [index, z] of [3.7, -1.45, -6.2].entries()) {
      const color = [0x627a83, 0x8c5552, 0x9a8056][index];
      block(hull, color, x, .57, z, 2.1, .78, 3.5);
      block(hull, color, x, 1.12, z + .35, 1.76, .43, 1.78);
      block(hull, 0x273e51, x, 1.12, z + 1.25, 1.48, .28, .08);
      for (const wheel of [-.86, .86]) {
        for (const axle of [-1.17, 1.17]) block(hull, 0x202b35, x + wheel, .23, z + axle, .47, .46, .58);
      }
      block(hull, 0xc3b080, x, .012, z + 2.14, 2.9, .024, .085);
    }
    for (const z of [-13.4, -17.35, -21.3, -25.25]) {
      block(hull, 0x768287, x * .91, 1.85, z, .25, 3.7, 3.79);
      block(hull, 0x4d6972, x * .887, 1.12, z, .066, 2.15, 1.1);
      block(hull, 0xb5c3c4, x * .88, 1.55, z, .045, .36, .62);
      block(hull, 0x324759, x * .88, .34, z, .085, .53, 3.81);
    }
    for (const z of [-32.2, -36.3, -40.4]) {
      block(hull, 0x6f5846, x, .38, z, 1.4, .76, 1.05);
      block(hull, 0xc4a364, x, .79, z, 1.48, .09, 1.11);
    }
  }

  block(hull, 0x4b616b, 0, 5.72, -19.2, 13.75, .24, 14.85);
  block(hull, 0x7f9097, 0, 7.06, -23.6, 9.6, 2.28, 5.6);
  block(hull, 0x334958, 0, 8.28, -23.6, 10.1, .19, 5.95);
  const bridgeWindow = new THREE.MeshBasicMaterial({ color: 0x8bc1c0 });
  for (const x of [-3.55, -1.8, 0, 1.8, 3.55]) {
    block(hull, bridgeWindow, x, 7.36, -26.43, 1.35, .51, .065);
  }
  block(hull, 0x946050, -3.25, 9.35, -21.9, 1.35, 2.15, 1.25);
  block(hull, 0x3b4650, -3.25, 10.39, -21.9, 1.49, .28, 1.38);
  block(hull, 0x9caaa8, 1.05, 9.48, -24.2, .13, 2.35, .13);
  block(hull, 0x9caaa8, 1.05, 10.19, -24.2, 2.05, .11, .13);

  const lamp = new THREE.MeshBasicMaterial({ color: 0xffad82 });
  for (const [name, z] of [['VEHICLE DECK', -5.4], ['PASSENGER CORRIDOR', -22.5], ['LIFEBOAT DECK', -39.2]]) {
    const y = 5.7;
    for (const x of [-5.45, 5.45]) {
      block(hull, 0x427080, x, y / 2, z, .19, y, .2);
      block(hull, lamp, x, y - .21, z + .16, .36, .22, .19);
    }
    block(hull, 0x435c67, 0, y, z, 11, .15, .25);
    label(hull, name, 0, y + .23, z + .15, 5.15, .65, '#f1e6cf', '#243d4c');
  }
  for (let z = 8; z > -44; z -= 1.55) {
    block(hull, 0xd1b374, 0, .016, z, .12, .032, .75);
  }
  block(hull, 0x90a3a4, 0, -.06, -44.8, 3.25, .13, 4.45);
  for (const x of [-1.64, 1.64]) block(hull, 0xb7c7c5, x, .79, -44.8, .08, .09, 4.45);

  boat.position.z = -48.6;
  block(boat, 0xc57a47, 0, -.37, 0, 4.35, .8, 6.6);
  block(boat, 0xe3a763, 0, .04, 0, 3.65, .12, 5.86);
  for (const x of [-1.94, 1.94]) block(boat, 0xecb772, x, .4, 0, .32, .7, 6.5);
  block(boat, 0x916248, 0, .32, -3.06, 3.45, .62, .35);
  block(boat, 0xf1c58a, 0, .37, -2.2, 3.5, .24, .62);

  const flood = new THREE.Mesh(cube, new THREE.MeshBasicMaterial({
    color: 0x6babc0, transparent: true, opacity: .26, depthWrite: false,
  }));
  flood.position.set(0, .015, -37.2);
  flood.scale.set(25.7, .02, 13.3);
  hull.add(flood);
  return { hull, boat, flood };
}

function buildResearchLab(lab) {
  lab.add(new THREE.HemisphereLight(0xb8b4d5, 0x595048, 2.2));
  const key = new THREE.DirectionalLight(0xffdfc1, 1.15);
  key.position.set(-6, 9, -6);
  lab.add(key);
  const amber = new THREE.MeshBasicMaterial({ color: 0xffbd73 });
  const teal = new THREE.MeshBasicMaterial({ color: 0x89e0ce });
  const red = new THREE.MeshBasicMaterial({ color: 0xfa6d67 });
  const wall = surface(0xeeeee6, .16);
  const wallTrim = surface(0xcdd7d6, .12);
  block(lab, 0x274051, -15.5, -.95, 7, 18, .12, 42);
  const floor = (near, far, y) => block(lab, 0x4b515a, .7, y - .19, (near + far) / 2, 27, .38, near - far);
  floor(16, labLiftZ - 15, 0);
  floor(labLiftZ - 1.65, -89, labLiftHeight);
  block(lab, 0x785d48, -5.5, -.33, 9, 4.3, .65, 5.7);
  for (const x of [-7.38, -3.62]) block(lab, 0xa45c42, x, .25, 9, .45, .55, 5.9);

  for (const x of [-6.45, 6.75]) {
    for (const [i, z] of [2, -8.8, -12.5].entries()) {
      const color = [0x6e5c51, 0x425e67, 0x6c494a][i];
      block(lab, color, x, .96, z, 2.7, 1.92, 3.45);
      for (const rib of [-.9, -.3, .3, .9]) block(lab, 0x94928b, x + rib, .96, z + 1.74, .075, 1.7, .06);
      label(lab, '◆ LAB CARGO', x, 1.53, z + 1.75, 1.8, .38, '#f2dfba', '#394857');
    }
    block(lab, 0x78828a, x * .26, .045, -5, .07, .06, 20);
  }
  for (let z = 5; z > -15; z -= 1.35) block(lab, 0x51483e, 0, .022, z, 4.3, .026, .18);

  for (const [index, name] of stages.slice(labStart).entries()) {
    const stage = index + labStart;
    const z = -stageOffset(stage) - 4.6;
    const y = labFloor(stage);
    const headerHeight = 5.06;
    const light = [amber, teal, teal, red][index];
    for (const x of [-4.9, 4.9]) {
      block(lab, 0x4a535b, x, y + headerHeight / 2, z, .22, headerHeight, .26);
      block(lab, light, x, y + 3.8, z + .15, .27, .22, .08);
    }
    block(lab, 0x4a535b, 0, y + headerHeight, z, 10, .22, .28);
    label(lab, name, 0, y + headerHeight - .06, z + .17, 4.6, .49, '#f0e5cc', '#27323a');
  }
  for (let z = -14; z > -84; z -= 3.8) {
    if (Math.abs(z - labLiftZ) < 2) continue;
    const y = z < labLiftZ ? labLiftHeight : 0;
    const wing = z < labLiftZ && z > -62;
    for (const x of [-6.7, 6.7]) {
      block(lab, z < labLiftZ ? wall : wallTrim, x, y + .64, z, .38, 1.28, 2.45);
      block(lab, wing ? teal : z < -62 ? red : amber, x, y + 1.33, z, .42, .08, 2.15);
      if (wing) {
        block(lab, wall, x * 1.28, y + 1.9, z, 1.25, 3.8, .76);
        block(lab, 0x88aea7, x * 1.28, y + 2.21, z + .4, .88, 1.35, .08);
      }
    }
    block(lab, 0x485661, 0, y + 5.28, z, 12.9, .17, .24);
  }

  for (let stage = labStart; stage < stages.length; stage++) {
    for (const traversing of [false, true]) {
      if (traversing && (stage === labLiftStage || stage === stages.length - 1)) continue;
      const { points, y } = labWalk(stage, traversing);
      for (let i = 1; i < points.length; i++) {
        const [x, z] = points[i - 1];
        const [nextX, nextZ] = points[i];
        const strip = block(lab, 0xbaa573, (x + nextX) / 2, y + .017, (z + nextZ) / 2,
          .093, .025, Math.hypot(nextX - x, nextZ - z));
        strip.rotation.y = Math.atan2(nextX - x, nextZ - z);
      }
      const [x, z] = points[2];
      block(lab, 0x535e63, -x * .68, y + .48, z, 4.2, .96, .54);
      block(lab, amber, -x * .68, y + .98, z, 4.24, .07, .57);
    }
  }

  for (const x of [-2.33, 2.33]) {
    block(lab, wallTrim, x, 4.25, labLiftZ, .21, 8.5, 3.65);
    block(lab, amber, x * .94, 4.25, labLiftZ + .15, .06, 8.5, .065);
  }
  const lift = new THREE.Group();
  lift.position.z = labLiftZ;
  lab.add(lift);
  block(lift, 0x58646d, 0, -.09, 0, 4.55, .18, 3.35);
  block(lift, 0x3a4a54, 0, 2.98, 0, 4.55, .14, 3.35);
  block(lift, teal, 0, 2.887, .1, 1.85, .038, .19);
  label(lift, 'LIFT', 0, 2.78, -1.52, 1.5, .29, '#e3f6ed', '#33434b');
  const gates = [-1, 1].map(sign => block(lift, 0x7a8990, sign, 1.26, -1.58, 1.98, 2.52, .12));

  const lastStage = stages.length - 1;
  const doorZ = -stageOffset(lastStage) - routeDistance(lastStage) - 2;
  for (const x of [-4.7, 4.7]) block(lab, wall, x, labLiftHeight + 2, doorZ, 4.55, 4, .74);
  const door = new THREE.Group();
  door.position.set(0, labLiftHeight + 3.75, doorZ);
  lab.add(door);
  block(door, 0x596268, 0, 1.85, 0, 4.8, 3.7, .32);
  block(door, red, 0, 1.85, .17, 2.6, .075, .035);
  label(door, '◆', 0, 2.45, .18, .62, .62, '#ffbd73', '#39444b');
  block(lab, wallTrim, 0, labLiftHeight + 2, doorZ - 3, 12.7, 4, .4);
  return { door, lift, gates };
}

function buildLabEnding(ending) {
  const flat = color => new THREE.MeshBasicMaterial({ color });
  block(ending, flat(0x4c6576), 0, -.7, -14, 105, .15, 89);
  block(ending, flat(0x2f3e46), 0, -.38, -15, 26, .76, 10);
  block(ending, flat(0x27343b), 1.9, 2.05, -16, 17, 4.1, 6.5);
  block(ending, flat(0x344550), -6.9, 3.2, -16.7, 4.1, 6.4, 5.6);
  block(ending, flat(0x566976), -6.9, 6.43, -16.7, 4.5, .16, 5.8);
  const lights = new THREE.Group();
  ending.add(lights);
  for (const x of [-5, -2, 1, 4, 7]) block(lights, flat(0xffb16d), x, 2.9, -12.73, 1.2, .18, .03);
  for (let i = 0; i < 15; i++) block(ending, flat(0x879098), -17 + i * 2.8, -.61, 4 - i % 4 * 2.3, 1.65, .012, .07);
  const sprites = (canvas, colors) => {
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    return colors.map(tint => {
      const puff = new THREE.Sprite(new THREE.SpriteMaterial({ map, color: tint, transparent: true, depthWrite: false }));
      ending.add(puff);
      return puff;
    });
  };
  const fire = sprites(makeFlameTexture(), [0xffd78c, 0xffb461, 0xffe5ab, 0xff984e, 0xffbd71]);
  const smoke = sprites(makeSmokeTexture(), Array.from({ length: 16 }, (_, index) =>
    [0x5e5b58, 0x7a736e, 0x545454, 0x8a8178][index % 4]));
  return { lights, fire, smoke };
}

function poseLabExplosion(fire, smoke, departure, reduced) {
  const ignition = .65;
  fire.forEach((puff, index) => {
    const age = (departure - ignition - index * .012) / .12;
    puff.visible = !reduced && age >= 0 && age < 1;
    if (!puff.visible) return;
    const x = index - 2;
    puff.position.set(x * (.55 + 1.35 * age), 4.1 + (index % 3) * .48 + age * 1.9, -13.9 + index % 2 * 1.1);
    puff.scale.set(2.6 + age * 5, 2.1 + age * 4.1, 1);
    puff.material.rotation = x * .37;
    puff.material.opacity = .94 * (1 - age);
  });
  smoke.forEach((puff, index) => {
    const emittedAt = ignition + .025 + index * .014;
    const age = THREE.MathUtils.clamp((departure - emittedAt) / (1 - ignition), 0, 1);
    puff.visible = age > 0;
    if (!puff.visible) return;
    const column = index % 4 - 1.5;
    const drift = age * age;
    puff.position.set(column * (1.15 + .9 * age) + 4.3 * drift,
      4.05 + age * (7.3 + index % 3 * 1.9), -14.7 + (index % 3 - 1) * 1.25);
    const size = 1.35 + age * 5.9 + index % 3 * .4;
    puff.scale.set(size * (1 + .35 * age), size * .83, 1);
    puff.material.rotation = column * .43 + drift * .6;
    puff.material.opacity = Math.min(1, age * 13) * (.92 - age * .53);
  });
}

function person(player, type) {
  const body = new THREE.Group();
  const clothing = player ? 0x4d866f : surface(type.shirt, .14);
  const skin = player ? 0xdbba91 : surface(type.skin, .24);
  const knees = [];
  const elbows = [];
  const gear = {};
  const feet = [-.17, .17].map(x => {
    const leg = new THREE.Group();
    leg.position.set(x, .74, 0);
    if (player) {
      const knee = new THREE.Group();
      knee.position.y = -.34;
      leg.add(knee);
      knees.push(knee);
      block(leg, 0x39484a, 0, -.16, 0, .245, .34, .29);
      block(knee, 0x4f625e, 0, -.15, 0, .2, .31, .23);
      block(knee, 0x232d2b, 0, -.30, -.075, .26, .16, .39);
    } else {
      block(leg, 0x334047, 0, -.31, 0, .24, .59, .28);
      block(leg, 0x23302d, 0, -.64, .07, .26, .17, .37);
    }
    body.add(leg);
    return leg;
  });
  block(body, clothing, 0, 1.035, 0, .68, .66, .42);
  block(body, skin, 0, 1.55, 0, .43, .43, .4);
  const arms = [-.435, .435].map((x, index) => {
    const arm = new THREE.Group();
    arm.position.set(x, 1.28, 0);
    if (player) {
      const elbow = new THREE.Group();
      elbow.position.y = -.28;
      arm.add(elbow);
      elbows.push(elbow);
      block(arm, 0x679683, 0, -.1, 0, .24, .29, .27);
      block(elbow, clothing, 0, -.12, 0, .19, .27, .22);
      block(elbow, skin, 0, -.27, 0, .17, .15, .17);
      if (index === 1) {
        for (const key of Object.keys(weapons)) {
          gear[key] = new THREE.Group();
          gear[key].position.set(.015, -.28, -.04);
          elbow.add(gear[key]);
        }
        block(gear.sidearm, 0x30383b, 0, -.12, 0, .16, .32, .18);
        block(gear.sidearm, 0xe3b765, 0, -.24, 0, .135, .09, .13);
        block(gear.beam, 0x455b54, -.13, -.22, 0, .31, .58, .25);
        block(gear.beam, 0x79e9bf, -.13, -.4, -.014, .16, .31, .18);
        block(gear.shotgun, 0x473831, -.03, -.06, 0, .15, .28, .19);
        block(gear.shotgun, 0x78543f, -.03, -.28, 0, .17, .3, .19);
        block(gear.shotgun, 0xb2a9a0, -.03, -.49, 0, .13, .22, .14);
        block(gear.grenade, 0x778596, 0, -.045, 0, .19, .24, .2);
        block(gear.grenade, 0xd0dbff, 0, -.16, 0, .12, .055, .12);
        block(gear.launcher, 0x665189, 0, -.32, 0, .27, .8, .27);
        block(gear.launcher, 0xd1ade0, 0, -.64, 0, .31, .18, .31);
        block(gear.flame, 0x7b543f, 0, -.29, 0, .22, .69, .24);
        block(gear.flame, 0xdd7b52, .1, -.13, 0, .25, .25, .28);
      }
    } else {
      block(arm, clothing, 0, -.19, 0, .2, .43, .24);
      block(arm, skin, 0, -.425, 0, .17, .17, .22);
    }
    body.add(arm);
    return arm;
  });
  if (player) {
    body.rotation.order = 'YXZ';
    block(body, 0xc89242, 0, 1.63, .003, .52, .24, .48);
    block(body, 0x27453c, 0, 1.045, .26, .54, .5, .23);
    block(body, 0xc7dbad, 0, 1.125, .383, .29, .065, .019);
    block(body, 0xc7dbad, 0, 1.125, .386, .06, .23, .02);
  } else {
    for (const x of [-.11, .11]) block(body, 0x462a32, x, 1.588, .212, .061, .044, .023);
    block(body, 0x462a32, 0, 1.465, .211, .15, .041, .023);
    body.scale.setScalar(type.scale);
  }
  return { body, feet, arms, knees, elbows, gear };
}

function runnerModel() {
  const body = new THREE.Group();
  const hide = surface(0x854550, .19);
  const skin = surface(0xc68a78, .13);
  const bone = surface(0xdec287, .26);
  block(body, hide, 0, .61, -.16, .51, .43, 1.06);
  block(body, skin, 0, .69, .31, .57, .41, .4);
  block(body, skin, 0, .8, .59, .37, .33, .38).rotation.x = -.22;
  block(body, hide, 0, .75, .85, .26, .19, .29);
  block(body, 0x25232a, 0, .77, 1.01, .21, .15, .075);
  const jaw = new THREE.Group();
  jaw.position.set(0, .65, .58);
  body.add(jaw);
  block(jaw, hide, 0, -.015, .23, .25, .092, .35);
  for (const x of [-.09, .09]) block(jaw, bone, x, .02, .34, .045, .075, .05);
  for (const side of [-1, 1]) {
    block(body, hide, side * .14, 1.005, .52, .11, .22, .1).rotation.z = -side * .3;
    block(body, surface(0xffa052, .7), side * .16, .846, .74, .07, .065, .05);
    for (const z of [-.36, -.2, -.04]) {
      block(body, bone, side * .258, .59, z, .044, .235, .054).rotation.x = -.25;
    }
  }
  block(body, hide, 0, .6, -.78, .105, .12, .48).rotation.x = -.46;
  const legs = front => [-.19, .19].map(x => {
    const leg = new THREE.Group();
    leg.position.set(x, .55, front ? .3 : -.5);
    block(leg, hide, 0, -.15, 0, .16, .32, .18).rotation.x = front ? .07 : -.38;
    block(leg, skin, 0, -.36, front ? 0 : -.09, .12, .25, .12);
    block(leg, 0x3d2d37, 0, -.49, front ? .05 : -.04, .15, .115, .21);
    body.add(leg);
    return leg;
  });
  return { body, feet: legs(false), arms: legs(true), jaw };
}

function enemyModel(key) {
  if (key === 'runner') return runnerModel();
  const model = person(false, monsters[key]);
  const { body, arms } = model;
  if (key === 'brute') {
    body.scale.set(1.75, 1.58, 1.55);
    block(body, surface(0xa1732f, .2), 0, 1.2, 0, .88, .51, .54);
    block(body, 0x695038, 0, 1.02, .3, .51, .38, .08);
    for (const [index, arm] of arms.entries()) {
      const side = index ? 1 : -1;
      arm.position.x = side * .52;
      block(arm, 0x7c5b32, side * .045, -.075, 0, .34, .32, .42);
      block(arm, 0xc09a58, side * .025, -.32, .015, .27, .26, .34);
    }
  } else if (key === 'spitter') {
    const sac = surface(0xa1ef68, .55);
    block(body, 0x634780, 0, 1.35, -.23, .57, .44, .33).rotation.x = -.26;
    block(body, sac, 0, 1.34, .29, .31, .33, .25);
    block(body, 0x455c38, 0, 1.485, .31, .29, .11, .2);
    for (const x of [-.13, .13]) block(body, sac, x, 1.30, -.395, .09, .23, .054);
  } else if (key === 'sniper') {
    block(body, 0x433f69, 0, 1.77, -.015, .48, .13, .44);
    block(body, surface(0xff775a, .45), 0, 1.59, .228, .38, .073, .08);
    block(body, 0x37384c, 0, 1.12, -.255, .47, .57, .24);
  } else {
    block(body, 0xead18e, .02, 1.1, .224, .46, .085, .026).rotation.z = -.42;
    block(arms[0], 0x71523f, -.02, -.1, 0, .24, .26, .27);
  }
  return model;
}

const weaponPoses = {
  sidearm: { right: 1.12, left: .66, elbow: .39, recoil: .35, lean: .02 },
  beam: { right: .9, left: 1.04, elbow: .76, recoil: .09, lean: .14 },
  shotgun: { right: 1.29, left: 1, elbow: .44, recoil: .84, lean: .09 },
  grenade: { right: .64, left: .72, elbow: .79, recoil: .37, lean: .04 },
  launcher: { right: 1.14, left: .92, elbow: .55, recoil: .94, lean: .11 },
  flame: { right: 1.05, left: 1.04, elbow: .64, recoil: .05, lean: .13 },
};

const interludeShots = [
  { actor: [1.45, 0, 4.6], eye: [-2.35, 2.35, 10.5], move: [1.15, -.3, -1.45], focus: [.25, 1.23, 3.7], turn: [-.6, .45] },
  { actor: [1.7, 0, -1.1], eye: [-2.9, 2.4, 5.8], move: [1.5, -.2, -1.45], focus: [.3, 1.3, -2.25], turn: [-1.45, -.65] },
  { actor: [1.45, 0, -.7], eye: [-2.15, 2.2, 5.9], move: [.95, -.33, -1.65], focus: [.2, 1.16, -1.8], turn: [-.85, -.35] },
  { actor: [-3.1, 0, 8.85], eye: [-7, 2.65, 14.6], move: [.85, -.4, -1.25], focus: [-4.4, 1.12, 7.65], turn: [-.65, -.3] },
];

function poseAffectedEnemy(model, burning, time, id, reduced) {
  const { body, feet, arms, jaw } = model;
  const beat = reduced ? 0 : Math.sin(time * (burning ? 13 : 8) + id);
  const twitch = reduced ? 0 : Math.cos(time * 17 + id);
  body.rotation.x = burning ? .21 + .09 * twitch : .14;
  body.rotation.z = beat * (burning ? .17 : .21);
  if (jaw) {
    body.position.y -= burning ? .12 - Math.abs(beat) * .045 : .13;
    jaw.rotation.x = burning ? .28 + Math.abs(twitch) * .14 : .16;
  }
  feet.forEach((leg, index) => { leg.rotation.x = .12 + (index ? 1 : -1) * beat * (jaw ? .18 : .08); });
  arms.forEach((arm, index) => {
    const side = index ? 1 : -1;
    arm.rotation.x = burning ? (jaw ? -.3 : -1.38) + side * beat * .48 : -.58 + side * twitch * .14;
    arm.rotation.z = side * (burning ? .31 + .13 * twitch : .2);
  });
}

function posePlayer(player, run, motion, reduced, moveDirection, aiming, target) {
  const runDirection = aiming ? 0 : moveDirection;
  const route = motion?.travel !== undefined;
  const leaving = motion?.exit !== undefined;
  const traversing = motion?.traverse !== undefined;
  const afloat = leaving && isShip(run.stage) && motion.exit >= .68;
  const phase = motion?.labPose?.stride ?? (route ? motion.travel * 6 : run.stride);
  const routeGait = motion?.labPose?.gait ?? (leaving ? motion.exit > (isShip(run.stage) ? .12 : .22) && motion.exit < 1 && !afloat ? .9 : 0
    : traversing ? Math.sin(motion.traverse * Math.PI) * .9
    : route ? Math.sin(Math.PI * motion.travel / routeDistance(run.stage)) * .86 : 0);
  const gait = reduced ? 0 : route ? routeGait : moveDirection ? run.gait : 0;
  const sway = Math.sin(phase);
  const { right, left, elbow, recoil: weight, lean } = weaponPoses[run.weapon];
  const recoil = reduced ? 0 : run.recoil / .18 * weight;
  const loadingRatio = run.reload > 0 ? run.reload / reloadTime(run) : 0;
  const loading = (reduced ? Number(loadingRatio > 0) * .5 : Math.sin(loadingRatio * Math.PI)) + (motion?.swap ?? 0);
  const swing = run.melee ? reduced ? .4 : Math.sin(run.melee * Math.PI / punchDuration) : 0;
  const elevationPitch = target?.row === 'upper' ? .24 : target?.type === 'runner' ? -.28 : 0;
  player.body.position.y += Math.abs(sway) * gait * .075;
  player.body.rotation.y = motion?.labPose?.yaw ?? (angleOf(motion?.view ?? run.view) - runDirection * Math.PI / 2);
  player.body.rotation.x = (runDirection ? -.17 : lean) * gait - recoil * .32;
  player.body.rotation.z = reduced ? 0 : sway * gait * .055 - swing * .15;
  player.feet.forEach((leg, index) => {
    const side = index ? 1 : -1;
    leg.rotation.z = side * .09 + (aiming ? sway * gait * .36 : 0);
    leg.rotation.x = sway * gait * side * (runDirection ? .76 : route ? .46 : .16);
    player.knees[index].rotation.x = Math.max(0, -sway * side) * gait * (runDirection ? .95 : .55) + .04;
  });
  player.arms[0].rotation.x = left + elevationPitch + loading * .67 + swing * 1.06;
  player.arms[0].rotation.z = .2 + loading * .47 - swing * .46;
  player.arms[1].rotation.x = right + elevationPitch + recoil - loading * .61 + swing * .85;
  player.arms[1].rotation.z = -.11 + recoil * .27 + swing * .72;
  player.elbows[0].rotation.x = .59 + loading * .74 - swing * .51;
  player.elbows[1].rotation.x = elbow - swing * .45 + loading * .65;
  player.elbows.forEach(joint => { joint.rotation.z = 0; });
  player.gear.sidearm.rotation.set(0, 0, 0);
  if ((runDirection || route) && !run.reload) {
    const carry = Math.abs(sway) * gait * .08;
    if (run.weapon === 'sidearm') {
      player.arms[0].rotation.set(.18 + carry, 0, .58);
      player.arms[1].rotation.set(.16 + carry, 0, -.58);
      player.elbows[0].rotation.set(.28, 0, .15);
      player.elbows[1].rotation.set(.19, 0, -.15);
      player.gear.sidearm.rotation.set(-.13, 0, .64);
    } else {
      player.arms[0].rotation.x = .83 + carry;
      player.arms[1].rotation.x = .91 + carry;
      player.elbows[0].rotation.x = .66;
      player.elbows[1].rotation.x = elbow;
    }
  }
  for (const [name, model] of Object.entries(player.gear)) model.visible = name === run.weapon && !run.melee;
}

function fadeModel(model, opacity) {
  if (!model.fadeMaterials) {
    const copies = new Map();
    model.body.traverse(mesh => {
      if (!mesh.isMesh) return;
      if (!copies.has(mesh.material)) copies.set(mesh.material, mesh.material.clone());
      mesh.material = copies.get(mesh.material);
    });
    model.fadeMaterials = [...copies.values()];
  }
  for (const material of model.fadeMaterials) {
    const transparent = opacity < 1;
    if (material.transparent !== transparent) {
      material.transparent = transparent;
      material.depthWrite = !transparent;
      material.needsUpdate = true;
    }
    material.opacity = opacity;
  }
}

export function createScene(canvas, overlay, reducedMotion) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'low-power' });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scenePixelLimit = matchMedia('(pointer: coarse)').matches ? 1.35 : 1.65;
  renderer.setPixelRatio(Math.min(devicePixelRatio, scenePixelLimit));
  const scene = new THREE.Scene();
  const marketSky = new THREE.Color(0x263731);
  const dockSky = new THREE.Color(0x101d33);
  const shipSky = new THREE.Color(0x142938);
  const marketFog = new THREE.Fog(0x263b34, 12, 30);
  const dockFog = new THREE.Fog(0x192b42, 27, 64);
  const shipFog = new THREE.Fog(0x213847, 22, 65);
  const labSky = new THREE.Color(0x222b3a);
  const labFog = new THREE.Fog(labSky, 20, 60);
  const dawnSky = new THREE.Color(0xb8a09a);
  const camera = new THREE.PerspectiveCamera(45, 1, .1, 100);
  const market = new THREE.Group();
  const dock = new THREE.Group();
  const ship = new THREE.Group();
  const lab = new THREE.Group();
  const ending = new THREE.Group();
  scene.add(market, dock, ship, lab, ending);
  buildShop(market);
  createDisplayTables(market);
  const { sections, shutter } = buildSections(market);
  buildNightDock(dock);
  const { hull, boat, flood } = buildSinkingShip(ship);
  const { door: labDoor, lift, gates } = buildResearchLab(lab);
  const { lights: yardLights, fire: labFire, smoke: labSmoke } = buildLabEnding(ending);
  batchStaticBlocks(market);
  batchStaticBlocks(dock);
  batchStaticBlocks(ship);
  batchStaticBlocks(lab);
  batchStaticBlocks(ending);
  const occluders = [
    ...backgroundOccluders(market, sections, shutter),
    ...backgroundOccluders(dock, [], null),
    ...backgroundOccluders(ship, [], null),
    ...backgroundOccluders(lab, [], null),
  ];
  let zoneOffset = 0;
  let zoneFloor = 0;
  const world = (view, x, y, z, travel = 0) => worldPosition(view, x, y + zoneFloor, z, travel + zoneOffset);
  const curve = (points, y) => new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, y, z)));
  const labRoutes = stages.slice(labStart).map((_, index) => [false, true].map(traversing => {
    const { points, y } = labWalk(index + labStart, traversing);
    return curve(points, y);
  }));
  const liftEntry = curve([[0, labLiftZ + 6], [0, labLiftZ + 5.3], [-2.35, labLiftZ + 4.5],
    [-2.05, labLiftZ + 2.35], [0, labLiftZ + 1.1], [0, labLiftZ]], 0);
  const liftExit = curve([[0, labLiftZ], [0, labLiftZ - 2.2], [0, labLiftZ - 6]], labLiftHeight);

  const player = person(true);
  const infection = block(player.elbows[1], 0x596952, .078, -.273, .02, .022, .106, .103);
  const enemyActors = new THREE.Group();
  scene.add(player.body, enemyActors);
  const handgunMuzzle = new THREE.Vector3();
  const flameAnchor = new THREE.Vector3();
  const handgunTracerOffsets = new WeakMap();
  const enemies = new Map();
  const closeEye = new THREE.Vector3();
  const closeFocus = new THREE.Vector3();
  const closeTarget = new THREE.Vector3();
  let firstGrappleYaw;
  let closeYaw = 0;
  const eye = new THREE.Vector3();
  const focus = new THREE.Vector3();
  const samples = [
    { x: 0, y: .55 }, { x: -.27, y: 1.08 }, { x: .27, y: 1.08 }, { x: 0, y: 1.62 },
  ].map(sample => ({ ...sample, ray: new THREE.Ray(), distance: 0 }));
  const cameraRight = new THREE.Vector3();
  const intersection = new THREE.Vector3();
  const movedBounds = new THREE.Box3();
  const shutterOffset = new THREE.Vector3();
  const hiddenMatrix = new THREE.Matrix4().makeTranslation(0, -1000, 0);
  const context = overlay.getContext('2d');
  let flameTexture;
  let flameRun;
  let flamePuffs = [];
  let flameEmission = 1;
  let statusTime = 0;
  let width = 0;
  let height = 0;

  function drawInterlude(run, chapter, progress) {
    const { actor, eye, move, focus, turn } = interludeShots[chapter];
    enemyActors.visible = false;
    const ease = THREE.MathUtils.smoothstep(progress, 0, 1);
    camera.position.set(eye[0] + move[0] * ease, eye[1] + move[1] * ease, eye[2] + move[2] * ease);
    camera.lookAt(...focus);
    player.body.position.set(...actor);
    posePlayer(player, run, null, true, 0, false, null);
    player.body.rotation.y = turn[0] + turn[1] * ease;
    const inspectHand = THREE.MathUtils.smoothstep(progress, .08, .72);
    player.arms[0].rotation.set(chapter >= 2 ? -inspectHand * 1.15 : -.33, 0, .22);
    player.elbows[0].rotation.x = chapter >= 2 ? -inspectHand * .84 : -.65;
    player.arms[1].rotation.set(chapter === 0 ? -.48 : -.25, 0, -.14);
    player.elbows[1].rotation.x = -.58;
    player.body.rotation.x = chapter >= 2 ? .16 * inspectHand : 0;
    if (chapter >= 2) player.gear[run.weapon].visible = false;
    renderer.render(scene, camera);
    context.clearRect(0, 0, width, height);
  }

  function labPose(run, motion) {
    const { progress, lift: riding } = motion.labWalk;
    const smooth = (from, to) => THREE.MathUtils.smoothstep(progress, from, to);
    let path = labRoutes[run.stage - labStart][Number(motion.traverse !== undefined)];
    let position = path.getPointAt(smooth(0, 1));
    let tangent = path.getTangentAt(smooth(0, 1));
    let gait = .84 * Math.sin(Math.PI * progress) ** .35;
    let stride = smooth(0, 1) * path.getLength() * 5.2;
    let cameraNear = .55 * Math.sin(Math.PI * progress);
    if (riding) {
      const steppingIn = progress < .39;
      const steppingOut = progress > .8;
      path = steppingIn ? liftEntry : liftExit;
      const step = steppingIn ? smooth(0, .39) : smooth(.8, 1);
      position = path.getPointAt(step);
      tangent = path.getTangentAt(step);
      gait = steppingIn || steppingOut ? .8 * Math.sin(Math.PI * step) ** .32 : 0;
      stride = step * path.getLength() * 5.2;
      cameraNear = smooth(0, .39) * (1 - smooth(.8, 1));
      if (!steppingOut) position.y = labLiftHeight * smooth(.46, .72);
    }
    const yaw = Math.atan2(-tangent.x, -tangent.z);
    const align = 1 - smooth(0, .17);
    const start = world(run.view, run.x, 0, playerDepth + run.depth, run.travel);
    position.lerp(start, align);
    return { position, yaw: yaw + angleOf(motion.view) * align, gait, stride, cameraNear };
  }

  function resize(nextWidth, nextHeight) {
    width = nextWidth;
    height = nextHeight;
    renderer.setSize(width, height, false);
    const scale = Math.min(devicePixelRatio, 1.65);
    overlay.width = Math.round(width * scale);
    overlay.height = Math.round(height * scale);
    context.setTransform(scale, 0, 0, scale, 0, 0);
    camera.aspect = width / Math.max(1, height);
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(.635 / camera.aspect));
    camera.updateProjectionMatrix();
  }

  function updateCamera(run, entry, motion, bout, closeup, reloadCloseup, dt) {
    if (closeup === 0) firstGrappleYaw = undefined;
    if (motion?.defeat !== undefined) {
      const progress = THREE.MathUtils.smoothstep(motion.defeat, 0, .55);
      const z = playerDepth + run.depth;
      const position = world(run.view, run.x + 3.65, 4.15, z + 3.55, run.travel);
      const target = world(run.view, run.x - .7, .86 - progress * .48, z, run.travel);
      camera.position.copy(position);
      camera.lookAt(target.x, target.y, target.z);
      camera.updateMatrixWorld();
      return;
    }
    if (motion?.labPose) {
      const { position, yaw, cameraNear } = motion.labPose;
      const distance = THREE.MathUtils.lerp(7.6, 2.65, cameraNear);
      camera.position.set(position.x + Math.sin(yaw) * distance, position.y + THREE.MathUtils.lerp(4.7, 2.58, cameraNear),
        position.z + Math.cos(yaw) * distance);
      const look = THREE.MathUtils.lerp(7.4, 2.35, cameraNear);
      camera.lookAt(position.x - Math.sin(yaw) * look, position.y + 1.05, position.z - Math.cos(yaw) * look);
      camera.updateMatrixWorld();
      return;
    }
    const x = reducedMotion.matches ? 0 : run.cameraX;
    const approach = (1 - entry) ** 2;
    const travel = motion?.travel ?? run.travel;
    const view = motion?.view ?? run.view;
    const wideEye = world(view, x - approach * 1.05, 4.7 + approach * .4, 12 + approach * 1.55, travel);
    const wideFocus = world(view, x, 1.05, -3, travel);
    eye.set(wideEye.x, wideEye.y, wideEye.z);
    focus.set(wideFocus.x, wideFocus.y, wideFocus.z);
    if (ship.visible && motion?.exit > .68) {
      const swing = THREE.MathUtils.smoothstep(motion.exit, .68, .87);
      const angle = swing * Math.PI * .77;
      const orbit = world(0, Math.sin(angle) * 7.35, THREE.MathUtils.lerp(4.7, 2.85, swing),
        playerDepth + Math.cos(angle) * 7.6, travel);
      const lookBack = world(0, 0, 1.28, playerDepth + 8.8, travel);
      eye.set(orbit.x, orbit.y, orbit.z);
      focus.lerp(lookBack, swing);
    }
    if (reloadCloseup > 0) {
      const z = playerDepth + run.depth;
      const ease = reloadCloseup ** 2 * (3 - 2 * reloadCloseup);
      const angle = ease * Math.PI * .43;
      const distance = THREE.MathUtils.lerp(12 - z, 4.15, ease);
      const centerX = THREE.MathUtils.lerp(x, run.x, ease);
      const orbit = world(view, centerX + Math.sin(angle) * distance,
        THREE.MathUtils.lerp(4.7, 2.65, ease), z + Math.cos(angle) * distance, travel);
      const nearFocus = world(view, run.x + .22, 1.11, z - .23, travel);
      eye.set(orbit.x, orbit.y, orbit.z);
      focus.lerp(nearFocus, ease);
    }
    if (bout) {
      const { protagonist, opponent, yaw, aimHeight } = bout;
      const firstGrip = firstGrappleYaw === undefined;
      if (firstGrip) firstGrappleYaw = closeYaw = yaw;
      const turn = yaw - firstGrappleYaw;
      const shortestTurn = Math.atan2(Math.sin(turn), Math.cos(turn));
      const maxTurn = THREE.MathUtils.degToRad(10);
      const targetYaw = firstGrappleYaw + THREE.MathUtils.clamp(shortestTurn, -maxTurn, maxTurn);
      const blend = firstGrip || reducedMotion.matches ? 1 : 1 - Math.exp(-dt / .12);
      closeYaw = THREE.MathUtils.lerp(closeYaw, targetYaw, blend);
      closeFocus.lerp(closeTarget.set((protagonist.x + opponent.x) / 2,
        protagonist.y + 1.02 + (aimHeight - 1.03) * .55, (protagonist.z + opponent.z) / 2), blend);
      const { x, z } = closeFocus;
      const heightOffset = (closeFocus.y - protagonist.y - 1.02) / .55;
      const distance = 3.25 + Math.max(0, heightOffset) * .75;
      const sin = Math.sin(closeYaw);
      const cos = Math.cos(closeYaw);
      closeEye.set(x + cos * distance + sin * 1.55, protagonist.y + 2.05 + heightOffset * .35,
        z - sin * distance + cos * 1.55);
    }
    const easing = closeup ** 2 * (3 - 2 * closeup);
    camera.position.copy(eye.lerp(closeEye, easing));
    camera.lookAt(focus.lerp(closeFocus, easing));
    if (run.grappleShake > 0 && !reducedMotion.matches) {
      const remaining = run.grappleShake / grappleShakeDuration;
      const phase = (1 - remaining) * Math.PI * 4;
      camera.translateX(Math.cos(phase) * remaining ** 2 * .11);
      camera.translateY(Math.sin(phase + .4) * remaining ** 2 * .07);
    }
    camera.updateMatrixWorld();
  }

  function clearPlayerSightline(sinking) {
    cameraRight.setFromMatrixColumn(camera.matrixWorld, 0);
    for (const sample of samples) {
      const { ray } = sample;
      ray.origin.copy(camera.position);
      ray.direction.copy(player.body.position).addScaledVector(cameraRight, sample.x);
      ray.direction.y += sample.y;
      ray.direction.sub(ray.origin);
      sample.distance = ray.direction.lengthSq();
      ray.direction.normalize();
    }
    shutterOffset.y = shutter.position.y;
    for (const entry of occluders) {
      const { root, group, mesh, index, matrix, bounds, moving } = entry;
      const box = moving ? movedBounds.copy(bounds).translate(shutterOffset) : bounds;
      const hidden = root.visible && group.visible && !(root === ship && sinking) && samples.some(({ ray, distance }) =>
        box.containsPoint(ray.origin)
        || (ray.intersectBox(box, intersection) !== null && ray.origin.distanceToSquared(intersection) < distance));
      if (entry.hidden === hidden) continue;
      entry.hidden = hidden;
      if (matrix) {
        mesh.setMatrixAt(index, hidden ? hiddenMatrix : matrix);
        mesh.instanceMatrix.needsUpdate = true;
      } else mesh.visible = !hidden;
    }
  }

  function project(run, x, y, z, view = run.view) {
    const position = world(view, x, y, z, run.travel);
    return projectWorld(position.x, position.y, position.z);
  }

  function projectWorld(x, y, z) {
    point.set(x, y, z).project(camera);
    return { x: (point.x + 1) * width / 2, y: (1 - point.y) * height / 2, visible: point.z >= -1 && point.z <= 1 };
  }

  function visibleTargets(run) {
    return new Set(run.enemies.filter(enemy => {
      const point = project(run, enemy.x, enemyAimHeight(enemy), enemy.z, enemy.view);
      return point.visible && point.x >= 0 && point.x <= width && point.y >= 0 && point.y <= height;
    }).map(enemy => enemy.id));
  }

  function drawActors(run, entry, motion, moveDirection, aiming, grappler, bout, target) {
    const defeat = motion?.defeat;
    const reduced = reducedMotion.matches;
    const traveling = motion?.travel !== undefined;
    const leaving = motion?.exit !== undefined;
    const traversing = motion?.traverse !== undefined;
    const distance = routeDistance(run.stage);
    const playerPosition = motion?.labPose?.position ?? world(run.view, run.x, 0, playerDepth + run.depth, run.travel);
    if (!motion?.labPose && (leaving || traversing)) {
      const center = Math.min(1, leaving ? motion.exit / (isShip(run.stage) ? .12 : .22) : motion.traverse * 4);
      playerPosition.x *= 1 - center;
      playerPosition.z += (playerDepth - run.travel - zoneOffset - playerPosition.z) * center - (motion.travel - run.travel);
      if (leaving && isShip(run.stage) && motion.exit >= .68) playerPosition.y += .115;
    } else if (!motion?.labPose && traveling) {
      const progress = motion.travel / distance;
      playerPosition.x *= 1 - progress;
      playerPosition.z += (playerDepth - distance - zoneOffset - playerPosition.z) * progress;
    }
    const arriving = traversing || motion?.arrival !== undefined ? run.incoming : [];
    const crowd = defeat === undefined ? null : [...run.enemies].sort((a, b) => {
      const first = radarPosition(run, a);
      const second = radarPosition(run, b);
      return Math.hypot(first.x, first.depth) - Math.hypot(second.x, second.depth) || a.id - b.id;
    });
    const labArrival = motion?.labWalk ? THREE.MathUtils.smoothstep(motion.labWalk.progress, motion.labWalk.lift ? .8 : .74, 1) : null;
    const waveEntrance = labArrival ?? (traversing ? THREE.MathUtils.clamp((motion.traverse - .16) / .84, 0, 1) : motion?.arrival);
    const visible = [...run.enemies, ...arriving, ...run.fallen];
    const current = new Set(visible.map(enemy => enemy.id));
    for (const [id, model] of enemies) {
      if (current.has(id)) continue;
      enemyActors.remove(model.body);
      if (model.perch) enemyActors.remove(model.perch);
      for (const material of model.fadeMaterials ?? []) material.dispose();
      enemies.delete(id);
    }
    for (const enemy of visible) {
      const incoming = arriving.includes(enemy);
      const entrance = incoming ? waveEntrance : run.stage > 0 ? entry : 1;
      if (!enemies.has(enemy.id)) {
        const model = enemyModel(enemy.type);
        if (enemy.type === 'sniper') {
          model.perch = new THREE.Group();
          block(model.perch, 0x556760, 0, -.12, 0, 1.52, .2, 1.2);
          for (const x of [-.54, .54]) block(model.perch, 0x354742, x, -1.15, .38, .15, 2.19, .16);
          enemyActors.add(model.perch);
          block(model.arms[1], 0x273b3c, 0, -.49, .15, .15, .29, .54);
          block(model.arms[1], 0xd6b771, 0, -.36, .24, .06, .06, .17);
        }
        enemies.set(enemy.id, model);
        enemyActors.add(model.body);
      }
      const model = enemies.get(enemy.id);
      const { body, feet, arms } = model;
      const fallen = enemy.fall !== undefined;
      const bypassed = motion?.arrival !== undefined && !incoming && !fallen;
      const delay = (enemy.id % 4) * .045;
      const walk = !fallen && entrance < 1 ? THREE.MathUtils.clamp((entrance - delay) / (1 - delay), 0, 1) : 1;
      const remaining = 1 - THREE.MathUtils.smoothstep(walk, 0, 1);
      const side = (enemy.x === 0 ? enemy.id % 2 ? 1 : -1 : Math.sign(enemy.x));
      const elevated = enemy.row === 'upper';
      const back = elevated ? -.7 : enemy.view === 0 ? Math.min(-.45, Math.max(-3.7, -10.4 - enemy.z))
        : Math.min(0, Math.max(-.85, -8.6 - enemy.z));
      const across = side * (elevated ? .32 : enemy.view === 0 ? .72 : 1.2);
      const stride = reducedMotion.matches ? 0 : bypassed
        ? Math.sin((enemy.age + motion.arrival * 1.4) * 9 + enemy.id) * .48 : entrance < 1
        ? Math.sin(walk * Math.PI * (elevated ? 4 : 9) + enemy.id) * Math.sin(walk * Math.PI) * .62
        : Math.sin(enemy.age * 7 + enemy.id) * .42;
      const blast = enemy.blastFlight;
      const fallTime = enemyFallDuration(enemy);
      const flight = fallen ? Math.min(1, enemy.fall / fallTime) : 0;
      const land = reducedMotion.matches && fallen ? 1 : flight;
      const travelFraction = 1 - (1 - land) ** 2;
      const jump = blast ? (reducedMotion.matches && fallen ? 0 : enemyBlastHeight(enemy)) : Math.sin(land * Math.PI) * .56;
      const blastX = fallen && blast ? blast.dx * travelFraction : 0;
      const push = fallen ? blast ? -blast.dz * travelFraction : .24 + 1.05 * travelFraction : 0;
      const nextStage = run.stage + 1;
      const travel = fallen ? enemy.travel : incoming ? traversing ? stageOffset(nextStage) - zoneOffset : distance : run.travel;
      const floorChange = incoming && traversing && isLab(run.stage) ? labFloor(nextStage) - zoneFloor : 0;
      const position = world(enemy.view, enemy.x + blastX + across * remaining,
        floorChange + elevation[enemy.row] + (enemy.tableLift ?? 0) * (1 - land) + jump + land * .18 - (elevated ? .8 * remaining : 0),
        enemy.z - push + back * remaining, travel);
      let yaw = model.facing ?? angleOf(enemy.view);
      if (!fallen) {
        const dx = playerPosition.x - position.x;
        const dz = playerPosition.z - position.z;
        if (Math.hypot(dx, dz) > .01) yaw = Math.atan2(dx, dz);
      }
      if (bypassed) {
        const side = Math.sign(position.x) || (enemy.id % 2 ? 1 : -1);
        const behind = world(0, side * 7.8, position.y, playerDepth + 3.05, distance);
        const pass = THREE.MathUtils.smootherstep(motion.arrival, .06, .88);
        const facing = Math.atan2(behind.x - position.x, behind.z - position.z);
        const turn = facing - yaw;
        yaw += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, pass * 3);
        position.x = THREE.MathUtils.lerp(position.x, behind.x, pass);
        position.z = THREE.MathUtils.lerp(position.z, behind.z, pass);
      }
      if (model.perch) {
        const base = world(enemy.view, enemy.lane, elevation[enemy.row] + floorChange, enemy.z, travel);
        model.perch.position.set(base.x, base.y, base.z);
        model.perch.rotation.y = angleOf(enemy.view);
      }
      const crowdIndex = !fallen && crowd ? crowd.indexOf(enemy) : -1;
      if (crowdIndex >= 0) {
        const front = Math.min(crowd.length, 5);
        const inside = crowdIndex < front;
        const angle = inside ? .43 + crowdIndex * 2 * Math.PI / front : crowdIndex * 2.4;
        const radius = inside ? 1.22 : 2.25 + .33 * Math.floor((crowdIndex - front) / 5);
        const start = .1 + Math.min(crowdIndex, 7) * .034;
        const gather = reduced ? 1 : THREE.MathUtils.smoothstep(defeat, start, start + .43);
        const lean = reduced ? 1 : THREE.MathUtils.smoothstep(gather, .66, 1);
        const around = world(run.view, run.x - .72 + Math.cos(angle) * radius, 0,
          playerDepth + run.depth + Math.sin(angle) * radius, run.travel);
        const center = world(run.view, run.x - .72, 0, playerDepth + run.depth, run.travel);
        body.position.set(THREE.MathUtils.lerp(position.x, around.x, gather), THREE.MathUtils.lerp(position.y, around.y, gather),
          THREE.MathUtils.lerp(position.z, around.z, gather));
        const pace = reduced ? 0 : Math.sin(defeat * 33 - crowdIndex) * Math.sin(Math.PI * gather);
        const dip = reduced ? 0 : Math.sin(defeat * 29 + crowdIndex * 1.7) * lean;
        body.rotation.set(0, Math.atan2(center.x - body.position.x, center.z - body.position.z), 0);
        body.rotateX((inside ? model.jaw ? .35 : .9 : .25) * lean + dip * .14);
        body.rotateZ(pace * .07);
        body.position.y += Math.abs(pace) * .08 - lean * (inside && !model.jaw ? .38 : .08);
        feet.forEach((leg, index) => { leg.rotation.x = (index ? 1 : -1) * pace * .75 - lean * .22; });
        arms.forEach((arm, index) => {
          arm.rotation.x = model.jaw ? -.5 * lean : -.48 - lean * (inside ? .72 : .34) + (index ? 1 : -1) * dip * .2;
          arm.rotation.z = 0;
        });
        if (model.jaw) model.jaw.rotation.x = .12 + lean * .25 + .12 * dip;
        continue;
      }
      model.facing = yaw;
      body.position.set(position.x, position.y, position.z);
      body.rotation.y = yaw;
      const spin = blast && !reducedMotion.matches ? (fallen ? land : blast.age / blast.duration) : 0;
      const roll = spin * (enemy.id % 2 ? 2.1 : -2.1);
      if (fallen) {
        fadeModel(model, 1 - THREE.MathUtils.smoothstep(enemy.fall, fallTime + .12, defeatedLifetime));
      } else if (model.fadeMaterials) fadeModel(model, 1);
      const burnStunned = isBurnStunned(enemy);
      const dazed = enemy.dizzyRemaining > 0;
      if (!fallen && !blast && (burnStunned || dazed)) {
        poseAffectedEnemy(model, burnStunned, statusTime, enemy.id, reducedMotion.matches);
        continue;
      }
      if (model.jaw) {
        const pounce = enemy.attack || enemy === grappler || enemy.tableAction?.vault;
        const gait = reducedMotion.matches || fallen ? 0 : Math.sin(enemy.age * 13 + enemy.id) * (entrance < 1 ? Math.abs(stride) : .78);
        const flinch = enemy.hit / hitDuration;
        if (enemy === grappler) body.rotation.y = bout.yaw;
        body.position.y += Math.abs(gait) * .1;
        body.rotation.x = fallen ? -.6 * land - spin * Math.PI * 2 : pounce ? -.18 : .08 * gait - .2 * flinch - spin * .8;
        body.rotation.z = fallen ? land * 1.42 + roll : roll * .4;
        model.jaw.rotation.x = pounce ? .42 : .09 + Math.abs(gait) * .13;
        feet.forEach((leg, i) => { leg.rotation.x = .12 - gait * (i ? .64 : 1); });
        arms.forEach((leg, i) => {
          leg.rotation.x = (pounce ? -.56 : -.09) + gait * (i ? 1 : .61);
          leg.rotation.z = 0;
        });
        continue;
      }
      feet.forEach((leg, i) => { leg.rotation.x = stride * (i ? 1 : -1); });
      arms.forEach((arm, i) => { arm.rotation.x = enemy.attack ? -1.65 : enemy.type === 'sniper' ? -1.35 : -.7 + stride * (i ? 1 : -1); });
      body.rotation.x = enemy.tableAction?.vault && !reducedMotion.matches ? .13 : 0;
      body.rotation.z = 0;
      arms.forEach(arm => { arm.rotation.z = 0; });
      const impact = enemy.hit / hitDuration;
      if (fallen) {
        body.rotation.x = -Math.PI / 2 * travelFraction - spin * Math.PI * 2;
        body.rotation.z = roll;
        feet.forEach((leg, index) => { leg.rotation.x = (index ? -.29 : .2) * (1 - land) - .05; });
        arms.forEach((arm, index) => {
          arm.rotation.x = -.8 * (1 - land) - .1;
          arm.rotation.z = (index ? 1 : -1) * (.36 + (1 - land) * .68);
        });
      } else if (blast) {
        body.rotation.x = -.36 - spin * 1.3;
        body.rotation.z = roll * .4;
        for (const arm of arms) arm.rotation.x = -1.65;
      } else if (enemy === grappler) {
        const flinch = Math.min(1, (enemy.stagger ?? 0) / punchStagger);
        body.rotation.y = bout.yaw;
        body.rotation.x = .16 - flinch * .46;
        feet.forEach((leg, index) => { leg.rotation.x = index ? -.29 : .19; });
        arms.forEach((arm, index) => {
          arm.rotation.x = -1.52 + flinch * .64;
          arm.rotation.z = (index ? 1 : -1) * (-.1 + flinch * .52);
        });
      } else if (impact > 0) {
        body.rotation.x = -.38 * impact;
        feet.forEach(leg => { leg.rotation.x *= 1 - impact; });
        arms.forEach((arm, index) => {
          arm.rotation.x -= .55 * impact;
          arm.rotation.z = (index ? 1 : -1) * .42 * impact;
        });
      }
    }
    player.body.position.set(playerPosition.x, playerPosition.y, playerPosition.z);
    posePlayer(player, run, motion, reducedMotion.matches, moveDirection, aiming, target);
    if (defeat !== undefined) {
      const fall = reduced ? 1 : THREE.MathUtils.smoothstep(defeat, .01, .26);
      player.body.rotation.set(0, angleOf(run.view), 0);
      player.body.rotateZ(fall * Math.PI * .49);
      player.body.position.y += fall * .22;
      player.arms.forEach((arm, index) => {
        arm.rotation.x = .22 - fall * .48;
        arm.rotation.z = (index ? -1 : 1) * (.22 + fall * .24);
      });
      player.feet[0].rotation.x = -.18 * fall;
      player.knees[0].rotation.x = .28 * fall;
      for (const gear of Object.values(player.gear)) gear.visible = false;
      return;
    }
    if (bout) {
      player.body.rotation.y = bout.yaw;
      player.body.rotation.x = .12;
      player.body.position.y = -.05;
      player.feet[0].rotation.x = -.32;
      player.feet[1].rotation.x = .25;
      player.knees.forEach(knee => { knee.rotation.x = .5; });
      const punch = run.melee ? Math.sin(Math.PI * run.melee / punchDuration) : 0;
      player.arms[0].rotation.x = 1.08;
      player.arms[0].rotation.z = .28;
      player.arms[1].rotation.x = .74 + punch * .99;
      player.arms[1].rotation.z = -.1;
      player.elbows[0].rotation.x = .95;
      player.elbows[1].rotation.x = .95 - punch * .83;
      for (const gear of Object.values(player.gear)) gear.visible = false;
    }
    if (run.playerHit && !reducedMotion.matches) {
      const strength = (run.playerHit.remaining / playerHitDuration) ** 2;
      const direction = angleOf(run.playerHit.view);
      const localDirection = direction - player.body.rotation.y;
      player.body.rotateX(Math.cos(localDirection) * strength * .38);
      player.body.rotateZ(-Math.sin(localDirection) * strength * .42);
      player.body.position.x += Math.sin(direction) * strength * .19;
      player.body.position.z += Math.cos(direction) * strength * .19;
      player.body.position.y -= strength * .08;
    }
  }

  function line(from, to, color, weight) {
    context.beginPath();
    context.moveTo(from.x, from.y);
    context.lineTo(to.x, to.y);
    context.strokeStyle = color;
    context.lineWidth = weight;
    context.stroke();
  }

  function drawGrenadeBlast(run, burst, progress) {
    const reduced = reducedMotion.matches;
    const growth = reduced ? .88 : 1 - (1 - progress) ** 3;
    const y = elevation[burst.row];
    const center = project(run, burst.x, y + .55, burst.z, burst.view);
    if (!center.visible) return;
    const edge = project(run, burst.x + 1.2, y + .55, burst.z, burst.view);
    const size = THREE.MathUtils.clamp(Math.hypot(center.x - edge.x, center.y - edge.y), 22, width * .18);
    const glowRadius = size * (.8 + growth * 2.35);
    const light = context.createRadialGradient(center.x, center.y, 0, center.x, center.y, glowRadius);
    light.addColorStop(0, '#fffdf0');
    light.addColorStop(.23, '#ffdc90');
    light.addColorStop(.58, '#ff813dbb');
    light.addColorStop(1, '#f06b2600');

    context.save();
    context.globalAlpha = (1 - progress) ** 1.7 * (reduced ? .55 : 1);
    context.fillStyle = light;
    context.beginPath();
    context.arc(center.x, center.y, glowRadius, 0, Math.PI * 2);
    context.fill();

    if (!reduced) {
      context.globalAlpha = Math.max(0, 1 - progress * 4.2) * .87;
      context.fillStyle = '#fff4c7';
      context.beginPath();
      context.arc(center.x, center.y, size * (.28 + growth * .46), 0, Math.PI * 2);
      context.fill();
    }

    const wave = burst.radius * (.16 + growth * 1.16);
    context.globalAlpha = (1 - progress) ** 1.35 * (reduced ? .65 : 1);
    for (const [radius, color, thickness] of [[wave, '#ffe0a1', 4], [wave * .77, '#ff9b51', 2.4], [wave * .54, '#fff2cf', 1.4]]) {
      context.beginPath();
      for (let i = 0; i <= 32; i++) {
        const angle = i / 32 * Math.PI * 2;
        const point = project(run, burst.x + Math.cos(angle) * radius, y + .15, burst.z + Math.sin(angle) * radius, burst.view);
        if (i === 0) context.moveTo(point.x, point.y);
        else context.lineTo(point.x, point.y);
      }
      context.closePath();
      context.strokeStyle = color;
      context.lineWidth = thickness;
      context.stroke();
    }

    if (!reduced) {
      context.globalAlpha = Math.sin(Math.PI * progress) * .48;
      for (let i = 0; i < 8; i++) {
        const angle = i * 2.4 + burst.x;
        const dx = Math.cos(angle) * size * growth * (1 + i % 3 * .38);
        const dy = Math.sin(angle) * size * growth * .4 - progress * size * (1 + i % 4 * .34);
        context.fillStyle = i % 2 ? '#4f4d47' : '#9b7054';
        context.beginPath();
        context.arc(center.x + dx, center.y + dy, size * (.22 + progress * .59), 0, Math.PI * 2);
        context.fill();
      }
      context.globalAlpha = (1 - progress) ** 1.15;
      for (let i = 0; i < 26; i++) {
        const angle = i * 2.4 + burst.z;
        const distance = size * (.4 + growth * (1.9 + (i % 7) * .24));
        const dx = Math.cos(angle);
        const dy = Math.sin(angle) * .73;
        const arc = size * (progress ** 2 * .65 - growth * (i % 4) * .25);
        line({ x: center.x + dx * distance * .73, y: center.y + dy * distance * .73 + arc },
          { x: center.x + dx * distance, y: center.y + dy * distance + arc },
          i % 3 === 0 ? '#fff7d7' : '#ffc368', i % 3 === 0 ? 3 : 1.7);
      }
    }
    context.restore();
  }

  function drawSniperWarnings(run) {
    const sides = new Set();
    const inFrame = point => point.visible && point.x >= 0 && point.x <= width && point.y >= 0 && point.y <= height;
    context.save();
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    for (const enemy of run.enemies) {
      if (enemy.type !== 'sniper' || !enemy.attack || enemy.health <= 0) continue;
      const ground = project(run, enemy.attack.x, .01, enemy.attack.z, enemy.view);
      const source = project(run, enemy.x, elevation[enemy.row] + 1.38, enemy.z, enemy.view);
      if (inFrame(ground)) {
        context.beginPath();
        context.ellipse(ground.x, ground.y, Math.max(12, width * .044), 8, 0, 0, Math.PI * 2);
        context.fillStyle = '#ff674b49';
        context.fill();
        context.strokeStyle = '#ff8a72';
        context.lineWidth = 1.4;
        context.stroke();
      }
      if (inFrame(source)) {
        if (inFrame(ground)) line(source, ground, '#ff796781', 1);
        context.font = 'bold 15px monospace';
        context.fillStyle = '#ffab82';
        context.fillText('!', source.x, source.y - 16);
        continue;
      }
      const { side, x, depth } = radarPosition(run, enemy);
      const angle = side * Math.PI / 2;
      const across = x * Math.cos(angle) + depth * Math.sin(angle);
      const ahead = depth * Math.cos(angle) - x * Math.sin(angle);
      if (ahead < -Math.abs(across)) sides.add('rear');
      else if (Math.abs(across) > Math.max(0, ahead) * .55) sides.add(across > 0 ? 'right' : 'left');
      else sides.add('front');
    }
    const markers = {
      front: [width / 2, 15, '▲ !'],
      left: [24, height * .26, '◀ !'],
      right: [width - 24, height * .26, '! ▶'],
      rear: [width / 2, height - 15, '▼ !'],
    };
    context.font = 'bold 13px monospace';
    for (const side of sides) {
      const [x, y, label] = markers[side];
      context.fillStyle = '#492217';
      context.fillRect(x - 17, y - 10, 34, 20);
      context.strokeStyle = '#ff9b7c';
      context.lineWidth = 1.5;
      context.strokeRect(x - 17, y - 10, 34, 20);
      context.fillStyle = '#ffe4cd';
      context.fillText(label, x, y);
    }
    context.restore();
  }

  function drawShotgunRange(run, spread) {
    const { view, row, range } = spread;
    const near = shotgunCrossSection(spread, 0);
    const far = shotgunCrossSection(spread, range);
    const y = elevation[row] + .035;
    const points = [[near, -1], [far, -1], [far, 1], [near, 1]].map(([section, side]) =>
      project(run, section.x + side * section.halfWidth, y, section.z, view));
    if (points.some(point => !point.visible)) return;
    context.save();
    context.beginPath();
    context.moveTo(points[0].x, points[0].y);
    for (const point of points.slice(1)) context.lineTo(point.x, point.y);
    context.closePath();
    context.fillStyle = '#ffac7316';
    context.fill();
    context.strokeStyle = '#ffac7377';
    context.lineWidth = 1;
    context.stroke();
    context.restore();
  }

  function updateEffects(run, dt, emitting) {
    statusTime += dt;
    const hadPuffs = flamePuffs.length > 0;
    if (run !== flameRun || run.phase !== 'play') {
      flamePuffs = [];
      flameEmission = 1;
      flameRun = run;
    }
    if (flamePuffs.length) {
      for (const puff of flamePuffs) puff.age += dt;
      flamePuffs = flamePuffs.filter(puff => puff.age < puff.life);
    }
    if (!emitting || !run.flame) {
      flameEmission = 1;
      return hadPuffs;
    }

    const { angle, range } = run.flame;
    const reduced = reducedMotion.matches;
    flameEmission += dt * (reduced ? 26 : 60);
    while (flameEmission >= 1) {
      flameEmission--;
      const heading = angle + (Math.random() - .5) * .8;
      const distance = (range - .52) * (.58 + Math.random() * .42);
      const life = .53 + Math.random() * .24;
      flamePuffs.push({
        x: run.x + .36, y: 1.24 + (Math.random() - .5) * .13, z: playerDepth + run.depth - .52,
        view: run.view, age: 0, life, dx: Math.sin(heading) * distance, dz: Math.cos(heading) * distance,
        rise: .14 + Math.random() * .4, size: .7 + Math.random() * .55, tilt: (Math.random() - .5) * 1.2,
      });
    }
    return hadPuffs || flamePuffs.length > 0;
  }

  function drawFlame(run) {
    if (!flamePuffs.length) return;
    flameTexture ??= makeFlameTexture();
    for (const puff of flamePuffs) {
      const progress = puff.age / puff.life;
      const travel = progress * (1.45 - .45 * progress);
      const x = puff.x + puff.dx * travel, y = puff.y + puff.rise * progress, z = puff.z - puff.dz * travel;
      const center = project(run, x, y, z, puff.view);
      if (!center.visible) continue;
      const top = project(run, x, y + 1, z, puff.view);
      const size = Math.abs(center.y - top.y) * (.26 + .68 * progress) * puff.size;
      context.save();
      context.globalAlpha = .86 * (1 - progress ** 1.6);
      context.translate(center.x, center.y);
      context.rotate(puff.tilt);
      context.drawImage(flameTexture, -size / 2, -size / 2, size, size);
      context.restore();
    }
  }

  function drawBurningEnemy(enemy, monster) {
    const { body } = enemies.get(enemy.id);
    const projectAnchor = y => {
      const anchor = body.localToWorld(flameAnchor.set(0, y / body.scale.y, .12));
      return projectWorld(anchor.x, anchor.y, anchor.z);
    };
    const center = projectAnchor(monster.aim ?? 1.03);
    if (!center.visible) return;
    const top = projectAnchor(monster.top ?? 1.94 * monster.scale);
    const dx = top.x - center.x;
    const dy = center.y - top.y;
    const scale = THREE.MathUtils.clamp(Math.hypot(dx, dy), 9, 46);
    const reduced = reducedMotion.matches;
    const time = (reduced ? 0 : statusTime) + enemy.id * .43;
    const fade = Math.min(1, enemy.burnRemaining / .24);
    flameTexture ??= makeFlameTexture();
    context.save();
    context.translate(center.x, center.y);
    context.rotate(Math.atan2(dx, dy));
    context.globalAlpha = .42 * fade;
    context.drawImage(flameTexture, -scale, -scale * 1.12, scale * 2, scale * 1.72);
    for (let i = -1; i <= 1; i++) {
      const beat = Math.sin(time * 18 + i * 2.4);
      const x = scale * i * .32;
      const base = scale * (.28 + Math.abs(i) * .18);
      const height = scale * (i === 0 ? 1.22 + beat * .17 : .81 + beat * .16);
      const lean = beat * scale * .23;
      const gradient = context.createLinearGradient(x, base - height, x, base);
      gradient.addColorStop(0, '#ff764000');
      gradient.addColorStop(.36, '#ff743c');
      gradient.addColorStop(.75, '#ffb545');
      gradient.addColorStop(1, '#fff0b000');
      context.globalAlpha = fade * .89;
      context.fillStyle = gradient;
      context.beginPath();
      context.moveTo(x - scale * .27, base);
      context.bezierCurveTo(x - scale * .49, base - height * .4, x + lean, base - height * .62, x + lean, base - height);
      context.bezierCurveTo(x + lean + scale * .3, base - height * .62, x + scale * .36, base - height * .29, x + scale * .24, base);
      context.closePath();
      context.fill();
    }
    context.fillStyle = '#ffdf90';
    for (let i = 0; i < (reduced ? 2 : 6); i++) {
      const rise = (time * .94 + i * .177) % 1;
      const x = Math.sin(time * 5 + i * 2.1) * scale * (.24 + rise * .5);
      const y = -scale * (rise * 1.85 + .12);
      const size = Math.max(1, scale * .077 * (1 - rise * .63));
      context.globalAlpha = fade * (1 - rise);
      context.fillRect(x, y, size, size);
    }
    context.restore();
  }

  function drawDaze(head, enemy) {
    const time = reducedMotion.matches ? 0 : statusTime * 8 + enemy.id;
    context.save();
    context.globalAlpha = Math.min(1, enemy.dizzyRemaining / .15);
    context.lineWidth = 1;
    context.strokeStyle = '#713f24';
    for (let i = 0; i < 3; i++) {
      const angle = time + i * Math.PI * 2 / 3;
      const depth = Math.sin(angle);
      const x = head.x + Math.cos(angle) * 16;
      const y = head.y - 13 + depth * 4;
      const size = 3.8 + depth * 1.15;
      context.fillStyle = i === 1 ? '#fff4cd' : '#ffd469';
      context.beginPath();
      for (let j = 0; j < 10; j++) {
        const pointAngle = j * Math.PI / 5 - Math.PI / 2;
        const radius = size * (j % 2 ? .45 : 1);
        context.lineTo(x + Math.cos(pointAngle) * radius, y + Math.sin(pointAngle) * radius);
      }
      context.closePath();
      context.fill();
      context.stroke();
    }
    context.restore();
  }

  function drawHandgunShot(run, shot) {
    if (shot.age === 0 && !handgunTracerOffsets.has(shot)) {
      const origin = world(shot.view, shot.x, shot.y, shot.z, run.travel);
      player.gear.sidearm.localToWorld(handgunMuzzle.set(0, -.29, 0));
      handgunTracerOffsets.set(shot, {
        x: handgunMuzzle.x - origin.x, y: handgunMuzzle.y - origin.y, z: handgunMuzzle.z - origin.z,
      });
    }
    const offset = handgunTracerOffsets.get(shot);
    const sample = back => {
      const position = world(shot.view, shot.x - shot.vx * back, shot.y - shot.vy * back, shot.z - shot.vz * back, run.travel);
      // Blend the muzzle position into the simulated path over the first part of the tracer.
      const blend = offset ? Math.max(0, 1 - (shot.age - back) / .16) : 0;
      return projectWorld(position.x + (offset?.x ?? 0) * blend,
        position.y + (offset?.y ?? 0) * blend, position.z + (offset?.z ?? 0) * blend);
    };
    const tip = sample(0);
    const tail = sample(Math.min(.035, shot.age));
    line(tail, tip, weapons.sidearm.color, 2);
    if (offset && shot.age < .045 && tail.visible) {
      context.fillStyle = '#ffedb6';
      context.fillRect(tail.x - 1.5, tail.y - 1.5, 3, 3);
    }
  }

  function drawHud(run, active, target, grenadeAim) {
    context.clearRect(0, 0, width, height);
    if (!active) return;
    const ink = weapons[run.weapon].color;
    const weaponTip = project(run, run.x + .36, 1.24, playerDepth + run.depth - .52);
    drawFlame(run);
    for (const enemy of run.enemies) {
      const burning = enemy.burnRemaining > 0;
      const dazed = enemy.dizzyRemaining > 0;
      if (enemy.view !== run.view && enemy !== target && !burning && !dazed) continue;
      const monster = monsters[enemy.type];
      const head = project(run, enemy.x, elevation[enemy.row] + (enemy.tableLift ?? 0) + enemyBlastHeight(enemy)
        + (monster.top ?? 1.94 * monster.scale), enemy.z, enemy.view);
      if (burning) drawBurningEnemy(enemy, monster);
      if (dazed && head.visible) drawDaze(head, enemy);
      if (enemy.breached && !isBurnStunned(enemy) && !dazed) {
        context.font = 'bold 15px monospace';
        context.textAlign = 'center';
        context.fillStyle = '#ffab82';
        context.fillText('!', head.x, head.y - 4);
      }
      if (enemy.attack && enemy.type !== 'sniper') {
        const ground = project(run, enemy.attack.x, .01, enemy.attack.z, enemy.view);
        context.fillStyle = '#ff674b49';
        context.beginPath();
        context.ellipse(ground.x, ground.y, Math.max(12, width * .044), 8, 0, 0, Math.PI * 2);
        context.fill();
        context.strokeStyle = '#ff8a72';
        context.lineWidth = 1.4;
        context.stroke();
        context.font = 'bold 15px monospace';
        context.textAlign = 'center';
        context.fillStyle = '#ffab82';
        context.fillText('!', head.x, head.y - 4);
      }
      if (burning || dazed || enemy.breached || enemy === target || enemy.hit > 0) {
        context.fillStyle = '#101f1c';
        context.fillRect(head.x - 13, head.y + 2, 26, 3);
        context.fillStyle = burning ? weapons.flame.color : dazed ? '#ffe29b' : enemy.hit > hitDuration / 2 ? '#fdf9cc' : ink;
        context.fillRect(head.x - 13, head.y + 2, 26 * enemy.health / enemy.maxHealth, 3);
      }
    }
    for (const pickup of run.phase === 'collect' ? [] : run.pickups) {
      const ground = project(run, pickup.x, .04, pickup.z, pickup.view);
      if (!ground.visible || ground.x < 0 || ground.x > width || ground.y < 0 || ground.y > height) continue;
      context.beginPath();
      context.ellipse(ground.x, ground.y, 5, 2.5, 0, 0, Math.PI * 2);
      context.fillStyle = '#d2c4946b';
      context.fill();
    }
    if (run.beam) {
      const to = project(run, run.beam.x, enemyAimHeight(run.beam), run.beam.z, run.beam.view);
      line(weaponTip, to, '#83ffd763', 7);
      line(weaponTip, to, '#caffee', 2);
    }
    for (const missile of run.missiles) {
      const from = project(run, missile.x, 1.25, missile.z, missile.view);
      const enemy = missile.enemy;
      const to = project(run, enemy.x, enemyAimHeight(enemy), enemy.z, enemy.view);
      const tip = p => ({ x: from.x + (to.x - from.x) * p, y: from.y + (to.y - from.y) * p - Math.sin(p * Math.PI) * 28 });
      const progress = Math.min(1, missile.age / missile.duration);
      line(tip(Math.max(0, progress - .22)), tip(progress), '#ffb681', 5);
      line(tip(Math.max(0, progress - .13)), tip(progress), '#fff7d5', 2);
    }
    for (const shot of run.shots) {
      if (shot.view === run.view) drawHandgunShot(run, shot);
    }
    for (const shot of run.sniperShots) {
      const tip = project(run, shot.x, shot.y, shot.z, shot.view);
      if (!tip.visible) continue;
      const tail = project(run, shot.x - shot.vx * .16, shot.y - shot.vy * .16, shot.z - shot.vz * .16, shot.view);
      const radius = Math.min(8, Math.max(4.5, width * .012));
      if (tail.visible) {
        line(tail, tip, '#ff53398c', radius * 1.45);
        line(tail, tip, '#ffaf72', 2.5);
      }
      context.beginPath();
      context.arc(tip.x, tip.y, radius, 0, Math.PI * 2);
      context.fillStyle = '#ff6745';
      context.fill();
      context.lineWidth = 1.15;
      context.strokeStyle = '#521c18';
      context.stroke();
      context.beginPath();
      context.arc(tip.x, tip.y, radius * .52, 0, Math.PI * 2);
      context.fillStyle = '#fff2b5';
      context.fill();
    }
    for (const burst of run.bursts) {
      const progress = burst.age / burstDuration(burst.weapon);
      if (burst.weapon === 'grenade') {
        drawGrenadeBlast(run, burst, progress);
        continue;
      }
      if (burst.view !== run.view) continue;
      const color = weapons[burst.weapon].color;
      const spread = burst.spread;
      context.globalAlpha = (1 - progress) * .86;
      const start = project(run, spread.x + .36, 1.24, spread.z);
      for (const { fraction, distance } of burst.pellets) {
        const end = shotgunCrossSection(spread, distance);
        line(start, project(run, end.x + fraction * end.halfWidth, spread.aimHeight, end.z),
          color, fraction === 0 ? 2.6 : 1.55);
      }
    }
    context.globalAlpha = 1;
    if (run.hurt > .6) {
      context.strokeStyle = '#ff5e4a9e';
      context.lineWidth = 5;
      context.strokeRect(0, 0, width, height);
    }
    if (canPunch(run) || run.melee || run.reload) return;
    if (grenadeAim) {
      const { x, z, row, radius } = grenadeAim;
      const y = elevation[row] + .07;
      const center = project(run, x, y, z);
      if (!center.visible) return;
      context.beginPath();
      for (let i = 0; i <= 32; i++) {
        const angle = i / 32 * Math.PI * 2;
        const point = project(run, x + Math.cos(angle) * radius, y, z + Math.sin(angle) * radius);
        if (i === 0) context.moveTo(point.x, point.y);
        else context.lineTo(point.x, point.y);
      }
      context.closePath();
      context.fillStyle = '#ffb37635';
      context.fill();
      context.strokeStyle = '#ffd69e';
      context.lineWidth = 1.9;
      context.stroke();
      line({ x: center.x - 5, y: center.y }, { x: center.x + 5, y: center.y }, '#fff1d4', 2);
      line({ x: center.x, y: center.y - 5 }, { x: center.x, y: center.y + 5 }, '#fff1d4', 2);
      return;
    }
    if (run.weapon === 'launcher') {
      context.strokeStyle = ink;
      context.lineWidth = 1.5;
      for (const enemy of launcherTargets(run, visibleTargets(run))) {
        const aim = project(run, enemy.x, enemyAimHeight(enemy), enemy.z, enemy.view);
        context.strokeRect(aim.x - 11, aim.y - 11, 22, 22);
      }
      return;
    }
    if (run.weapon === 'shotgun') drawShotgunRange(run, shotgunSpread(run, target));
    const depth = target?.z ?? -1.4;
    const aimHeight = target ? enemyAimHeight(target) : 1.03;
    const aim = project(run, target?.x ?? run.x, aimHeight, depth, target?.view ?? run.view);
    const { x, y } = aim;
    const radius = (width < 480 ? 5 : 6.5) + (target ? .75 : 0);
    const color = target ? ink : '#daeee3';
    context.save();
    context.globalAlpha = target ? .6 : .45;
    context.strokeStyle = color;
    context.lineWidth = 1.2;
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.stroke();
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
      line({ x: x + dx * (radius + 2), y: y + dy * (radius + 2) },
        { x: x + dx * (radius + 4.5), y: y + dy * (radius + 4.5) }, color, 1.1);
    }
    context.restore();
  }

  function drawImpacts(run) {
    if (!run.impacts.length) return;
    const reduced = reducedMotion.matches;
    const colors = ['#fff2bd', '#e5af68', '#f2cf91'];
    context.save();
    for (const impact of run.impacts) {
      const point = project(run, impact.x, impact.y, impact.z, impact.view);
      if (!point.visible) continue;
      const progress = impact.age / impactDuration;
      const travel = reduced ? .3 : progress;
      context.globalAlpha = 1 - progress;
      const pieces = reduced ? 3 : 6;
      for (let index = 0; index < pieces; index++) {
        const angle = impact.angle + index * 2.4;
        const spread = 3 + travel * (9 + index * 2.1);
        const x = point.x + Math.cos(angle) * spread;
        const y = point.y + Math.sin(angle) * spread + travel * travel * 10;
        const size = 2.65 - 1.5 * progress;
        context.fillStyle = colors[index % colors.length];
        context.beginPath();
        context.moveTo(x, y - size);
        context.lineTo(x + size * .9, y + size * .45);
        context.lineTo(x - size * .75, y + size * .85);
        context.closePath();
        context.fill();
      }
    }
    context.restore();
  }

  return {
    resize,
    updateEffects,
    visibleTargets,
    effectOrigin(run, entity, soul = false) {
      const y = soul ? enemyAimHeight(entity) : .04;
      const point = project(run, entity.x, y, entity.z, entity.view);
      if (point.visible) return {
        x: THREE.MathUtils.clamp(point.x, 9, width - 9),
        y: THREE.MathUtils.clamp(point.y, 9, height - 9),
      };
      const side = (entity.view - run.view + 4) % 4;
      return { x: side === 1 ? width - 9 : side === 3 ? 9 : width / 2, y: height * .76 };
    },
    render(run, active, entry, motion, moveDirection, aiming, grappler, closeup, reloadCloseup, grenadeAim, dt = 0) {
      zoneOffset = stageOffset(run.stage);
      zoneFloor = isLab(run.stage) ? labFloor(run.stage) : 0;
      const night = isDock(run.stage);
      const sailing = isShip(run.stage);
      const research = isLab(run.stage);
      if (run.phase === 'clear' || run.phase === 'checkpoint') {
        motion = { view: 0, travel: run.travel + exitDistance(run.stage), exit: 1 };
      }
      const departure = motion?.exit ?? 0;
      const exterior = research && departure >= .58;
      market.visible = !night && !sailing && !research;
      dock.visible = night;
      ship.visible = sailing;
      lab.visible = research && !exterior;
      ending.visible = exterior;
      player.body.visible = !exterior;
      enemyActors.visible = !exterior;
      infection.visible = research;
      if (exterior) {
        scene.background = dawnSky;
        scene.fog = null;
        yardLights.visible = departure < .69;
        poseLabExplosion(labFire, labSmoke, departure, reducedMotion.matches);
        camera.position.set(4.8, 4.1, 17);
        camera.lookAt(0, 3.4, -14);
        renderer.render(scene, camera);
        context.clearRect(0, 0, width, height);
        return;
      }
      scene.background = research ? labSky : sailing ? shipSky : night ? dockSky : marketSky;
      scene.fog = research ? labFog : sailing ? shipFog : night ? dockFog : marketFog;
      labDoor.position.y = labLiftHeight + 3.75 * (1 - THREE.MathUtils.smoothstep(departure, .36, .55));
      if (research) {
        const liftProgress = motion?.labWalk?.lift ? motion.labWalk.progress : Number(run.stage > labLiftStage);
        lift.position.y = labLiftHeight * THREE.MathUtils.smoothstep(liftProgress, .46, .72);
        const closed = THREE.MathUtils.smoothstep(liftProgress, .39, .46) * (1 - THREE.MathUtils.smoothstep(liftProgress, .72, .8));
        gates.forEach((gate, index) => { gate.position.x = (index ? 1 : -1) * (2.2 - 1.2 * closed); });
        if (motion?.labWalk) motion.labPose = labPose(run, motion);
      }
      sections.forEach((section, index) => { section.visible = index === run.stage; });
      const opening = THREE.MathUtils.smoothstep(motion?.exit ?? 0, 0, .32);
      shutter.position.y = opening * 3.45;
      const sinkingProgress = sailing ? THREE.MathUtils.clamp((departure - .68) / .32, 0, 1) : 0;
      if (sailing) {
        const sinking = THREE.MathUtils.smoothstep(sinkingProgress, .25, 1);
        boat.position.z = -48.6 - exitDistance(run.stage) * .22 * sinkingProgress;
        hull.position.y = -5.4 * sinking;
        hull.rotation.x = -.13 * sinking;
        flood.visible = run.stage === labStart - 1;
        flood.material.opacity = .2 + Math.min(.23, run.time * .016 + (motion?.exit ?? 0) * .2);
      }
      if (motion?.interlude !== undefined) {
        drawInterlude(run, research ? 3 : sailing ? 2 : night ? 1 : 0, motion.interlude);
        return;
      }
      let bout = null;
      if (grappler) {
        const protagonist = world(run.view, run.x, 0, playerDepth + run.depth, run.travel);
        const opponent = world(grappler.view, grappler.x, 0, grappler.z, run.travel);
        const yaw = Math.atan2(protagonist.x - opponent.x, protagonist.z - opponent.z);
        bout = { protagonist, opponent, yaw, aimHeight: enemyAimHeight(grappler) };
      }
      updateCamera(run, entry, motion, bout, closeup, reloadCloseup, dt);
      const target = active && !run.reload ? targetAt(run, run.weapon, run.weapon === 'beam' ? visibleTargets(run) : null) : null;
      drawActors(run, entry, motion, moveDirection, aiming, grappler, bout, target);
      clearPlayerSightline(sinkingProgress > 0);
      renderer.render(scene, camera);
      drawHud(run, active && (closeup === 0 || target || grenadeAim), target, grenadeAim);
      if (active) {
        drawImpacts(run);
        drawSniperWarnings(run);
      }
    },
  };
}
