/* Pure comparison and an isolated tutorial. Never touches learning records. */
window.DiagramPractice={
  compare(problem,ids,edges){
    const present=new Set(ids),actual=edges.map(edge=>`${edge.from}->${edge.to}`);
    const missingItems=problem.items.filter(item=>item.kind==='required'&&!present.has(item.id)).map(item=>item.id);
    const extraItems=problem.items.filter(item=>item.kind==='extra'&&present.has(item.id)).map(item=>item.id);
    const comparisons=[problem.connections,...(problem.connectionAlternatives||[])].map(set=>{
      const expectedEdges=set.map(([from,to])=>`${from}->${to}`);
      return {expectedEdges,missingEdges:expectedEdges.filter(edge=>!actual.includes(edge)),extraEdges:actual.filter(edge=>!expectedEdges.includes(edge))};
    });
    comparisons.sort((a,b)=>(a.missingEdges.length+a.extraEdges.length)-(b.missingEdges.length+b.extraEdges.length));
    const best=comparisons[0];return {correct:!missingItems.length&&!extraItems.length&&!best.missingEdges.length&&!best.extraEdges.length,missingItems,extraItems,...best};
  },
  icon(correct){
    const ns='http://www.w3.org/2000/svg',holder=document.createElement('span'),svg=document.createElementNS(ns,'svg'),shape=document.createElementNS(ns,correct?'circle':'path');holder.className='outcome-icon';holder.setAttribute('aria-hidden','true');svg.setAttribute('viewBox','0 0 24 24');
    if(correct){shape.setAttribute('cx','12');shape.setAttribute('cy','12');shape.setAttribute('r','8');}else shape.setAttribute('d','M6 6 18 18M18 6 6 18');svg.append(shape);holder.append(svg);return holder;
  },
  tutorial(root,problem){
    const canvas=root.querySelector('.tutorial-canvas'),svg=root.querySelector('svg'),trash=root.querySelector('.tutorial-trash'),status=root.querySelector('.tutorial-status'),edgeTools=root.querySelector('.tutorial-edge-tools');
    const width=720,height=240;
    let visible,positions,edges,removedEdges,start,selected,locked=false,suppressClick=false;
    const nodes=new Map(),ns='http://www.w3.org/2000/svg';
    const label=id=>problem.items.find(item=>item.id===id).label;
    function update(){
      status.textContent=locked?'自分の図と解答例を見比べ、メモの内容をどう表したか確かめましょう。':start?`「${label(start)}」の次の作業を選びます。空白かEscapeで接続を終了。`:selected!==null?'線を選択中です。下の削除ボタンで消せます。':'';
      status.hidden=!status.textContent;
      nodes.forEach((node,id)=>node.classList.toggle('is-link-start',start===id));
      svg.querySelector('g').replaceChildren();
      edges.forEach((edge,index)=>{
        const from=positions.get(edge.from),to=positions.get(edge.to);if(!from||!to)return;
        const dx=(to.x-from.x)*width,dy=(to.y-from.y)*height,pad=Math.min(88/Math.abs(dx||.001),36/Math.abs(dy||.001));
        const path=document.createElementNS(ns,'path');path.setAttribute('d',`M${from.x*width+dx*pad} ${from.y*height+dy*pad}L${to.x*width-dx*pad} ${to.y*height-dy*pad}`);path.setAttribute('marker-end','url(#tutorialArrow)');path.classList.toggle('is-selected',selected===index);
        path.setAttribute('role','button');path.setAttribute('tabindex',locked?'-1':'0');path.setAttribute('aria-label',`${label(edge.from)}から${label(edge.to)}の線を選択`);
        path.onclick=event=>{event.stopPropagation();if(!locked){selected=index;update();}};
        path.onkeydown=event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();selected=index;update();edgeTools.querySelector('button')?.focus();}};
        svg.querySelector('g').append(path);
      });
      edgeTools.replaceChildren();
      if(selected!==null&&edges[selected]&&!locked){const button=document.createElement('button');button.type='button';button.textContent=`× ${label(edges[selected].from)} → ${label(edges[selected].to)} の線を消す`;button.onclick=()=>{edges.splice(selected,1);selected=null;update();};edgeTools.append(button);}
    }
    function render(){
      canvas.querySelectorAll('.tutorial-node').forEach(node=>node.remove());nodes.clear();trash.replaceChildren();
      problem.items.forEach(item=>{
        if(!visible.has(item.id)){
          const restore=document.createElement('button');restore.type='button';restore.textContent=`戻す：${item.label}`;restore.disabled=locked;
          restore.onclick=()=>{visible.add(item.id);removedEdges.filter(edge=>visible.has(edge.from)&&visible.has(edge.to)).forEach(edge=>{if(!edges.some(old=>old.from===edge.from&&old.to===edge.to))edges.push(edge);});render();};trash.append(restore);return;
        }
        const node=document.createElement('div');node.className='tutorial-node';node.tabIndex=0;node.dataset.itemId=item.id;node.setAttribute('aria-label',`${item.label}。Enterで接続、矢印キーで移動、Deleteでゴミ箱へ`);
        const text=document.createElement('span');text.textContent=item.label;
        const remove=document.createElement('button');remove.type='button';remove.className='tutorial-remove';remove.textContent='×';remove.disabled=locked;remove.setAttribute('aria-label',`${item.label}をカードのゴミ箱へ`);
        function discard(){if(locked)return;visible.delete(item.id);removedEdges.push(...edges.filter(edge=>edge.from===item.id||edge.to===item.id));edges=edges.filter(edge=>edge.from!==item.id&&edge.to!==item.id);if(start===item.id)start=null;selected=null;render();}
        remove.onpointerdown=event=>event.stopPropagation();remove.onclick=event=>{event.stopPropagation();discard();};
        node.append(text,remove);canvas.append(node);nodes.set(item.id,node);
        const place=()=>{const p=positions.get(item.id);node.style.left=`${p.x*100}%`;node.style.top=`${p.y*100}%`;};place();
        function connect(){if(locked||suppressClick)return;if(!start)start=item.id;else if(start===item.id)start=null;else{if(!edges.some(edge=>edge.from===start&&edge.to===item.id))edges.push({from:start,to:item.id});start=item.id;}selected=null;update();}
        node.onclick=connect;
        node.onkeydown=event=>{if(event.target!==node)return;if(['Enter',' '].includes(event.key)){event.preventDefault();connect();}if(['Delete','Backspace'].includes(event.key)){event.preventDefault();discard();}if(event.key.startsWith('Arrow')&&!locked){event.preventDefault();const p=positions.get(item.id);p.x=Math.max(.14,Math.min(.86,p.x+(event.key==='ArrowRight'?.025:event.key==='ArrowLeft'?-.025:0)));p.y=Math.max(.14,Math.min(.86,p.y+(event.key==='ArrowDown'?.04:event.key==='ArrowUp'?-.04:0)));place();update();}};
        let drag;
        node.onpointerdown=event=>{if(locked||event.button!==0)return;drag={x:event.clientX,y:event.clientY,p:{...positions.get(item.id)},moved:false};node.setPointerCapture(event.pointerId);};
        node.onpointermove=event=>{if(!drag||locked)return;const dx=event.clientX-drag.x,dy=event.clientY-drag.y;if(Math.hypot(dx,dy)>6)drag.moved=true;if(!drag.moved)return;node.classList.add('is-dragging');positions.set(item.id,{x:Math.max(.14,Math.min(.86,drag.p.x+dx/canvas.clientWidth)),y:Math.max(.14,Math.min(.86,drag.p.y+dy/canvas.clientHeight))});place();update();};
        node.onpointerup=()=>{if(drag?.moved){suppressClick=true;setTimeout(()=>suppressClick=false,80);}drag=null;node.classList.remove('is-dragging');};node.onpointercancel=()=>{drag=null;node.classList.remove('is-dragging');};
      });update();
    }
    canvas.addEventListener('click',event=>{if(event.target===canvas||event.target===svg){start=null;selected=null;update();}});
    root.addEventListener('keydown',event=>{if(event.key==='Escape'&&(start||selected!==null)){event.preventDefault();event.stopPropagation();start=null;selected=null;update();}});
    const reset=()=>{locked=false;visible=new Set(problem.items.map(item=>item.id));positions=new Map(problem.items.map((item,index)=>[item.id,{x:[.18,.55,.35,.8][index],y:[.25,.27,.73,.73][index]}]));edges=[];removedEdges=[];start=null;selected=null;render();};
    reset();return {reset,answer(){const result=DiagramPractice.compare(problem,[...visible],edges);locked=true;start=null;selected=null;render();return result;},snapshot:()=>({ids:[...visible],edges:edges.map(edge=>({...edge})),positions:[...positions]})};
  }
};
