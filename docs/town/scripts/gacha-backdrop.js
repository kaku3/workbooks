export function createGachaBackdrop(T,scene,layer,town,traffic,gachaWorld,reduced){
  const masks=new WeakSet(),staticBounds=new Map(),batches=[];
  const batchGroup=new T.Group();
  const box=new T.Box3(),center=new T.Vector3(),size=new T.Vector3(),heading=new T.Vector3();
  const removed=[];
  const enable=object=>object.layers.enable(layer);
  for(const object of town.streetProps){
    if(!object.isInstancedMesh){
      enable(object);staticBounds.set(object,object.userData.gachaBounds??new T.Box3().setFromObject(object));
      continue;
    }
    // Keep the street batch intact while the stage draws only its background instances.
    const mesh=new T.InstancedMesh(object.geometry,object.material,object.count);
    mesh.layers.set(layer);mesh.frustumCulled=false;batchGroup.add(mesh);
    object.geometry.computeBoundingBox();
    const instances=[];
    for(let index=0;index<object.count;index++){
      const matrix=new T.Matrix4();object.getMatrixAt(index,matrix);matrix.premultiply(object.matrixWorld);
      const bounds=object.userData.gachaBounds?.[index]??object.geometry.boundingBox.clone().applyMatrix4(matrix);
      instances.push({matrix,bounds});
    }
    batches.push({mesh,instances});
  }

  function behind(bounds,target){
    bounds.getCenter(center).sub(target);
    bounds.getSize(size);
    const depth=size.x*Math.abs(heading.x)+size.y*Math.abs(heading.y)+size.z*Math.abs(heading.z);
    // Keep the entire object behind the subject plane so silhouettes never cut through it.
    return center.dot(heading)>depth*.5+.12;
  }

  function hide(object){object.visible=false;removed.push(object);}

  function filter(object,target,exclude=false){
    if(!object.visible)return;
    if(!masks.has(object)){object.traverse(enable);masks.add(object);}
    if(exclude||!behind(box.setFromObject(object),target))hide(object);
  }

  return {
    layer,view:gachaWorld.view,
    render(renderer,camera,display,target,subject,now){
      camera.getWorldDirection(heading);
      if(!reduced.matches)traffic.moveTrain(now);
      scene.add(batchGroup);
      if(display)scene.add(display);
      try{
        for(const [object,bounds] of staticBounds)if(object.visible&&!behind(bounds,target))hide(object);
        for(const {mesh,instances} of batches){
          let count=0;
          for(const {matrix,bounds} of instances)if(behind(bounds,target))mesh.setMatrixAt(count++,matrix);
          mesh.count=count;mesh.instanceMatrix.needsUpdate=true;
        }
        for(const carriage of traffic.train)filter(carriage,target);
        for(const actor of traffic.actors){
          const nearbyVehicle=subject.name==='road-preview'&&actor.kind!=='person'&&actor.g.position.distanceToSquared(subject.position)<81;
          filter(actor.g,target,nearbyVehicle);
        }
        filter(gachaWorld.machine,target,subject===gachaWorld.machine);
        for(const object of gachaWorld.placed.values())filter(object,target,subject===object);
        renderer.render(scene,camera);
      }finally{
        display?.removeFromParent();batchGroup.removeFromParent();
        for(const object of removed)object.visible=true;
        removed.length=0;
      }
    }
  };
}
