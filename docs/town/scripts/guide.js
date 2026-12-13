import {wardrobeAt,walkingLane} from './life.js';

// Use the same leg phase as the animation. Dash contacts are thinned to keep the samples distinct.
function crossedStep(previous, next, dashing=false) {
  const stride = Math.PI * (dashing ? 2 : 1);
  return Math.floor((previous + Math.PI / 2) / stride) < Math.floor((next + Math.PI / 2) / stride);
}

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
  canvas.width = 1024; canvas.height = 384;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#f8f6f0'; ctx.fillRect(0, 0, 1024, 384);
  ctx.strokeStyle = '#b7b2a4'; ctx.lineWidth = 3; ctx.strokeRect(18, 18, 988, 348);
  ctx.fillStyle = '#344540'; ctx.textAlign = 'center';
  ctx.font = 'bold 50px sans-serif'; ctx.fillText('ようこそ、WORKBOOKS TOWNへ', 512, 100);
  ctx.font = 'bold 52px sans-serif';
  ctx.fillText('左右にスワイプ・ドラッグして散策', 512, 208);
  ctx.font = '48px sans-serif';
  ctx.fillText('気になる教材を選んで遊ぶ', 512, 300);
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  // Bake the two downlights into an emissive map, preserving the dark lettering.
  const lightCanvas = document.createElement('canvas');
  lightCanvas.width = 1024; lightCanvas.height = 384;
  const lightCtx = lightCanvas.getContext('2d');
  lightCtx.fillStyle = '#303030'; lightCtx.fillRect(0, 0, 1024, 384);
  for (const x of [205, 819]) {
    const wash = lightCtx.createRadialGradient(x, 0, 30, x, 0, 510);
    wash.addColorStop(0, '#ffffff'); wash.addColorStop(1, 'rgba(255,255,255,0)');
    lightCtx.fillStyle = wash; lightCtx.fillRect(0, 0, 1024, 384);
  }
  lightCtx.globalCompositeOperation = 'multiply'; lightCtx.drawImage(canvas, 0, 0);
  const lightTexture = new T.CanvasTexture(lightCanvas); lightTexture.colorSpace = T.SRGBColorSpace;
  const material = new T.MeshStandardMaterial({map: texture, roughness: .95,
    emissive: 0xffe6b3, emissiveMap: lightTexture, emissiveIntensity: firstVisit ? .18 : .1});
  const instructions = new T.Mesh(new T.PlaneGeometry(7.8, 2.93), material);
  instructions.name = 'station-instructions';
  // A grounded sign on the near side of the road, aligned with the street.
  const sign = new T.Group();
  sign.name = 'station-welcome-sign';
  const anchor = town.bend(6), angle = (6 - 30) / town.R;
  sign.position.set(anchor.x - Math.sin(angle) * 16, 0, anchor.z + Math.cos(angle) * 16);
  sign.rotation.y = -angle;
  box(8, 3.13, .16, 0, 2, 0, 0x8c9388, sign);
  for (const x of [-3, 3]) {
    box(.14, .8, .14, x, .32, 0, 0x8c9388, sign);
    box(.44, .08, .65, x, -.035, 0, 0x8c9388, sign);
  }
  instructions.position.set(0, 2, .085);
  sign.add(instructions);
  for (const x of [-2.4, 2.4]) {
    box(.1, .35, .1, x, 3.66, 0, 0x68756d, sign);
    box(.1, .1, .75, x, 3.8, .35, 0x68756d, sign);
    box(.85, .16, .4, x, 3.76, .7, 0x68756d, sign);
    box(.68, .035, .3, x, 3.665, .7, resources.lampMaterial, sign);
  }
  const spillCanvas = document.createElement('canvas'); spillCanvas.width = 64; spillCanvas.height = 64;
  const spillCtx = spillCanvas.getContext('2d'), spill = spillCtx.createRadialGradient(32,32,2,32,32,32);
  spill.addColorStop(0, 'rgba(255,223,157,.55)'); spill.addColorStop(1, 'rgba(255,223,157,0)');
  spillCtx.fillStyle = spill; spillCtx.fillRect(0,0,64,64);
  const spillTexture = new T.CanvasTexture(spillCanvas); spillTexture.colorSpace = T.SRGBColorSpace;
  const spillMaterial = new T.MeshBasicMaterial({map:spillTexture,transparent:true,depthWrite:false,opacity:0});
  const groundGlow = new T.Mesh(new T.PlaneGeometry(10,4),spillMaterial);
  groundGlow.rotation.x = -Math.PI/2; groundGlow.position.set(0,-.063,1.5); sign.add(groundGlow);
  scene.add(sign);
  const targets = [];
  root.traverse(object => { if (object.isMesh) targets.push(object); });
  let x = 1.6, lastMoving = true, idleSince = 0, waveUntil = 0, step = 0;
  let lastSpeed = 0, lastFocus = 0, dashing = false;
  let entryWalk=null,idleDestination=null;

  return {
    targets,model:root,
    setIdleDestination(value){idleDestination=value;},
    idleArrived(){return idleDestination!==null&&Math.abs(x-idleDestination)<.08;},
    readyForEntry(focus) { return Math.abs(x-focus-1.6)<.15; },
    enter(destination) {
      const floor=destination.userData.floor;
      entryWalk={from:root.position.clone(),porch:destination.parent.localToWorld(new T.Vector3(0,floor,1.15)),
        inside:destination.parent.localToWorld(new T.Vector3(0,floor,-.35)),progress:0};
    },
    exit(destination,focus) {
      x=lastFocus=focus+1.6;
      const angle=(x-30)/town.R,point=town.bend(x),lane=walkingLane(x,3.65);
      entryWalk={exiting:true,from:destination.parent.localToWorld(new T.Vector3(0,destination.userData.floor,-.35)),
        porch:destination.parent.localToWorld(new T.Vector3(0,destination.userData.floor,1.15)),
        inside:new T.Vector3(point.x-Math.sin(angle)*lane,.15,point.z+Math.cos(angle)*lane),progress:0};
      root.position.copy(entryWalk.from);root.visible=true;
    },
    cancelEntry() { entryWalk=null;root.visible=true; },
    get entered() { return entryWalk?.progress===1; },
    setLighting(night) {
      material.emissiveIntensity = (firstVisit ? .18 : .1) + night * 1.15;
      spillMaterial.opacity = night * .45;
    },
    setDate(date){
      const next=wardrobeAt(date);if(next.id===wardrobe)return;
      wardrobe=next.id;coat.color.setHex(next.coat);collar.color.setHex(next.collar);hat.color.setHex(next.hat);scarf.visible=next.scarf;
    },
    project(height=1.9) { return root.localToWorld(new T.Vector3(0,height,0)).project(camera); },
    wave(now) { waveUntil = now + 1800; },
    snapshot() {
      return {x, speed: lastSpeed, motion:entryWalk?(entryWalk.exiting?'exit':'enter'):lastSpeed===0?'idle':dashing?'dash':'walk', entryProgress:entryWalk?.progress??null,visible:root.visible,scale:root.scale.x, wardrobe,scarf:scarf.visible,
        outfitMaterials:[coat.uuid,collar.uuid,hat.uuid],firstVisit, signGlow:material.emissiveIntensity, instructionCorners:
        [[-3.9, -1.465], [3.9, 1.465]].map(([x,y]) =>
          instructions.localToWorld(new T.Vector3(x,y,0)).project(camera).toArray())};
    },
    update(dt, now, focus, travelling, speaking=false) {
      const previousStep=step;
      if(entryWalk) {
        entryWalk.progress=Math.min(1,entryWalk.progress+dt/1.15);
        const p=entryWalk.progress,split=entryWalk.exiting?.4:.65,first=p<split;
        const from=first?entryWalk.from:entryWalk.porch,to=first?entryWalk.porch:entryWalk.inside;
        root.position.lerpVectors(from,to,first?p/split:(p-split)/(1-split));
        root.rotation.set(0,Math.atan2(to.x-from.x,to.z-from.z),0);
        step+=dt*9;lastSpeed=p<1?2.5:0;
        legs.forEach((leg,index)=>{leg.rotation.x=Math.sin(step+index*Math.PI)*.6;});
        arms.forEach((arm,index)=>{arm.rotation.set(Math.sin(step+(index?0:Math.PI))*.4,0,0);});
        root.visible=entryWalk.exiting||p<1;
        return p<1&&!reduced.matches&&crossedStep(previousStep,step)?'walk':null;
      }
      const target = idleDestination??(focus + 1.6);
      const distance = target - x;
      const gap = Math.abs(distance), focusSpeed = Math.abs(focus-lastFocus)/Math.max(dt,.001);
      lastFocus = focus;
      dashing = idleDestination===null && !reduced.matches && (dashing ? gap>.45 : gap>3 || (focusSpeed>12 && gap>.4));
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
      return walking&&crossedStep(previousStep,step,dashing)?(dashing?'dash':'walk'):null;
    }
  };
}
