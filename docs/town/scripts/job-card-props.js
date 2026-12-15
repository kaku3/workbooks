export function createJobCardProps(T, resources, park, onChange) {
  const {box,sign} = resources;
  const card = new T.Group();
  card.position.set(2.5,.23,2.22);
  card.rotation.y = -.28;
  park.add(card);
  box(.55,.024,.36,0,.01,0,0xc3a461,card);
  box(.49,.016,.3,0,.026,0,0xfff6d9,card);
  box(.33,.006,.035,-.03,.037,-.07,0x3f7066,card);
  box(.24,.006,.023,-.07,.037,.016,0xa19a83,card);
  const glint = box(.046,.012,.024,0,.046,.176,new T.MeshBasicMaterial({color:0xfff7c2}),card);
  glint.visible = false;

  const crate = new T.Group();
  crate.position.set(4.04,.18,2.08);
  park.add(crate);
  box(.76,.08,.63,0,.04,0,0xac7645,crate);
  for (const edge of [-1,1]) {
    box(.76,.34,.075,0,.21,edge*.28,0xc4945f,crate);
    box(.072,.34,.55,edge*.34,.21,0,0xc4945f,crate);
    const flap = box(.76,.05,.21,0,.38,edge*.37,0xd6ac74,crate);
    flap.rotation.x = -.32*edge;
  }
  const contents = box(.38,.025,.24,0,.11,0,0xf7ecd1,crate);
  box(.06,.51,.06,0,.39,.05,0xa8784b,crate);
  const free = sign('ご自由にどうぞ',0,.67,.1,1.08,.34,crate,{caption:'お一人様一枚'});
  const empty = sign('本日分はいただきました',0,.67,.1,1.08,.34,crate);

  // Separate raycast volumes keep the card easy to select at town scale.
  const material = new T.MeshBasicMaterial({visible:false});
  const pickupTarget = box(1.25,.92,.95,0,.31,0,material,card);
  pickupTarget.userData.jobCard = 'pickup';
  const bonusTarget = box(1.25,1,.92,0,.44,0,material,crate);
  bonusTarget.userData.jobCard = 'bonus';
  let current = {};
  function setAvailability(view) {
    current = view;
    card.visible = !!view.pickup;
    crate.visible = !!view.sunday;
    contents.visible = free.visible = !!view.bonus;
    empty.visible = !view.bonus;
    onChange();
  }
  return {
    setAvailability,
    get targets() { return [current.pickup ? pickupTarget : null,current.bonus ? bonusTarget : null].filter(Boolean); },
    update(now, animate) {
      const phase = now % 4200;
      glint.visible = !!(animate && current.pickup && phase < 480);
      if (glint.visible) glint.position.x = -.235 + .47*phase/480;
    }
  };
}
