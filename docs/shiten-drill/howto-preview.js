(() => {
 const preview=document.querySelector('[data-perspective-preview]');
 if(!preview)return;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 let current='system';
 function show(kind){
  current=kind;
  preview.querySelectorAll('[data-viewpoint]').forEach(card=>card.classList.toggle('is-current',card.dataset.viewpoint===kind));
  preview.querySelector('[data-viewpoint-status]').textContent=kind==='system'?'システム目線に注目':'利用者目線に注目';
 }
 const button=preview.querySelector('[data-switch-viewpoint]');
 let demonstration;
 button.onclick=()=>{demonstration?.disconnect();show(current==='system'?'user':'system');};
 if(!reduced&&'IntersectionObserver' in window){
  // Both sentences remain visible; only the emphasis moves, once, on entry.
  demonstration=new IntersectionObserver(entries=>{if(entries.some(entry=>entry.isIntersecting)){show('user');demonstration.disconnect();}},{threshold:.6});
  demonstration.observe(preview);
  const reveal=new IntersectionObserver(entries=>entries.forEach(entry=>{if(entry.isIntersecting){entry.target.classList.add('howto-reveal');reveal.unobserve(entry.target);}}),{threshold:.1});
  document.querySelectorAll('.guide-content>section').forEach(section=>reveal.observe(section));
 }
})();
