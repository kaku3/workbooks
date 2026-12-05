/* Reordering and feedback shared by the drill and its unrecorded tutorial. */
window.JunbanBoard={
  symbol(correct){
    const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),shape=document.createElementNS(ns,correct?'circle':'path');
    svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
    if(correct){shape.setAttribute('cx','12');shape.setAttribute('cy','12');shape.setAttribute('r','8');}else shape.setAttribute('d','M6 6 18 18M18 6 6 18');
    svg.append(shape);return svg;
  },
  feedback(node,{correct,example=false,sentences,explanation}){
    node.hidden=false;node.className=`feedback outcome-feedback ${example?'outcome-example':correct?'outcome-correct':'outcome-wrong'}`;
    const icon=document.createElement('span');icon.className='outcome-icon';icon.setAttribute('aria-hidden','true');
    if(example)icon.textContent='→';else icon.append(this.symbol(correct));
    const copy=document.createElement('div'),title=document.createElement('b'),reason=document.createElement('p');copy.className='outcome-copy';
    title.textContent=example?'解答例':correct?'正解！':'不正解。もう一歩！';reason.textContent=explanation;copy.append(title,reason);
    const solution=document.createElement('section');solution.className='order-solution';
    const heading=document.createElement('h3');heading.textContent='正しい順番';const list=document.createElement('ol');
    sentences.forEach(sentence=>{const item=document.createElement('li');item.textContent=sentence.text;list.append(item);});solution.append(heading,list);
    node.replaceChildren(icon,copy,solution);
  },
  create({list,onChange,isLocked}){
    let sentences=[],order=[],dragIndex=null,animations=[];
    function move(from,to){
      if(isLocked()||from==null||!Number.isInteger(from)||from<0||from>=order.length||to<0||to>=order.length||from===to)return;
      const rects=new Map([...list.children].map(node=>[node.dataset.sentence,node.getBoundingClientRect()]));
      const next=[...order],item=next.splice(from,1)[0];next.splice(to,0,item);onChange(next);render(sentences,next,false);
      if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
        [...list.children].forEach(node=>{const before=rects.get(node.dataset.sentence),after=node.getBoundingClientRect();if(before&&before.top!==after.top)animations.push(node.animate([{transform:`translateY(${before.top-after.top}px) rotate(.7deg)`},{transform:'translateY(0) rotate(0)'}],{duration:230,easing:'ease-out'}));});
      }
      const moved=list.children[to];moved.focus({preventScroll:true});
    }
    function render(values,indices,arrive=true){
      animations.forEach(animation=>animation.cancel());animations=[];sentences=values;order=[...indices];list.replaceChildren();
      order.forEach((index,position)=>{
        const card=document.createElement('li');card.className=`sentence-card${arrive?' note-arrive':''}`;card.style.setProperty('--note-index',position);card.draggable=!isLocked();card.tabIndex=0;card.dataset.sentence=index;
        const number=document.createElement('span');number.className='order-number';number.textContent=position+1;
        const text=document.createElement('span');text.className='sentence-text';text.textContent=sentences[index].text;
        const buttons=document.createElement('span');buttons.className='move-buttons';
        [-1,1].forEach(direction=>{
          const button=document.createElement('button');button.type='button';button.className='move-button';button.textContent=direction===-1?'↑':'↓';button.dataset.move=direction;
          button.setAttribute('aria-label',`${position+1}番目の文章を${direction===-1?'上':'下'}へ移動`);button.disabled=isLocked()||(direction===-1?position===0:position===order.length-1);
          button.onclick=event=>{event.stopPropagation();move(position,position+direction);};buttons.append(button);
        });
        card.append(number,text,buttons);
        card.addEventListener('dragstart',event=>{if(isLocked()){event.preventDefault();return;}dragIndex=position;card.classList.remove('note-arrive');card.classList.add('dragging');event.dataTransfer.setData('text/plain',String(position));event.dataTransfer.effectAllowed='move';});
        card.addEventListener('dragover',event=>{if(!isLocked()){event.preventDefault();card.classList.add('drop-target');}});
        card.addEventListener('dragleave',()=>card.classList.remove('drop-target'));
        card.addEventListener('drop',event=>{event.preventDefault();if(dragIndex!==null)move(dragIndex,position);dragIndex=null;});
        card.addEventListener('dragend',()=>{dragIndex=null;[...list.children].forEach(node=>node.classList.remove('dragging','drop-target'));});
        card.addEventListener('keydown',event=>{if(event.altKey&&['ArrowUp','ArrowDown'].includes(event.key)){event.preventDefault();move(position,position+(event.key==='ArrowUp'?-1:1));}});
        list.append(card);
      });
    }
    return {render,lock(correct,example=false){
      [...list.children].forEach((card,position)=>{card.draggable=false;card.classList.toggle('is-right-position',!example&&order[position]===position);card.classList.toggle('is-wrong-position',!example&&order[position]!==position);card.querySelectorAll('button').forEach(button=>button.disabled=true);});
      if(!example&&!matchMedia('(prefers-reduced-motion: reduce)').matches)animations.push(list.animate(correct?[{transform:'translateY(0)'},{transform:'translateY(-8px)'},{transform:'translateY(0)'}]:[{transform:'translateX(0)'},{transform:'translateX(-6px)'},{transform:'translateX(6px)'},{transform:'translateX(0)'}],{duration:360,easing:'ease-out'}));
    }};
  }
};
