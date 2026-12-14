export function createResources(T, scene) {
  const materials = new Map();
  const geometries = new Map();
  const boxes = new Map();
  const windowMaterial = new T.MeshStandardMaterial({color:0x83a9b5,roughness:.65,emissive:0xffc477,emissiveIntensity:0});
  const lampMaterial = new T.MeshStandardMaterial({color:0xf5e6bb,roughness:.8,emissive:0xffc477,emissiveIntensity:0});

  function mesh(geometry, color, x, y, z, parent = scene) {
    const key = geometry.type + JSON.stringify(geometry.parameters);
    if (geometries.has(key)) {
      const shared = geometries.get(key);
      if (geometry !== shared) geometry.dispose();
      geometry = shared;
    } else geometries.set(key, geometry);
    if (!color?.isMaterial && !materials.has(color)) {
      materials.set(color, new T.MeshStandardMaterial({color, roughness: .9}));
    }
    const object = new T.Mesh(geometry, color?.isMaterial ? color : materials.get(color));
    object.position.set(x, y, z);
    parent.add(object);
    return object;
  }

  function box(w, h, d, x, y, z, color, parent) {
    const key=`${w},${h},${d}`;
    if(!boxes.has(key))boxes.set(key,new T.BoxGeometry(w,h,d));
    return mesh(boxes.get(key), color, x, y, z, parent);
  }

  function sign(text, x, y, z, w, h, parent, {caption='', background='#f4e7c8', border='#75694e', color='#504b3b'}={}) {
    const canvas = document.createElement('canvas');
    canvas.width = 768;
    canvas.height = 192;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, 768, 192);
    ctx.strokeStyle = border;
    ctx.lineWidth = 12;
    ctx.strokeRect(8, 8, 752, 176);
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if(caption){
      ctx.font = 'bold 28px sans-serif';
      ctx.fillText(caption,384,46,710);
    }
    ctx.font = caption?'bold 96px sans-serif':'bold 76px sans-serif';
    ctx.fillText(text,384,caption?112:96,710);
    const texture = new T.CanvasTexture(canvas);
    texture.colorSpace = T.SRGBColorSpace;
    const object = new T.Mesh(new T.PlaneGeometry(w, h),
      new T.MeshBasicMaterial({map: texture}));
    object.position.set(x, y, z);
    parent.add(object);
    return object;
  }

  return {mesh, box, sign, windowMaterial, lampMaterial};
}
