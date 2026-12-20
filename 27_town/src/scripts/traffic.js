import {VEHICLE_PRIZES,PRIZES} from './prize-catalog.js';
import {createVehiclePrize} from './prize-models.js';
import {advanceVehicle} from './vehicle-motion.js';
import {walkingLane} from './life.js';
function signalLight(now){const phase=(now/1000)%15;return phase<7?0:phase<9?1:2;}
export function actorVisibility(current,desired,initialized,inView){return !initialized||!inView?desired:current;}

export function createSignals(T,scene,box,crossings){
const signals=[];for(let x of crossings)for(let side of [-1,1]){let g=new T.Group();g.position.set(x+side*1.3,0,side<0?4.25:9.8);g.rotation.y=side<0?Math.PI/2:-Math.PI/2;scene.add(g);box(.12,2.65,.12,0,1.32,0,0x586577,g);box(1.02,.43,.28,0,2.65,0,0x23334d,g);let lamps=[];for(let j=0;j<3;j++){let mat=new T.MeshStandardMaterial({color:[0x43a99a,0xe3b45c,0xd85b52][j],emissive:[0x43a99a,0xe3b45c,0xd85b52][j],emissiveIntensity:0});let m=new T.Mesh(new T.SphereGeometry(.125,10,8),mat);m.scale.z=.45;m.position.set((j-1)*.31,2.65,.15);g.add(m);lamps.push(mat)}signals.push(lamps)}function updateSignals(now){let lit=signalLight(now);signals.forEach(l=>l.forEach((m,j)=>{m.emissiveIntensity=j===lit?1.8:0;m.color.setHex(j===lit?[0x43a99a,0xe3b45c,0xd85b52][j]:0x39444d)}))}

return updateSignals;
}
export function createTraffic(T,scene,resources,town,readOwned=()=>({})){
const {mesh,box}=resources;
const {bend,R,roadStart,roadEnd,roadLength,crossings}=town;
const actors=[],vehicleCount=5,pedestrianCount=12;
const headlamp=new T.MeshStandardMaterial({color:0xffedac,emissive:0xffedac,emissiveIntensity:0});
const taillamp=new T.MeshStandardMaterial({color:0xd85b52,emissive:0xff3824,emissiveIntensity:0});
const cabinWindow=new T.MeshStandardMaterial({color:0x83a9b5,emissive:0xffd98b,emissiveIntensity:0});
const dayWindow=new T.Color(0x83a9b5),nightWindow=new T.Color(0xffd98b);
// Soft light spreads from each headlamp and fades toward the road.
const canvas=document.createElement('canvas');canvas.width=128;canvas.height=64;
const context=canvas.getContext('2d'),pixels=context.createImageData(128,64);
for(let x=0;x<128;x++)for(let y=0;y<64;y++){
  const distance=x/127,width=.32+.4*distance,edge=Math.abs(y-31.5)/32;
  const spread=Math.exp(-3*Math.pow(edge/width,2))*Math.pow(1-edge*edge,2);
  const fade=(.25+.75*(1-Math.exp(-distance/ .07)))*Math.pow(1-distance,2);
  const index=(y*128+x)*4;
  pixels.data[index]=255;pixels.data[index+1]=225;pixels.data[index+2]=150;
  pixels.data[index+3]=Math.round(255*fade*spread);
}
context.putImageData(pixels,0,0);
const glowTexture=new T.CanvasTexture(canvas);
const glowMaterial=new T.MeshBasicMaterial({map:glowTexture,transparent:true,opacity:0,depthWrite:false,blending:T.AdditiveBlending});
const glows=[];
function headlightBeams(group,front,height,spacing,length,width,ground){
  const drop=height-ground;
  for(const side of [-1,1]){
    const glow=mesh(new T.PlaneGeometry(1,1),glowMaterial,front+length/2,(height+ground)/2,side*spacing,group);
    glow.rotation.set(-Math.PI/2,Math.atan2(drop,length),0);
    glow.scale.set(Math.hypot(length,drop),width*1.8,1);
    glow.visible=false;glows.push(glow);
  }
}
function updateLights(night){
  headlamp.emissiveIntensity=night*2.4;taillamp.emissiveIntensity=night*1.5;
  cabinWindow.color.copy(dayWindow).lerp(nightWindow,night);cabinWindow.emissiveIntensity=night*.9;
  glowMaterial.opacity=night*.22;for(const glow of glows)glow.visible=night>.001;
}
function actor(kind,i){
  const g=new T.Group();
  scene.add(g);
  const c=[0xe38e75,0x77b6b2,0xe3b45c,0x23334d][i%4];
  const B=(w,h,d,x,y,z,col)=>box(w,h,d,x,y,z,col,g);
  if(kind==='bus'){
    g.name=i===4?'town-yellow-bus':'town-bus';g.userData.vehicleType=i===4?'yellow-bus':'bus';
    B(4.7,1.45,1.3,0,1.02,0,i===4?0xeac24d:0xf3eee2);
    B(4.72,.28,1.32,0,.65,0,i===4?0xba8335:0x587b89);
    B(4.5,.12,1.26,0,1.8,0,0x587b89);
    for(const side of [-1,1]){
      for(let n=0;n<5;n++)B(.53,.55,.025,-1.7+n*.7,1.34,side*.66,cabinWindow);
      B(.56,1.12,.03,1.85,1.03,side*.666,0x23334d);
      B(.42,.5,.04,1.85,1.3,side*.687,cabinWindow);
      for(const x of [-1.5,1.45]){
        const wheel=mesh(new T.CylinderGeometry(.29,.29,.16,12),0x23334d,x,.31,side*.63,g);wheel.rotation.x=Math.PI/2;
      }
      B(.03,.18,.2,2.36,.66,side*.43,headlamp);
      B(.03,.18,.2,-2.36,.66,side*.43,taillamp);
    }
    B(.03,.65,1.08,2.36,1.26,0,0x83a9b5);
    B(.035,.2,.65,2.38,1.68,0,0xe3b45c);
    // Repeated windows and wheels share one draw call per geometry/material.
    const batches=new Map();for(const item of g.children){const key=item.geometry.uuid+'/'+item.material.uuid;if(!batches.has(key))batches.set(key,[]);batches.get(key).push(item);}
    for(const items of batches.values())if(items.length>1){
      const instance=new T.InstancedMesh(items[0].geometry,items[0].material,items.length);
      items.forEach((item,index)=>{item.updateMatrix();instance.setMatrixAt(index,item.matrix);g.remove(item);});g.add(instance);
    }
    headlightBeams(g,2.375,.66,.43,4,1.35,-.055);
  }else if(kind==='car'){
    const truck=i===1||i===4;
    g.userData.vehicleType=truck?'kei-truck':'car';
    if(truck){
      const body=0xf3eee2;
      B(2.1,.22,1.05,0,.4,0,body);
      B(.85,.82,.98,.6,.91,0,body);
      B(.93,.09,1.04,.6,1.36,0,body);
      B(.025,.4,.8,1.035,1.06,0,0x83a9b5);
      for(const z of [-.5,.5])B(.56,.36,.025,.64,1.08,z,0x83a9b5);
      // Open cargo bed with side rails, a tailgate and a small wooden crate.
      B(1.2,.08,.94,-.4,.56,0,0xb8b8ad);
      for(const z of [-.49,.49])B(1.25,.28,.07,-.4,.73,z,body);
      B(.07,.28,1.05,-1.01,.73,0,body);
      B(.42,.32,.55,-.42,.76,0,0xb59165);
      for(const z of [-.36,.36]){
        B(.03,.15,.2,1.065,.56,z,headlamp);
        B(.03,.12,.15,-1.065,.44,z,taillamp);
      }
    }else{
      B(2.1,.45,1.05,0,.45,0,c);
      B(1.15,.43,.95,-.15,.85,0,0xf3eee2);
      B(.12,.29,.85,.43,.85,0,0x83a9b5);
      for(const z of [-.36,.36]){
        B(.03,.15,.2,1.065,.48,z,headlamp);
        B(.03,.12,.15,-1.065,.48,z,taillamp);
      }
    }
    for(const x of [-.68,.68])for(const z of [-.49,.49]){
      const wheel=mesh(new T.CylinderGeometry(.22,.22,.16,12),0x23334d,x,.25,z,g);
      wheel.rotation.x=Math.PI/2;
    }
    headlightBeams(g,1.08,truck?.56:.48,.36,3,1.1,-.055);
  }else{
    B(.31,.48,.23,0,.64,0,c);
    mesh(new T.SphereGeometry(.16,10,8),0xd8b49a,0,1.02,0,g);
    g.userData.legs=[B(.12,.38,.13,-.09,.25,0,0x23334d),B(.12,.38,.13,.09,.25,0,0x23334d)];
  }
  const offset=(i+.5)/(kind==='car'?vehicleCount:pedestrianCount)*roadLength;
  actors.push({g,kind,i,halfLength:kind==='bus'?2.35:1.05,x:kind==='bus'?-8:i%2?roadStart+offset:roadEnd-offset});
}
for(let i=0;i<vehicleCount;i++)actor('car',i);for(let i=0;i<pedestrianCount;i++)actor('person',i);
actor('bus',5);
// The normal bus keeps its own slot; prize variants share the existing five cars.
const templates=new Map([['bus',actors.find(a=>a.kind==='bus').g],['kei-truck',actors.find(a=>a.g.userData.vehicleType==='kei-truck').g],['car',actors.find(a=>a.g.userData.vehicleType==='car').g]]);
for(const actor of actors.filter(a=>a.kind==='car'))actor.base={g:actor.g,kind:actor.kind,halfLength:actor.halfLength};
const variantModels=new Map(),known=new Set(),requests=[];
let lastCycle=0,variantCursor=0;
function ownedIds(){const value=readOwned(),owned=typeof value==='boolean'?(value?{'yellow-bus':1}:{}):value||{};return PRIZES.filter(p=>p.category==='vehicles'&&owned[p.id]>0).map(p=>p.id);}
function variantModel(id){
  if(!variantModels.has(id)){
    const prize=PRIZES.find(p=>p.id===id);if(!prize)return null;
    const group=createVehiclePrize(T,resources,prize,templates);group.visible=false;scene.add(group);
    group.traverse(object=>{if(object.material===glowMaterial)glows.push(object);});variantModels.set(id,group);
  }
  return variantModels.get(id);
}
function roadPoint(x,i){const dir=i%2?1:-1,z=dir>0?6:8.2,a=(x-30)/R,p=bend(x);return new T.Vector3(p.x-Math.sin(a)*z,.12,p.z+Math.cos(a)*z);}
function entryPoint(actor,id,onScreen,focus,reduced){
  if(!Number.isFinite(focus))return actor.x;
  if(reduced)return Math.max(roadStart+3,Math.min(roadEnd-3,focus+(actor.i%2?5:-5)));
  const half=PRIZES.find(p=>p.id===id)?.model==='bus'?2.35:1.35,dir=actor.i%2?1:-1;
  for(let distance=12;distance<=100;distance+=4){
    const x=focus-dir*distance;
    if(x<roadStart+half||x>roadEnd-half||onScreen(roadPoint(x,actor.i)))continue;
    if(actors.filter(a=>a!==actor&&a.kind!=='person'&&a.i%2===actor.i%2).some(a=>Math.min(Math.abs(a.x-x),roadLength-Math.abs(a.x-x))<a.halfLength+half+1.5))continue;
    return x;
  }
  return null;
}
function assignVariant(actor,id,now,x=null){
  actor.g.visible=false;
  if(id){const prize=PRIZES.find(p=>p.id===id);Object.assign(actor,{g:variantModel(id),kind:prize.model==='bus'?'bus':'car',halfLength:prize.model==='bus'?2.35:prize.model==='kei-truck'?1.05:1.35});}
  else Object.assign(actor,actor.base);
  actor.prize=id;actor.lastVariantAt=now;actor.densityInitialized=false;actor.pendingEntrance=!!id;
  if(x!==null)actor.x=x;
}
function requestAppearance(id){if(!ownedIds().includes(id))return false;const index=requests.indexOf(id);if(index>=0)requests.splice(index,1);requests.unshift(id);return true;}
function syncVariants(now,onScreen,{focus=null,reduced=false}={}){
  const ids=ownedIds();
  for(const id of ids)if(!known.has(id)){known.add(id);requests.push(id);}
  for(const actor of actors.filter(a=>a.base))if(actor.pendingEntrance&&onScreen(roadPoint(actor.x,actor.i)))actor.pendingEntrance=false;
  const changed=new Set();
  for(let attempts=requests.length;attempts>0&&requests.length;attempts--){
    const id=requests[0];if(!ids.includes(id)){requests.shift();continue;}
    const existing=actors.find(a=>a.prize===id);
    if(existing&&onScreen(roadPoint(existing.x,existing.i))){requests.shift();continue;}
    const candidates=actors.filter(a=>a.base&&!changed.has(a)&&(!a.pendingEntrance||a===existing)&&(reduced||!onScreen(roadPoint(a.x,a.i)))).sort((a,b)=>(a===existing?-1:b===existing?1:0)||((a.prize?1:0)-(b.prize?1:0))||a.i-b.i);
    let selected=null,entry=null;
    for(const candidate of candidates){const x=entryPoint(candidate,id,onScreen,focus,reduced);if(x!==null){selected=candidate;entry=x;break;}}
    if(!selected)break;
    if(existing&&existing!==selected)assignVariant(existing,null,now);
    assignVariant(selected,id,now,entry);changed.add(selected);requests.shift();
  }
  if(!requests.length&&now-lastCycle>14000&&ids.length){
    const actor=actors.find(a=>a.base&&!a.pendingEntrance&&now-(a.lastVariantAt||0)>12000&&!onScreen(roadPoint(a.x,a.i)));
    if(actor){const palette=[...ids,null];for(let n=0;n<palette.length;n++){const id=palette[variantCursor++%palette.length];if(id===actor.prize||id&&actors.some(a=>a.prize===id))continue;assignVariant(actor,id,now);break;}lastCycle=now;}
  }
  for(const actor of actors.filter(a=>a.base))if(actor.prize&&!ids.includes(actor.prize)&&!onScreen(roadPoint(actor.x,actor.i)))assignVariant(actor,null,now);
}
let lastActorTime=null;
function moveActors(now,population={cars:1,people:1},onScreen=()=>false,options={}){
  syncVariants(now,onScreen,options);
  updateLights(population.night??0);
  const t=now/1000;
  const dt=lastActorTime===null?0:Math.max(0,Math.min((now-lastActorTime)/1000,.5));
  lastActorTime=now;
  const cars=actors.filter(actor=>actor.kind!=='person'&&actor.g.visible);
  for(const actor of actors){
    let {g,kind,i}=actor;const car=kind!=='person',dir=i%2?1:-1;
    let x;
    if(car){
      let leaderGap=Infinity,leaderHalfLength=1.05;
      for(const other of cars){
        if(other===actor||other.i%2!==i%2)continue;
        const gap=((other.x-actor.x)*dir+roadLength)%roadLength;
        if(gap<leaderGap){leaderGap=gap;leaderHalfLength=other.halfLength;}
      }
      actor.x=advanceVehicle(actor.x,dir,dt*2.8,signalLight(now),crossings,actor.halfLength,leaderGap,leaderHalfLength);
      if(actor.x>roadEnd)actor.x-=roadLength;
      if(actor.x<roadStart)actor.x+=roadLength;
      x=actor.x;
    }else{
      actor.x+=dir*dt*.65;
      if(actor.x>roadEnd)actor.x-=roadLength;
      if(actor.x<roadStart)actor.x+=roadLength;
      x=actor.x;
    }
    g=actor.g;kind=actor.kind;
    // Pass on the building side of the cafe terrace instead of through its chairs.
    const z=car?(dir>0?6:8.2):walkingLane(x,i%3===0?4.15:3.05);
    const a=(x-30)/R,p=bend(x);
    g.position.set(p.x-Math.sin(a)*z,.12,p.z+Math.cos(a)*z);
    const desired=!!actor.prize||(kind==='bus'&&i===5)||(car?i<Math.max(1,Math.ceil(vehicleCount*population.cars)):i<Math.max(1,Math.ceil(pedestrianCount*population.people)));
    // Density changes take effect offscreen, so people and cars do not pop into view.
    g.visible=actorVisibility(g.visible,desired,!!actor.densityInitialized,onScreen(g.position));
    actor.densityInitialized=true;
    g.rotation.y=-a+(car?(dir>0?0:Math.PI):(dir>0?Math.PI/2:-Math.PI/2));
    if(!car)g.userData.legs.forEach((l,j)=>l.rotation.x=Math.sin(t*8+j*Math.PI+i)*.45);
  }
}
const train=[];
for(let i=0;i<3;i++){
  const g=new T.Group();scene.add(g);g.name='town-train-'+i;
  const B=(w,h,d,x,y,z,c)=>box(w,h,d,x,y,z,c,g);
  B(4.4,1.55,1.5,0,1.02,0,0xf3eee2);
  B(4.45,.28,1.53,0,1.9,0,0x587b89);
  B(4.4,.24,1.53,0,.65,0,0x77a5a2);
  for(const x of [-1.5,-.5,.5,1.5])for(const z of [-.76,.76])B(.72,.65,.035,x,1.35,z,cabinWindow);
  for(const x of [-1.4,1.4])B(.6,.28,1.25,x,.26,0,0x23334d);
  if(i===0){
    B(.04,.65,1.1,2.22,1.35,0,0x23334d);
    for(const z of [-.48,.48])B(.05,.14,.17,2.24,.85,z,headlamp);
    headlightBeams(g,2.265,.85,.48,6,1.5,.1);
  }
  if(i===2)for(const z of [-.48,.48])B(.05,.14,.17,-2.24,.85,z,taillamp);
  train.push(g);
}
let trainOffset=0,trainSpeed=4.2,lastTrainX=null,lastTrainTime=null;
function moveTrain(now,arrivalX=null){
  let x;
  if(Number.isFinite(arrivalX)){x=arrivalX;trainOffset=x-(roadStart-15)-now/1000*4.2;}
  else{x=roadStart-15+((now/1000*4.2+trainOffset)%(roadLength+30)+(roadLength+30))%(roadLength+30);}
  const elapsed=(now-lastTrainTime)/1000;
  trainSpeed=Number.isFinite(arrivalX)&&lastTrainX!==null&&elapsed>0?Math.abs(x-lastTrainX)/elapsed:4.2;
  lastTrainX=x;lastTrainTime=now;
  train.forEach((g,i)=>{let q=x-i*4.65,a=(q-30)/R,p=bend(q),z=-7.5;g.position.set(p.x-Math.sin(a)*z,.12,p.z+Math.cos(a)*z);g.rotation.y=-a;g.visible=true});
}

return {moveActors,moveTrain,actors,train,requestAppearance,
  trainSound:focus=>({speed:trainSpeed,distance:Math.min(...train.map(car=>Math.hypot(car.position.x-focus.x,car.position.z-focus.z)))}),
  modelForPrize:id=>id==='mob-a'?actors.find(a=>a.kind==='person').g:id==='kei-truck'?templates.get('kei-truck'):VEHICLE_PRIZES.some(p=>p.id===id)?variantModel(id):undefined,snapshot:()=>({train:{speed:trainSpeed,x:lastTrainX},lights:{headlights:headlamp.emissiveIntensity,taillights:taillamp.emissiveIntensity,windows:cabinWindow.emissiveIntensity,groundGlow:glowMaterial.opacity,glows:glows.filter(glow=>glow.visible&&glow.parent.visible).length},signal:signalLight(lastActorTime??0),vehicles:actors.filter(actor=>actor.kind!=='person').map(actor=>({type:actor.kind,variant:actor.g.userData.vehicleType,x:actor.x,direction:actor.i%2?1:-1,halfLength:actor.halfLength,visible:actor.g.visible}))}),
  population:()=>({cars:actors.filter(actor=>actor.kind==='car'&&actor.g.visible).length,buses:actors.filter(actor=>actor.kind==='bus'&&actor.g.visible).length,
  people:actors.filter(actor=>actor.kind==='person'&&actor.g.visible).length})};
}
