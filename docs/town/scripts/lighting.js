export function createLighting(T,scene,hemisphere,sun,resources,town,shops,initial) {
  const current={},targetColors={},colors={};
  const colorKeys=['sky','skyLight','groundLight','sun'];
  const scalarKeys=['sunPower','ambient','sunX','sunY','night','cars','people','shadow'];
  for(const key of colorKeys){colors[key]=new T.Color();targetColors[key]=new T.Color();}
  let target=initial,first=true;
  const dayWindow=new T.Color(0x83a9b5),nightWindow=new T.Color(0xffd69a);

  // One instanced soft-shadow layer; no dynamic shadow maps or per-lamp lights.
  const canvas=document.createElement('canvas');canvas.width=64;canvas.height=64;
  const ctx=canvas.getContext('2d'),gradient=ctx.createRadialGradient(32,32,3,32,32,32);
  gradient.addColorStop(0,'rgba(0,0,0,.6)');gradient.addColorStop(1,'rgba(0,0,0,0)');
  ctx.fillStyle=gradient;ctx.fillRect(0,0,64,64);
  const shadowMaterial=new T.MeshBasicMaterial({color:0x172334,map:new T.CanvasTexture(canvas),transparent:true,depthWrite:false,opacity:.2});
  const buildings=shops.map((shop,index)=>({shop,group:town.groups[index]})).filter(({shop})=>shop.kind!=='park');
  const geometry=new T.PlaneGeometry(1,1);geometry.rotateX(-Math.PI/2);
  const shadows=new T.InstancedMesh(geometry,shadowMaterial,buildings.length);shadows.name='soft-building-shadows';scene.add(shadows);
  const transform=new T.Object3D(),direction=new T.Vector3(),point=new T.Vector3();

  function setTarget(value){
    target=value;
    for(const key of colorKeys)targetColors[key].setHex(value[key]);
    document.body.dataset.period=value.id;
  }
  function update(dt,reduced=false){
    const blend=first||reduced?1:1-Math.exp(-dt*2.5);
    for(const key of colorKeys){if(first)colors[key].copy(targetColors[key]);else colors[key].lerp(targetColors[key],blend);}
    for(const key of scalarKeys)current[key]=first?target[key]:current[key]+(target[key]-current[key])*blend;
    first=false;
    scene.background.copy(colors.sky);scene.fog.color.copy(colors.sky);
    hemisphere.color.copy(colors.skyLight);hemisphere.groundColor.copy(colors.groundLight);hemisphere.intensity=current.ambient;
    sun.color.copy(colors.sun);sun.intensity=current.sunPower;sun.position.set(current.sunX,current.sunY,10);
    resources.windowMaterial.color.lerpColors(dayWindow,nightWindow,current.night);
    resources.windowMaterial.emissiveIntensity=current.night*.85;
    resources.lampMaterial.emissiveIntensity=current.night*1.8;
    shadowMaterial.opacity=.18*(1-current.night*.85);
    direction.set(-current.sunX,0,-10).normalize();
    buildings.forEach(({group},index)=>{
      group.getWorldPosition(point);
      transform.position.set(point.x+direction.x*current.shadow*.35,.033,point.z+direction.z*current.shadow*.35);
      transform.rotation.set(0,Math.atan2(direction.x,direction.z),0);
      // Plane geometry lies in XZ, so its length is scaled on Z.
      transform.scale.set(8,1,current.shadow+4);transform.updateMatrix();
      shadows.setMatrixAt(index,transform.matrix);
    });
    shadows.instanceMatrix.needsUpdate=true;
    return current;
  }
  setTarget(initial);update(0,true);
  return {setTarget,update,snapshot:()=>({id:target.id,night:current.night,cars:current.cars,people:current.people,
    windowGlow:resources.windowMaterial.emissiveIntensity,lampGlow:resources.lampMaterial.emissiveIntensity,
    sky:'#'+scene.background.getHexString(),lights:scene.children.filter(object=>object.isLight).length})};
}
