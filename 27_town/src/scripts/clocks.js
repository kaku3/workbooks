export function clockAngles(date) {
  const minute = date.getMinutes(), hour = date.getHours()%12;
  return {hour:-(hour+minute/60)*Math.PI/6,minute:-minute*Math.PI/30};
}

export function createAnalogClock(T, id, radius, position) {
  const group = new T.Group(); group.name=id; group.userData.dynamic=true;
  group.position.set(...position);
  const canvas=document.createElement('canvas'); canvas.width=256;canvas.height=256;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#f8f6f0';ctx.fillRect(0,0,256,256);ctx.strokeStyle='#23334d';ctx.fillStyle='#23334d';
  ctx.lineWidth=5;ctx.beginPath();ctx.arc(128,128,121,0,Math.PI*2);ctx.stroke();
  for(let index=0;index<12;index++){
    const angle=index*Math.PI/6;
    ctx.beginPath();ctx.moveTo(128+Math.sin(angle)*105,128-Math.cos(angle)*105);
    ctx.lineTo(128+Math.sin(angle)*(index%3?94:87),128-Math.cos(angle)*(index%3?94:87));ctx.stroke();
  }
  const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;
  const face=new T.Mesh(new T.CircleGeometry(radius,32),new T.MeshBasicMaterial({map:texture}));
  group.add(face);
  const material=new T.MeshBasicMaterial({color:0x23334d});
  function hand(length,width,z){
    const geometry=new T.BoxGeometry(width,length,.025);geometry.translate(0,length/2,0);
    const hand=new T.Mesh(geometry,material);hand.position.z=z;group.add(hand);return hand;
  }
  const hours=hand(radius*.52,radius*.09,.035),minutes=hand(radius*.76,radius*.065,.065);
  const center=new T.Mesh(new T.CircleGeometry(radius*.09,12),material);center.position.z=.085;group.add(center);
  let dateLabel='';
  return {id,group,
    setTime(date){const angles=clockAngles(date);hours.rotation.z=angles.hour;minutes.rotation.z=angles.minute;dateLabel=date.toISOString();},
    snapshot:()=>({id,date:dateLabel,hour:hours.rotation.z,minute:minutes.rotation.z})};
}
