import * as THREE from '../../game-center/common/three.module.min.js?v=b70536da7ef0';
import { burstDuration, defeatedLifetime, dockSectionSpacing, elevation, exitDistance, fallDuration, hitDuration, isDock, monsters,
  playerDepth, routeDistance, stageOffset, targetAt, underBreach, upgrades, weapons } from './rules.js?v=b70536da7ef0';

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

function surface(color) {
  if (!materials.has(color)) materials.set(color, new THREE.MeshStandardMaterial({ color, roughness: .88, flatShading: true }));
  return materials.get(color);
}

function block(parent, color, x, y, z, width, height, depth) {
  const mesh = new THREE.Mesh(cube, surface(color));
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
  for (const travel of [0, routeDistance(0)]) {
    for (const localZ of [-2.75, 2.75]) {
      for (const x of [-2.75, 2.75]) {
        const z = playerDepth - travel + localZ;
        block(scene, 0x557365, x, .35, z, 1.05, .7, .95);
        block(scene, 0xc2b89c, x, .74, z, 1.13, .11, 1.03);
      }
    }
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
    ['CONTAINER YARD', -dockSectionSpacing - 5.6],
    ['BOARDING RAMP', -2 * dockSectionSpacing - 4.9],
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
        label(dock, 'CARGO', x, y + .38, z + 2.74, 1.25, .36, '#d4e3e5', '#3a4d56');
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

function person(player, type) {
  const body = new THREE.Group();
  const clothing = player ? 0x4d866f : type.shirt;
  const skin = player ? 0xdbba91 : type.skin;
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
    for (const x of [-.11, .11]) block(body, 0xf2d984, x, 1.588, .212, .053, .041, .023);
    block(body, 0x394038, 0, 1.465, .211, .15, .041, .023);
    body.scale.setScalar(type.scale);
  }
  return { body, feet, arms, knees, elbows, gear };
}

const weaponPoses = {
  sidearm: { right: 1.12, left: .66, elbow: .39, recoil: .35, lean: .02 },
  beam: { right: .9, left: 1.04, elbow: .76, recoil: .09, lean: .14 },
  shotgun: { right: 1.29, left: 1, elbow: .44, recoil: .84, lean: .09 },
  grenade: { right: .64, left: .72, elbow: .79, recoil: .37, lean: .04 },
};

function posePlayer(player, run, motion, reduced, moveDirection, aiming, target) {
  const runDirection = aiming ? 0 : moveDirection;
  const route = motion?.travel !== undefined;
  const leaving = motion?.exit !== undefined;
  const traversing = motion?.traverse !== undefined;
  const phase = route ? motion.travel * 6 : run.stride;
  const routeGait = leaving ? motion.exit > .22 && motion.exit < 1 ? .9 : 0
    : traversing ? Math.sin(motion.traverse * Math.PI) * .9
    : route ? Math.sin(Math.PI * motion.travel / routeDistance(run.stage)) * .86 : 0;
  const gait = reduced ? 0 : route ? routeGait : moveDirection ? run.gait : 0;
  const sway = Math.sin(phase);
  const { right, left, elbow, recoil: weight, lean } = weaponPoses[run.weapon];
  const recoil = reduced ? 0 : run.recoil / .18 * weight;
  const loadingRatio = run.reload / weapons[run.weapon].reloadTime;
  const loading = reduced ? Number(loadingRatio > 0) * .5 : Math.sin(loadingRatio * Math.PI);
  const swing = run.melee ? reduced ? .4 : Math.sin(run.melee * Math.PI / .36) : 0;
  const high = target?.row === 'upper' ? .24 : 0;
  player.body.position.y += Math.abs(sway) * gait * .075;
  player.body.rotation.y = angleOf(motion?.view ?? run.view) - runDirection * Math.PI / 2;
  player.body.rotation.x = (runDirection ? -.17 : lean) * gait - recoil * .32;
  player.body.rotation.z = reduced ? 0 : sway * gait * .055 - swing * .15;
  player.feet.forEach((leg, index) => {
    const side = index ? 1 : -1;
    leg.rotation.z = side * .09 + (aiming ? sway * gait * .36 : 0);
    leg.rotation.x = sway * gait * side * (runDirection ? .76 : route ? .46 : .16);
    player.knees[index].rotation.x = Math.max(0, -sway * side) * gait * (runDirection ? .95 : .55) + .04;
  });
  player.arms[0].rotation.x = left + high + loading * .67 + swing * 1.06;
  player.arms[0].rotation.z = .2 + loading * .47 - swing * .46;
  player.arms[1].rotation.x = right + high + recoil - loading * .61 + swing * .85;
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
  const marketFog = new THREE.Fog(0x263b34, 12, 30);
  const dockFog = new THREE.Fog(0x192b42, 27, 64);
  const camera = new THREE.PerspectiveCamera(45, 1, .1, 100);
  const market = new THREE.Group();
  const dock = new THREE.Group();
  scene.add(market, dock);
  buildShop(market);
  createDisplayTables(market);
  const { sections, shutter } = buildSections(market);
  buildNightDock(dock);
  batchStaticBlocks(market);
  batchStaticBlocks(dock);
  const occluders = [
    ...backgroundOccluders(market, sections, shutter),
    ...backgroundOccluders(dock, [], null),
  ];
  let zoneOffset = 0;
  const world = (view, x, y, z, travel = 0) => worldPosition(view, x, y, z, travel + zoneOffset);

  const player = person(true);
  scene.add(player.body);
  const enemies = new Map();
  const closeEye = new THREE.Vector3();
  const closeFocus = new THREE.Vector3();
  const reloadFocus = new THREE.Vector3();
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
  let width = 0;
  let height = 0;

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

  function updateCamera(run, entry, motion, bout, closeup, reloadCloseup) {
    const x = reducedMotion.matches ? 0 : run.cameraX;
    const approach = (1 - entry) ** 2;
    const travel = motion?.travel ?? run.travel;
    const view = motion?.view ?? run.view;
    const wideEye = world(view, x - approach * 1.05, 4.7 + approach * .4, 12 + approach * 1.55, travel);
    const wideFocus = world(view, x, 1.05, -3, travel);
    eye.set(wideEye.x, wideEye.y, wideEye.z);
    focus.set(wideFocus.x, wideFocus.y, wideFocus.z);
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
      focus.lerp(reloadFocus.set(nearFocus.x, nearFocus.y, nearFocus.z), ease);
    }
    if (bout) {
      const { protagonist, opponent, yaw } = bout;
      const x = (protagonist.x + opponent.x) / 2;
      const z = (protagonist.z + opponent.z) / 2;
      closeFocus.set(x, 1.02, z);
      closeEye.set(x + Math.cos(yaw) * 3.25 + Math.sin(yaw) * 1.55, 2.05,
        z - Math.sin(yaw) * 3.25 + Math.cos(yaw) * 1.55);
    }
    const easing = closeup ** 2 * (3 - 2 * closeup);
    camera.position.copy(eye.lerp(closeEye, easing));
    camera.lookAt(focus.lerp(closeFocus, easing));
    camera.updateMatrixWorld();
  }

  function clearPlayerSightline() {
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
      const hidden = root.visible && group.visible && samples.some(({ ray, distance }) =>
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
    point.set(position.x, position.y, position.z).project(camera);
    return { x: (point.x + 1) * width / 2, y: (1 - point.y) * height / 2, visible: point.z >= -1 && point.z <= 1 };
  }

  function drawActors(run, entry, motion, moveDirection, aiming, grappler, bout, target) {
    const traveling = motion?.travel !== undefined;
    const leaving = motion?.exit !== undefined;
    const traversing = motion?.traverse !== undefined;
    const distance = routeDistance(run.stage);
    const arriving = traversing || motion?.arrival !== undefined ? run.incoming : [];
    const waveEntrance = traversing ? THREE.MathUtils.clamp((motion.traverse - .16) / .84, 0, 1) : motion?.arrival;
    const visible = [...run.enemies, ...arriving, ...run.fallen];
    const current = new Set(visible.map(enemy => enemy.id));
    for (const [id, model] of enemies) {
      if (current.has(id)) continue;
      scene.remove(model.body);
      if (model.perch) scene.remove(model.perch);
      for (const material of model.fadeMaterials ?? []) material.dispose();
      enemies.delete(id);
    }
    for (const enemy of visible) {
      const incoming = arriving.includes(enemy);
      const entrance = incoming ? waveEntrance : run.stage > 0 ? entry : 1;
      if (!enemies.has(enemy.id)) {
        const model = person(false, monsters[enemy.type]);
        if (enemy.type === 'sniper') {
          model.perch = new THREE.Group();
          block(model.perch, 0x556760, 0, -.12, 0, 1.52, .2, 1.2);
          for (const x of [-.54, .54]) block(model.perch, 0x354742, x, -1.15, .38, .15, 2.19, .16);
          scene.add(model.perch);
          block(model.arms[1], 0x273b3c, 0, -.49, .15, .15, .29, .54);
          block(model.arms[1], 0xd6b771, 0, -.36, .24, .06, .06, .17);
        }
        enemies.set(enemy.id, model);
        scene.add(model.body);
      }
      const model = enemies.get(enemy.id);
      const { body, feet, arms } = model;
      const fallen = enemy.fall !== undefined;
      const delay = (enemy.id % 4) * .045;
      const walk = !fallen && entrance < 1 ? THREE.MathUtils.clamp((entrance - delay) / (1 - delay), 0, 1) : 1;
      const remaining = 1 - THREE.MathUtils.smoothstep(walk, 0, 1);
      const side = (enemy.x === 0 ? enemy.id % 2 ? 1 : -1 : Math.sign(enemy.x));
      const elevated = enemy.row === 'upper';
      const back = elevated ? -.7 : enemy.view === 0 ? Math.min(-.45, Math.max(-3.7, -10.4 - enemy.z))
        : Math.min(0, Math.max(-.85, -8.6 - enemy.z));
      const across = side * (elevated ? .32 : enemy.view === 0 ? .72 : 1.2);
      const stride = reducedMotion.matches ? 0 : entrance < 1
        ? Math.sin(walk * Math.PI * (elevated ? 4 : 9) + enemy.id) * Math.sin(walk * Math.PI) * .62
        : Math.sin(enemy.age * 7 + enemy.id) * .42;
      const flight = fallen ? Math.min(1, enemy.fall / fallDuration) : 0;
      const land = reducedMotion.matches && fallen ? 1 : flight;
      const jump = Math.sin(land * Math.PI) * .56;
      const push = fallen ? .24 + 1.05 * (1 - (1 - land) ** 2) : 0;
      const travel = fallen ? enemy.travel : incoming ? traversing ? dockSectionSpacing : distance : run.travel;
      const position = world(enemy.view, enemy.x + across * remaining,
        elevation[enemy.row] + jump + land * .18 - (elevated ? .8 * remaining : 0),
        enemy.z - push + back * remaining, travel);
      if (model.perch) {
        const base = world(enemy.view, enemy.lane, elevation[enemy.row], enemy.z, travel);
        model.perch.position.set(base.x, base.y, base.z);
        model.perch.rotation.y = angleOf(enemy.view);
      }
      body.position.set(position.x, position.y, position.z);
      body.rotation.y = angleOf(enemy.view) + .16 * Math.sin(enemy.age * 2 + enemy.id)
        + Math.atan2(-across, -back) * remaining;
      if (fallen) {
        fadeModel(model, 1 - THREE.MathUtils.smoothstep(enemy.fall, fallDuration + .22, defeatedLifetime));
      } else if (model.fadeMaterials) fadeModel(model, 1);
      feet.forEach((leg, i) => { leg.rotation.x = stride * (i ? 1 : -1); });
      arms.forEach((arm, i) => { arm.rotation.x = enemy.attack ? -1.65 : enemy.type === 'sniper' ? -1.35 : -.7 + stride * (i ? 1 : -1); });
      body.rotation.x = 0;
      arms.forEach(arm => { arm.rotation.z = 0; });
      const impact = enemy.hit / hitDuration;
      if (fallen) {
        body.rotation.x = -Math.PI / 2 * (1 - (1 - land) ** 2);
        feet.forEach((leg, index) => { leg.rotation.x = (index ? -.29 : .2) * (1 - land) - .05; });
        arms.forEach((arm, index) => {
          arm.rotation.x = -.8 * (1 - land) - .1;
          arm.rotation.z = (index ? 1 : -1) * (.36 + (1 - land) * .68);
        });
      } else if (enemy === grappler) {
        const flinch = Math.min(1, (enemy.stagger ?? 0) / .56);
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
    const position = world(run.view, run.x, 0, playerDepth + run.depth, run.travel);
    if (leaving || traversing) {
      const center = Math.min(1, leaving ? motion.exit / .22 : motion.traverse * 4);
      position.x *= 1 - center;
      position.z += (playerDepth - run.travel - zoneOffset - position.z) * center - (motion.travel - run.travel);
    } else if (traveling) {
      const progress = motion.travel / distance;
      position.x *= 1 - progress;
      position.z += (playerDepth - distance - zoneOffset - position.z) * progress;
    }
    player.body.position.set(position.x, position.y, position.z);
    posePlayer(player, run, motion, reducedMotion.matches, moveDirection, aiming, target);
    if (bout) {
      player.body.rotation.y = bout.yaw;
      player.body.rotation.x = .12;
      player.body.position.y = -.05;
      player.feet[0].rotation.x = -.32;
      player.feet[1].rotation.x = .25;
      player.knees.forEach(knee => { knee.rotation.x = .5; });
      const punch = run.melee ? Math.sin(Math.PI * run.melee / .36) : 0;
      player.arms[0].rotation.x = 1.08;
      player.arms[0].rotation.z = .28;
      player.arms[1].rotation.x = .74 + punch * .99;
      player.arms[1].rotation.z = -.1;
      player.elbows[0].rotation.x = .95;
      player.elbows[1].rotation.x = .95 - punch * .83;
      for (const gear of Object.values(player.gear)) gear.visible = false;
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

  function drawHud(run, active, lootProgress, target) {
    context.clearRect(0, 0, width, height);
    if (!active) return;
    const ink = weapons[run.weapon].color;
    const weaponTip = project(run, run.x + .36, 1.24, playerDepth + run.depth - .52);
    for (const enemy of run.enemies) {
      if (enemy.view !== run.view) continue;
      const size = monsters[enemy.type].scale;
      const head = project(run, enemy.x, elevation[enemy.row] + 1.94 * size, enemy.z);
      if (enemy.breached) {
        context.font = 'bold 15px monospace';
        context.textAlign = 'center';
        context.fillStyle = '#ffab82';
        context.fillText('!', head.x, head.y - 4);
      }
      if (enemy.attack) {
        const ground = project(run, enemy.attack.x, .01, enemy.attack.z);
        if (enemy.type === 'sniper') line(head, ground, '#ff796781', 1);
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
      if (enemy.breached || enemy === target || enemy.hit > 0) {
        context.fillStyle = '#101f1c';
        context.fillRect(head.x - 13, head.y + 2, 26, 3);
        context.fillStyle = enemy.hit > hitDuration / 2 ? '#fdf9cc' : ink;
        context.fillRect(head.x - 13, head.y + 2, 26 * enemy.health / enemy.maxHealth, 3);
      }
    }
    for (const pickup of run.pickups) {
      const ground = project(run, pickup.x, .04, pickup.z, pickup.view);
      const color = pickup.weapon ? '#fff2a6' : weapons[pickup.supply].color;
      if (lootProgress > 0) {
        const side = (pickup.view - run.view + 4) % 4;
        const fromX = ground.visible ? THREE.MathUtils.clamp(ground.x, 9, width - 9)
          : side === 1 ? width - 9 : side === 3 ? 9 : width / 2;
        const fromY = ground.visible ? THREE.MathUtils.clamp(ground.y, 9, height - 9) : height * .76;
        const blend = lootProgress ** 2;
        const x = THREE.MathUtils.lerp(fromX, Math.min(73, width * .24), blend);
        const y = THREE.MathUtils.lerp(fromY, height + 8, blend) - Math.sin(lootProgress * Math.PI) * 40;
        const size = THREE.MathUtils.lerp(10, 4, lootProgress);
        line({ x: THREE.MathUtils.lerp(x, fromX, .2), y: y - 11 }, { x, y }, color, 2);
        context.fillStyle = color;
        context.beginPath();
        context.moveTo(x, y - size);
        context.lineTo(x + size, y);
        context.lineTo(x, y + size);
        context.lineTo(x - size, y);
        context.closePath();
        context.fill();
        continue;
      }
      if (!ground.visible || ground.x < 0 || ground.x > width || ground.y < 0 || ground.y > height) continue;
      context.beginPath();
      context.ellipse(ground.x, ground.y, 5, 2.5, 0, 0, Math.PI * 2);
      context.fillStyle = '#d2c4946b';
      context.fill();
    }
    if (run.beam) {
      const to = project(run, run.beam.x, elevation[run.beam.row] + 1.05, run.beam.z, run.beam.view);
      line(weaponTip, to, '#83ffd763', 7);
      line(weaponTip, to, '#caffee', 2);
    }
    for (const shot of run.shots) {
      if (shot.view !== run.view) continue;
      const from = project(run, shot.x - shot.vx * .035, shot.y - shot.vy * .035, shot.z - shot.vz * .035);
      line(from, project(run, shot.x, shot.y, shot.z), weapons.sidearm.color, 2);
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
      if (burst.view !== run.view) continue;
      const progress = burst.age / burstDuration;
      const y = elevation[burst.row];
      const color = weapons[burst.weapon].color;
      context.globalAlpha = (1 - progress) * .86;
      if (burst.weapon === 'shotgun') {
        const start = project(run, burst.originX + .36, 1.24, burst.originZ - .35);
        for (const offset of [-1.65, -.85, 0, .85, 1.65]) {
          line(start, project(run, burst.x + offset, y + .95, burst.z), color, offset === 0 ? 2.6 : 1.55);
        }
      } else {
        context.beginPath();
        for (let i = 0; i <= 32; i++) {
          const angle = i / 32 * Math.PI * 2;
          const radius = .3 + 2.55 * progress;
          const point = project(run, burst.x + Math.cos(angle) * radius, y + .14, burst.z + Math.sin(angle) * radius);
          if (i === 0) context.moveTo(point.x, point.y);
          else context.lineTo(point.x, point.y);
        }
        context.closePath();
        context.fillStyle = '#aebfff36';
        context.fill();
        context.strokeStyle = color;
        context.lineWidth = 3;
        context.stroke();
      }
    }
    context.globalAlpha = 1;
    if (run.hurt > .6) {
      context.strokeStyle = '#ff5e4a9e';
      context.lineWidth = 5;
      context.strokeRect(0, 0, width, height);
    }
    if (underBreach(run) || run.melee || run.reload) return;
    const depth = target?.z ?? -1.4;
    const aimHeight = elevation[target?.row ?? 'lower'] + (target ? monsters[target.type].scale : 1) * 1.03;
    const aim = project(run, run.x, aimHeight, depth);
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

  return {
    resize,
    render(run, active, entry, motion, moveDirection, aiming, grappler, closeup, lootProgress, reloadCloseup) {
      zoneOffset = stageOffset(run.stage);
      const night = isDock(run.stage);
      market.visible = !night;
      dock.visible = night;
      scene.background = night ? dockSky : marketSky;
      scene.fog = night ? dockFog : marketFog;
      if (run.phase === 'clear' || run.phase === 'checkpoint') {
        motion = { view: 0, travel: run.travel + exitDistance(run.stage), exit: 1 };
      }
      sections.forEach((section, index) => { section.visible = index === run.stage; });
      const opening = THREE.MathUtils.smoothstep(motion?.exit ?? 0, 0, .32);
      shutter.position.y = opening * 3.45;
      let bout = null;
      if (grappler) {
        const protagonist = world(run.view, run.x, 0, playerDepth + run.depth, run.travel);
        const opponent = world(grappler.view, grappler.x, 0, grappler.z, run.travel);
        const yaw = Math.atan2(protagonist.x - opponent.x, protagonist.z - opponent.z);
        bout = { protagonist, opponent, yaw };
      }
      updateCamera(run, entry, motion, bout, closeup, reloadCloseup);
      const target = active && !run.reload ? targetAt(run) : null;
      drawActors(run, entry, motion, moveDirection, aiming, grappler, bout, target);
      clearPlayerSightline();
      renderer.render(scene, camera);
      drawHud(run, active && closeup === 0, lootProgress, target);
    },
  };
}
