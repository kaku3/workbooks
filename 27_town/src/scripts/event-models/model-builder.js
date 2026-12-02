// Event assets own their resources, so leaving an event can release everything.
export function modelBuilder(T) {
  const group=new T.Group(),geometries=new Map(),materials=new Map(),glows=[];
  group.userData.dynamic=true;
  function mesh(shape,size,color,position,glow=false){
    const key=shape+':'+size.join(',');
    if(!geometries.has(key))geometries.set(key,shape==='box'?new T.BoxGeometry(...size):shape==='cone'?new T.ConeGeometry(...size):new T.SphereGeometry(...size));
    const materialKey=color+':'+glow;
    if(!materials.has(materialKey)){
      const material=new T.MeshStandardMaterial({color,roughness:.8});
      if(glow){material.emissive.set(color);glows.push(material);}
      materials.set(materialKey,material);
    }
    const item=new T.Mesh(geometries.get(key),materials.get(materialKey));item.position.set(...position);group.add(item);return item;
  }
  let disposed=false;
  return {mesh,finish(){
    const batches=new Map(),instances=[];
    for(const item of group.children){
      const key=item.geometry.uuid+':'+item.material.uuid;
      if(!batches.has(key))batches.set(key,[]);batches.get(key).push(item);
    }
    for(const items of batches.values()){
      if(items.length<2)continue;
      const instance=new T.InstancedMesh(items[0].geometry,items[0].material,items.length);
      items.forEach((item,index)=>{item.updateMatrix();instance.setMatrixAt(index,item.matrix);group.remove(item);});
      group.add(instance);instances.push(instance);
    }
    return {group,update({night}){for(const material of glows)material.emissiveIntensity=.2+night*1.4;},
      dispose(){if(disposed)return;disposed=true;group.removeFromParent();for(const instance of instances)instance.dispose();for(const geometry of geometries.values())geometry.dispose();for(const material of materials.values())material.dispose();}};
  }};
}
