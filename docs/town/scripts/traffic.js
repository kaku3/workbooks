function signalLight(now){const phase=(now/1000)%15;return phase<7?0:phase<9?1:2;}
export function actorVisibility(current,desired,initialized,inView){return !initialized||!inView?desired:current;}

export function createSignals(T,scene,box,crossings){
const signals=[];for(let x of crossings)for(let side of [-1,1]){let g=new T.Group();g.position.set(x+side*1.3,0,side<0?4.25:9.8);g.rotation.y=side<0?Math.PI/2:-Math.PI/2;scene.add(g);box(.12,2.65,.12,0,1.32,0,0x586577,g);box(1.02,.43,.28,0,2.65,0,0x23334d,g);let lamps=[];for(let j=0;j<3;j++){let mat=new T.MeshStandardMaterial({color:[0x43a99a,0xe3b45c,0xd85b52][j],emissive:[0x43a99a,0xe3b45c,0xd85b52][j],emissiveIntensity:0});let m=new T.Mesh(new T.SphereGeometry(.125,10,8),mat);m.scale.z=.45;m.position.set((j-1)*.31,2.65,.15);g.add(m);lamps.push(mat)}signals.push(lamps)}function updateSignals(now){let lit=signalLight(now);signals.forEach(l=>l.forEach((m,j)=>{m.emissiveIntensity=j===lit?1.8:0;m.color.setHex(j===lit?[0x43a99a,0xe3b45c,0xd85b52][j]:0x39444d)}))}

return updateSignals;
}
export function createTraffic(T,scene,resources,town){
const {mesh,box}=resources;
const {bend,R,roadStart,roadEnd,roadLength,crossings}=town;
const actors=[],vehicleCount=5,pedestrianCount=12;
function actor(kind,i){
  const g=new T.Group();
  scene.add(g);
  const c=[0xe38e75,0x77b6b2,0xe3b45c,0x23334d][i%4];
  const B=(w,h,d,x,y,z,col)=>box(w,h,d,x,y,z,col,g);
  if(kind==='car'){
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
        B(.03,.15,.2,1.065,.56,z,0xffedac);
        B(.03,.12,.15,-1.065,.44,z,0xd85b52);
      }
    }else{
      B(2.1,.45,1.05,0,.45,0,c);
      B(1.15,.43,.95,-.15,.85,0,0xf3eee2);
      B(.12,.29,.85,.43,.85,0,0x83a9b5);
    }
    for(const x of [-.68,.68])for(const z of [-.49,.49]){
      const wheel=mesh(new T.CylinderGeometry(.22,.22,.16,12),0x23334d,x,.25,z,g);
      wheel.rotation.x=Math.PI/2;
    }
  }else{
    B(.31,.48,.23,0,.64,0,c);
    mesh(new T.SphereGeometry(.16,10,8),0xd8b49a,0,1.02,0,g);
    g.userData.legs=[B(.12,.38,.13,-.09,.25,0,0x23334d),B(.12,.38,.13,.09,.25,0,0x23334d)];
  }
  const offset=(i+.5)/(kind==='car'?vehicleCount:pedestrianCount)*roadLength;
  actors.push({g,kind,i,x:i%2?roadStart+offset:roadEnd-offset});
}
for(let i=0;i<vehicleCount;i++)actor('car',i);for(let i=0;i<pedestrianCount;i++)actor('person',i);
// Stop the car's nose before the crossing; cars already past the line clear it.
function nextCarPosition(x,dir,distance,light,leaderGap=Infinity){
  let travel=Math.min(distance,Math.max(0,leaderGap-3));
  if(light!==0){
    for(const crossing of crossings){
      const stop=crossing-dir*2.5;
      const gap=(stop-x)*dir;
      if(gap>=-0.0001)travel=Math.min(travel,Math.max(0,gap));
    }
  }
  return x+dir*travel;
}
let lastActorTime=null;
function moveActors(now,population={cars:1,people:1},onScreen=()=>false){
  const t=now/1000;
  const dt=lastActorTime===null?0:Math.max(0,Math.min((now-lastActorTime)/1000,.1));
  lastActorTime=now;
  const cars=actors.filter(actor=>actor.kind==='car'&&actor.g.visible);
  for(const actor of actors){
    const {g,kind,i}=actor,car=kind==='car',dir=i%2?1:-1;
    let x;
    if(car){
      let leaderGap=Infinity;
      for(const other of cars){
        if(other===actor||other.i%2!==i%2)continue;
        const gap=((other.x-actor.x)*dir+roadLength)%roadLength;
        leaderGap=Math.min(leaderGap,gap);
      }
      actor.x=nextCarPosition(actor.x,dir,dt*2.8,signalLight(now),leaderGap);
      if(actor.x>roadEnd)actor.x-=roadLength;
      if(actor.x<roadStart)actor.x+=roadLength;
      x=actor.x;
    }else{
      actor.x+=dir*dt*.65;
      if(actor.x>roadEnd)actor.x-=roadLength;
      if(actor.x<roadStart)actor.x+=roadLength;
      x=actor.x;
    }
    const z=car?(dir>0?6:8.2):(i%3===0?4.15:3.05);
    const a=(x-30)/R,p=bend(x);
    g.position.set(p.x-Math.sin(a)*z,.12,p.z+Math.cos(a)*z);
    const desired=car?i<Math.max(1,Math.ceil(vehicleCount*population.cars)):i<Math.max(1,Math.ceil(pedestrianCount*population.people));
    // Density changes take effect offscreen, so people and cars do not pop into view.
    g.visible=actorVisibility(g.visible,desired,!!actor.densityInitialized,onScreen(g.position));
    actor.densityInitialized=true;
    g.rotation.y=-a+(car?(dir>0?0:Math.PI):(dir>0?Math.PI/2:-Math.PI/2));
    if(!car)g.userData.legs.forEach((l,j)=>l.rotation.x=Math.sin(t*8+j*Math.PI+i)*.45);
  }
}
const train=[];for(let i=0;i<3;i++){let g=new T.Group();scene.add(g);let B=(w,h,d,x,y,z,c)=>box(w,h,d,x,y,z,c,g);B(4.4,1.55,1.5,0,1.02,0,0xf3eee2);B(4.45,.28,1.53,0,1.9,0,0x587b89);B(4.4,.24,1.53,0,.65,0,0x77a5a2);for(let x of [-1.5,-.5,.5,1.5])for(let z of [-.76,.76])B(.72,.65,.035,x,1.35,z,0x23334d);for(let x of [-1.4,1.4])B(.6,.28,1.25,x,.26,0,0x23334d);if(i===0){B(.04,.65,1.1,2.22,1.35,0,0x23334d);for(let z of [-.48,.48])B(.05,.14,.17,2.24,.85,z,0xe3b45c)}train.push(g)}function moveTrain(now){let x=roadStart-15+(now/1000*4.2)%(roadLength+30);train.forEach((g,i)=>{let q=x-i*4.65,a=(q-30)/R,p=bend(q),z=-7.5;g.position.set(p.x-Math.sin(a)*z,.12,p.z+Math.cos(a)*z);g.rotation.y=-a;g.visible=true})}

return {moveActors,moveTrain,actors,population:()=>({cars:actors.filter(actor=>actor.kind==='car'&&actor.g.visible).length,
  people:actors.filter(actor=>actor.kind==='person'&&actor.g.visible).length})};
}
