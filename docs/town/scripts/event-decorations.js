const loaders={
  'winter-tree':()=>import('./event-models/winter-tree.js'),
  'new-year':()=>import('./event-models/new-year.js'),
  blossoms:()=>import('./event-models/blossoms.js'),
  autumn:()=>import('./event-models/autumn.js'),
  market:()=>import('./event-models/market.js')
};

export function createEventDecorations(T,park,calendar,onChange){
  const mounted=new Map(),pending=new Map(),failed=new Set();
  let desired=new Map(),disposed=0,built=0,stopped=false;
  const key=event=>event.id+':'+event.model;
  const report=()=>calendar.setSceneErrors([...failed].map(value=>value.split(':')[0]));
  function sync(snapshot){
    if(stopped||snapshot.status==='loading')return;
    desired=new Map(snapshot.active.filter(item=>loaders[item.event.model]).map(item=>[key(item.event),item.event]));
    for(const [id,model] of mounted)if(!desired.has(id)){model.dispose();mounted.delete(id);disposed++;onChange();}
    for(const id of pending.keys())if(!desired.has(id))pending.delete(id);
    for(const id of failed)if(!desired.has(id))failed.delete(id);
    for(const [id,event] of desired){
      if(mounted.has(id)||pending.has(id)||failed.has(id))continue;
      const token=Symbol();pending.set(id,token);
      loaders[event.model]().then(module=>{
        if(stopped||pending.get(id)!==token||!desired.has(id))return;
        const model=module.createModel(T);
        model.group.name='event:'+event.id;
        model.group.position.set(park.eventArea.x,.17,park.eventArea.z);
        park.group.add(model.group);mounted.set(id,model);built++;pending.delete(id);onChange();
      }).catch(()=>{
        if(stopped||pending.get(id)!==token)return;
        pending.delete(id);failed.add(id);report();onChange();
      });
    }
    report();
  }
  const unsubscribe=calendar.subscribe(sync);
  return {update(sample){for(const model of mounted.values())model.update?.(sample);},
    snapshot:()=>({active:[...mounted.keys()],pending:[...pending.keys()],failed:[...failed],built,disposed}),
    dispose(){stopped=true;unsubscribe();pending.clear();for(const model of mounted.values()){model.dispose();disposed++;}mounted.clear();}};
}
