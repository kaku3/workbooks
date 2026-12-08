// Lightweight, color-matched album illustrations; the selected item uses real 3D.
export function prizeIcon(prize,owned=true){
  const node=document.createElementNS('http://www.w3.org/2000/svg','svg');
  node.setAttribute('viewBox','0 0 120 80');node.setAttribute('aria-hidden','true');node.classList.add('prize-illustration');
  const color=owned?'#'+(prize.color??0xc7aa75).toString(16).padStart(6,'0'):'#b7b3a8';
  const wheel='<circle cx="31" cy="61" r="7"/><circle cx="89" cy="61" r="7"/>';
  let shape='';
  if(prize.category==='vehicles'){
    if(prize.model==='bus')shape=`<rect x="13" y="22" width="94" height="37" rx="3" fill="${color}"/><path d="M19 29h13v13H19zm18 0h13v13H37zm18 0h13v13H55zm18 0h13v13H73zm18 0h10v26H91z" fill="#e9f1ea"/>${wheel}`;
    else if(prize.model==='kei-truck')shape=`<path d="M13 43h48v-6h18V24h23v34H13z" fill="${color}"/><path d="M80 29h15v13H80z" fill="#e9f1ea"/><path d="M22 35h24v11H22z" fill="#a78761"/>${wheel}`;
    else if(prize.model==='delivery-van')shape=`<rect x="15" y="23" width="90" height="35" rx="4" fill="${color}"/><path d="M78 29h20v17H78z" fill="#e9f1ea"/>${wheel}`;
    else shape=`<path d="m13 55 8-15 27-3 12-15h22l15 20 11 6v11H13z" fill="${color}"/><path d="m55 36 9-10h14l9 13z" fill="#dbe9e5"/>${wheel}${prize.model==='taxi'?'<path d="M63 19h15v6H63z" fill="#faf2cf"/>':'<path d="M14 34h23v4H14z"/>'}`;
  }else if(prize.category==='people'){
    if(['cat','dog','pigeon'].includes(prize.model))shape=`<ellipse cx="58" cy="48" rx="24" ry="15" fill="${color}"/><circle cx="79" cy="30" r="13" fill="${color}"/><path d="m69 19 2-12 10 10 9-10 1 15M40 52l-6 15m27-15v15M35 43 19 30" fill="none" stroke-width="5"/><circle cx="83" cy="28" r="2"/>`;
    else shape=`<circle cx="60" cy="24" r="12" fill="#d8b99c"/><path d="M43 39h34v23H43z" fill="${color}"/><path d="M48 61v12m24-12v12M38 41v18m44-18v18" fill="none" stroke-width="7"/>${prize.model==='elder'?'<path d="M34 53v19" fill="none" stroke-width="3"/>':'<path d="M44 13h32v6H44z"/>'}`;
  }else{
    switch(prize.model){
      case 'planter':case 'flower-bed':shape=`<path d="m32 50 6 22h44l6-22z" fill="${color}"/><path d="M60 53V19m0 20C26 42 29 13 60 33m0 1c27-30 39-3 0 10" fill="#87a37a"/>`;break;
      case 'bench':shape='<path d="M20 33h80v16H20zm-4 21h88v8H16z" fill="#aa8864"/><path d="M27 60v13m66-13v13" stroke-width="5"/>';break;
      case 'bicycle':shape='<g fill="none" stroke-width="3"><circle cx="29" cy="54" r="17"/><circle cx="92" cy="54" r="17"/><path d="m29 54 23-29 17 29H29m23-29h28L69 54m11-29 12 29M42 20h18m19-2h13"/></g>';break;
      case 'street-clock':case 'bus-stop':case 'lantern':shape=`<path d="M59 33v38m-13 2h27" fill="none" stroke-width="5"/><circle cx="60" cy="26" r="19" fill="${color}"/><path d="M60 14v13l9 5" fill="none" stroke-width="3"/>`;break;
      case 'construction':shape='<path d="m18 64 13-36 13 36m29 0 13-36 13 36" fill="#d78f53"/><path d="M30 43h57v6H30z" fill="#e2bc68"/><path d="M43 17h35v17H43z" fill="#eee5c9"/>';break;
      case 'cafe-sign':shape='<path d="m32 72 8-58h41l8 58" fill="none" stroke-width="5"/><path d="M38 26h45v34H38z" fill="#8a7e61"/><path d="M48 36h23m-23 8h17m-17 8h21" stroke="#eee5cc" fill="none"/>';break;
      case 'postbox':case 'vending-machine':shape=`<rect x="35" y="13" width="51" height="52" rx="3" fill="#b76d58"/><path d="M43 23h35v18H43z" fill="#f1e5c4"/><path d="M49 51h23m-28 15v7m33-7v7" fill="none" stroke-width="4"/>`;break;
      default:shape=`<path d="M23 36h76v27H23z" fill="${color}"/><path d="M19 26h84v10H19z" fill="#9d7c59"/><path d="M31 16h12v13H31zm19-5h12v18H50zm19 7h12v11H69z" fill="#8b9b80"/><circle cx="34" cy="70" r="5"/><circle cx="89" cy="70" r="5"/>`;
    }
  }
  node.innerHTML=`<ellipse cx="60" cy="72" rx="43" ry="4" fill="#b6aa8c" opacity=".22"/><g fill="#354b57" stroke="#354b57" stroke-width="1.2" stroke-linejoin="round">${shape}</g>`;
  if(!owned)node.style.opacity='.35';
  return node;
}
