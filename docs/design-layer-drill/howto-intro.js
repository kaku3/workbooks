(() => {
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 document.querySelectorAll('[data-intro-demo]').forEach(demo=>{
  const button=demo.querySelector('[data-demo-toggle]'),status=demo.querySelector('[data-demo-status]');
  let after=false,observer;
  function show(next){
   after=next;
   const moving=demo.dataset.introDemo==='order'?[...demo.querySelectorAll('[data-order]')]:demo.dataset.introDemo==='layers'?[demo.querySelector('.mini-card-token')]:[];
   const before=new Map(moving.map(node=>[node,node.getBoundingClientRect()]));
   if(demo.dataset.introDemo==='order'){
    const list=demo.querySelector('.mini-order');
    const order=after?[0,1,2,3]:[2,0,3,1];
    order.forEach((id,index)=>{const row=moving.find(node=>Number(node.dataset.order)===id);row.querySelector('.mini-order-number').textContent=index+1;list.append(row);});
   }
   if(demo.dataset.introDemo==='layers')demo.querySelector(after?'[data-token-destination]':'[data-token-home]').append(moving[0]);
   demo.dataset.state=after?'after':'before';
   if(!reduced)moving.forEach(node=>{if(!node.animate)return;const a=before.get(node),b=node.getBoundingClientRect();node.animate([{transform:`translate(${a.x-b.x}px,${a.y-b.y}px)`},{transform:'translate(0,0)'}],{duration:280,easing:'ease-out'});});
   button.textContent=after?button.dataset.resetLabel:button.dataset.startLabel;
   status.textContent=after?status.dataset.after:status.dataset.before;
  }
  button.onclick=()=>{observer?.disconnect();show(!after);};
  if(!reduced&&'IntersectionObserver' in window){
   observer=new IntersectionObserver(entries=>{if(entries.some(entry=>entry.isIntersecting)){show(true);observer.disconnect();}},{threshold:.6});
   observer.observe(demo);
  }
 });
 if(!reduced&&'IntersectionObserver' in window){
  const reveal=new IntersectionObserver(entries=>entries.forEach(entry=>{if(entry.isIntersecting){entry.target.classList.add('howto-intro-enter');reveal.unobserve(entry.target);}}),{threshold:.1});
  document.querySelectorAll('.howto-content>section').forEach(section=>reveal.observe(section));
 }
})();
