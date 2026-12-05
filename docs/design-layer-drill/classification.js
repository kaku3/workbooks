/* Shared card interaction. This file never reads or writes learning records. */
window.LayerClassification = {
  isCorrect: (problem, selected) => problem.answer === selected,
  symbol(outcome) {
    const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');
    svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
    const shape=document.createElementNS(ns,outcome==='correct'?'circle':'path');
    if(outcome==='correct'){shape.setAttribute('cx','12');shape.setAttribute('cy','12');shape.setAttribute('r','8');}
    else shape.setAttribute('d',outcome==='wrong'?'M6 6 18 18M18 6 6 18':'M5 12h14');
    svg.append(shape);return svg;
  },
  showFeedback(node,{outcome,title,reason}) {
    node.className=`feedback outcome-feedback outcome-${outcome}`;
    const icon=document.createElement('span');icon.className='outcome-icon';icon.setAttribute('aria-hidden','true');icon.append(this.symbol(outcome));
    const copy=document.createElement('div');copy.className='outcome-copy';
    const heading=document.createElement('b');heading.textContent=title;
    const explanation=document.createElement('p');explanation.textContent=reason;copy.append(heading,explanation);
    node.replaceChildren(icon,copy);
  },
  create({tray, zones, levels, onAnswer, isLocked}) {
    let controller, ghost, activeDrag;
    let effects=[],flyingCard;
    const clearEffects=()=>{effects.forEach(effect=>effect.cancel());effects=[];flyingCard?.remove();flyingCard=null;};
    const clearDrag = () => {
      ghost?.remove(); ghost = null; activeDrag = null;
      tray.querySelector('.card:not(.drag-ghost)')?.classList.remove('is-held');
      zones.querySelectorAll('.zone').forEach(zone => zone.classList.remove('over'));
    };
    zones.replaceChildren();
    levels.forEach(level => {
      const zone = document.createElement('button'); zone.type = 'button'; zone.className = 'zone'; zone.dataset.level = level.id;
      const title = document.createElement('h3'); title.textContent = level.id;
      const description = document.createElement('p'); description.textContent = level.description;
      const mark = document.createElement('span'); mark.className = 'mark'; mark.textContent = 'この箱に入れる';
      zone.append(title, description, mark);
      zone.addEventListener('click', () => { if (!isLocked()) onAnswer(level.id); });
      zones.append(zone);
    });
    return {
      render(text) {
        controller?.abort(); clearDrag(); clearEffects(); controller = new AbortController();
        const signal = controller.signal;
        const card = document.createElement('div'); card.className = 'card note-arrive'; card.tabIndex = 0; card.textContent = text;
        card.setAttribute('aria-label', `分類する文章：${text}。下の箱を押すか、ドラッグして回答できます。`);
        tray.replaceChildren(card);
        zones.querySelectorAll('.zone').forEach((zone, index) => {
          zone.disabled = false; zone.classList.remove('correct', 'wrong', 'over');
          zone.querySelector('.outcome-stamp')?.remove();
          zone.querySelector('.mark').textContent = 'この箱に入れる';
          zone.style.setProperty('--arrival-order', index);
        });
        card.addEventListener('keydown', event => {
          if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); zones.querySelector('.zone:not(:disabled)')?.focus(); }
        }, {signal});
        card.addEventListener('pointerdown', event => {
          if (event.button !== 0 || isLocked()) return;
          card.classList.remove('note-arrive');card.classList.add('is-held');
          const rect = card.getBoundingClientRect();
          activeDrag = {x:event.clientX, y:event.clientY, ox:event.clientX-rect.left, oy:event.clientY-rect.top, width:rect.width};
          card.setPointerCapture(event.pointerId);
        }, {signal});
        card.addEventListener('pointermove', event => {
          if (!activeDrag || isLocked()) return;
          if (!ghost && Math.hypot(event.clientX-activeDrag.x, event.clientY-activeDrag.y)>7) {
            ghost = card.cloneNode(true); ghost.className = 'card dragging drag-ghost'; ghost.removeAttribute('tabindex'); ghost.setAttribute('aria-hidden','true');
            ghost.style.width = `${activeDrag.width}px`; tray.append(ghost);
          }
          if (!ghost) return;
          ghost.style.left = `${event.clientX-activeDrag.ox}px`; ghost.style.top = `${event.clientY-activeDrag.oy}px`;
          const target = document.elementFromPoint(event.clientX,event.clientY)?.closest('.zone');
          zones.querySelectorAll('.zone').forEach(zone => zone.classList.toggle('over',zone===target));
        }, {signal});
        card.addEventListener('pointerup', event => {
          const target = ghost && document.elementFromPoint(event.clientX,event.clientY)?.closest('.zone');
          clearDrag();
          if (target && zones.contains(target) && !isLocked()) onAnswer(target.dataset.level);
        }, {signal});
        card.addEventListener('pointercancel', clearDrag, {signal});
        card.addEventListener('lostpointercapture', clearDrag, {signal});
        return card;
      },
      reveal(answer, selected) {
        clearDrag();
        zones.querySelectorAll('.zone').forEach(zone => {
          zone.disabled = true;
          zone.classList.toggle('correct',zone.dataset.level===answer);
          zone.classList.toggle('wrong',zone.dataset.level===selected && selected!==answer);
          zone.querySelector('.mark').textContent = zone.dataset.level===answer ? (selected===answer?'✓ あなたの回答・正解':'✓ 正解の箱') : zone.dataset.level===selected ? '× あなたの回答' : '';
          if(zone.dataset.level===answer||zone.dataset.level===selected){
            const stamp=document.createElement('span');stamp.className='outcome-stamp';stamp.setAttribute('aria-hidden','true');stamp.append(LayerClassification.symbol(zone.dataset.level===answer?'correct':'wrong'));zone.append(stamp);
          }
        });
        if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
        const card=tray.querySelector('.card'),target=[...zones.children].find(zone=>zone.dataset.level===(selected||answer));
        if(!card||!target)return;
        const from=card.getBoundingClientRect(),to=target.getBoundingClientRect();
        const flyer=card.cloneNode(true);flyer.className='card filing-card';flyer.removeAttribute('tabindex');flyer.setAttribute('aria-hidden','true');
        Object.assign(flyer.style,{left:`${from.left}px`,top:`${from.top}px`,width:`${from.width}px`,height:`${from.height}px`});
        tray.append(flyer);flyingCard=flyer;
        const dx=to.left+to.width/2-from.left-from.width/2,dy=to.top+to.height*.25-from.top-from.height/2;
        const flight=flyer.animate([{transform:'translate3d(0,0,0) rotate(-1deg) scale(1)',opacity:1},{offset:.35,transform:`translate3d(${dx*.35}px,${Math.min(-28,dy*.15)}px,0) rotate(-7deg) scale(.85)`,opacity:1},{transform:`translate3d(${dx}px,${dy}px,0) rotate(5deg) scale(.12)`,opacity:0}],{duration:520,easing:'cubic-bezier(.3,.05,.3,1)',fill:'forwards'});
        const bounce=target.animate(selected&&selected!==answer?[{transform:'translateX(0) rotate(0)'},{transform:'translateX(-8px) rotate(-2deg)'},{transform:'translateX(8px) rotate(2deg)'},{transform:'translateX(-5px) rotate(-1deg)'},{transform:'translateX(0) rotate(0)'}]:[{transform:'translateY(0) rotateX(0)'},{transform:'translateY(-14px) rotateX(9deg)'},{transform:'translateY(3px) rotateX(-3deg)'},{transform:'translateY(0) rotateX(0)'}],{duration:460,delay:260,easing:'ease-out'});
        effects.push(flight,bounce);flight.finished.then(()=>flyer.remove(),()=>flyer.remove());
      }
    };
  }
};
