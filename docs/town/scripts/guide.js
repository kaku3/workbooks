import {wardrobeAt,walkingLane} from './life.js';

export function createGuide(T, scene, resources, town, camera, reduced) {
  const {box, mesh} = resources;
  const root = new T.Group();
  root.name = 'town-guide';
  // Match the .31-wide body and roughly 1.18-high silhouette of pedestrians.
  root.scale.setScalar(.78);
  root.rotation.order = 'YXZ';
  scene.add(root);
  // These materials belong to the guide; seasonal colors never recolor the town.
  const coat=new T.MeshStandardMaterial({color:0xc47e50,roughness:.9});
  const collar=new T.MeshStandardMaterial({color:0xf3eee2,roughness:.9});
  const hat=new T.MeshStandardMaterial({color:0x23334d,roughness:.9});
  box(.4, .54, .3, 0, .78, 0, coat, root);
  box(.42, .12, .32, 0, 1.07, 0, collar, root);
  mesh(new T.SphereGeometry(.2, 12, 8), 0xd8b49a, 0, 1.32, 0, root);
  box(.4, .09, .4, 0, 1.48, 0, hat, root);
  box(.43, .04, .18, 0, 1.44, .2, hat, root);
  const scarf=new T.Group();root.add(scarf);
  box(.44,.09,.35,0,1.1,0,0xd4b16c,scarf);
  box(.1,.3,.045,-.1,.93,.185,0xd4b16c,scarf);
  let wardrobe='';
  for (const x of [-.075, .075]) box(.035, .04, .025, x, 1.34, .185, 0x23334d, root);
  const legs = [], arms = [];
  for (const side of [-1, 1]) {
    const leg = new T.Group(); leg.position.set(side * .12, .53, 0); root.add(leg);
    box(.14, .4, .16, 0, -.2, 0, 0x23334d, leg);
    box(.17, .1, .25, 0, -.42, .035, 0x394853, leg);
    legs.push(leg);
    const arm = new T.Group(); arm.position.set(side * .29, .99, 0); root.add(arm);
    box(.13, .38, .14, 0, -.17, 0, coat, arm);
    mesh(new T.SphereGeometry(.085, 8, 6), 0xd8b49a, 0, -.39, 0, arm);
    arms.push(arm);
  }

  let firstVisit = true;
  try {
    firstVisit = !localStorage.getItem('workbooks-town:instructions-seen');
    localStorage.setItem('workbooks-town:instructions-seen', '1');
  } catch { /* Instructions still work when browser storage is unavailable. */ }
  const canvas = document.createElement('canvas');
  canvas.width = 1024; canvas.height = 288;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#f8f6f0'; ctx.fillRect(0, 0, 1024, 288);
  ctx.strokeStyle = '#9aa9ab'; ctx.lineWidth = 8; ctx.strokeRect(4, 4, 1016, 280);
  ctx.fillStyle = '#23334d'; ctx.textAlign = 'center';
  ctx.font = 'bold 40px sans-serif'; ctx.fillText('ようこそ、WORKBOOKS TOWNへ', 512, 70);
  ctx.font = '35px sans-serif';
  ctx.fillText('左右にスワイプ・ドラッグして散策', 512, 151);
  ctx.fillText('気になる教材を選んで遊ぶ', 512, 216);
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  const material = new T.MeshBasicMaterial({map: texture, transparent: true, depthWrite: false, depthTest: false});
  const instructions = new T.Mesh(new T.PlaneGeometry(6.6, 1.86), material);
  instructions.renderOrder = 5;
  instructions.name = 'station-instructions';
  const anchor = town.bend(1.6), angle = (1.6 - 30) / town.R;
  // Leave room for the conversation marker above the guide's head.
  instructions.position.set(anchor.x - Math.sin(angle) * 3.65, 4.25, anchor.z + Math.cos(angle) * 3.65);
  scene.add(instructions);
  const targets = [];
  root.traverse(object => { if (object.isMesh) targets.push(object); });
  let x = 1.6, lastMoving = true, idleSince = 0, waveUntil = 0, step = 0;
  let lastSpeed = 0, lastFocus = 0, dashing = false;

  return {
    targets,
    setDate(date){
      const next=wardrobeAt(date);if(next.id===wardrobe)return;
      wardrobe=next.id;coat.color.setHex(next.coat);collar.color.setHex(next.collar);hat.color.setHex(next.hat);scarf.visible=next.scarf;
    },
    project(height=1.9) { return root.localToWorld(new T.Vector3(0,height,0)).project(camera); },
    wave(now) { waveUntil = now + 1800; },
    snapshot() {
      return {x, speed: lastSpeed, motion:lastSpeed===0?'idle':dashing?'dash':'walk', scale:root.scale.x, wardrobe,scarf:scarf.visible,
        outfitMaterials:[coat.uuid,collar.uuid,hat.uuid],firstVisit, instructionCorners:
        [[-3.3, -.93], [3.3, .93]].map(([x,y]) =>
          instructions.localToWorld(new T.Vector3(x,y,0)).project(camera).toArray())};
    },
    update(dt, now, focus, travelling, speaking=false) {
      const target = focus + 1.6;
      const distance = target - x;
      const gap = Math.abs(distance), focusSpeed = Math.abs(focus-lastFocus)/Math.max(dt,.001);
      lastFocus = focus;
      dashing = !reduced.matches && (dashing ? gap>.45 : gap>3 || (focusSpeed>12 && gap>.4));
      const speed = dashing ? Math.min(32,Math.max(9,gap*3,focusSpeed*1.1)) : 2.1;
      const travel = Math.sign(distance) * Math.min(Math.abs(distance), dt * speed);
      x = reduced.matches ? target : x + travel;
      const walking = !reduced.matches && Math.abs(distance) > .03;
      lastSpeed = walking ? speed : 0;
      const angle = (x - 30) / town.R, point = town.bend(x), lane = walkingLane(x,3.65);
      root.position.set(point.x - Math.sin(angle) * lane, .15, point.z + Math.cos(angle) * lane);
      root.rotation.y = walking ? -angle + (distance > 0 ? Math.PI / 2 : -Math.PI / 2) :
        Math.atan2(camera.position.x - root.position.x, camera.position.z - root.position.z);
      step += dt * (dashing ? 22 : 8);
      root.rotation.x = dashing && walking ? -.3 : 0;
      root.position.y += dashing && walking ? Math.abs(Math.sin(step))*.065 : 0;
      legs.forEach((leg, index) => { leg.rotation.x = walking ? Math.sin(step + index * Math.PI) * (dashing ? 1 : .6) : 0; });
      if (lastMoving && !walking) { idleSince = now; waveUntil = now + 1800; }
      if (!walking && now - idleSince > 10000) { idleSince = now; waveUntil = now + 1800; }
      arms[0].rotation.x = walking ? Math.sin(step + Math.PI) * (dashing ? .95 : .45) : 0;
      arms[1].rotation.x = walking ? Math.sin(step) * (dashing ? .95 : .45) : 0;
      arms[1].rotation.z = !reduced.matches && !walking && now < waveUntil ? -2.5 + Math.sin(now / 110) * .28 : 0;
      lastMoving = walking;
      instructions.quaternion.copy(camera.quaternion);
      const desired = focus < 4 && !travelling && !speaking ? (firstVisit ? 1 : .78) : 0;
      material.opacity += (desired - material.opacity) * (1 - Math.exp(-dt * 8));
      instructions.visible = material.opacity > .01 && !speaking;
      if (firstVisit && !reduced.matches && desired) instructions.scale.setScalar(1.04 + Math.sin(now / 700) * .015);
      else instructions.scale.setScalar(1);
    }
  };
}
