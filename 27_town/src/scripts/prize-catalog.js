export const PRIZE_CATEGORIES=[{id:'all',name:'すべて'},{id:'vehicles',name:'のりもの'},{id:'people',name:'街のなかま'},{id:'objects',name:'街の風景'}];
export const RARITIES=Object.freeze([
  Object.freeze({id:'N',rate:.60,color:'#78877c',duration:650,sparkles:4}),
  Object.freeze({id:'R',rate:.25,color:'#469aca',duration:1000,sparkles:12}),
  Object.freeze({id:'SR',rate:.12,color:'#ab69d1',duration:1500,sparkles:24}),
  Object.freeze({id:'SSR',rate:.03,color:'#e6b53b',duration:2100,sparkles:40})
]);
const rarityIds={
  R:['blue-truck','green-truck','red-truck','taxi','delivery-van','green-bus','elder','vending-machine','dog','street-clock'],
  SR:['yellow-bus','red-sports','blue-sports','sweet-potato','cat','book-cart'],
  SSR:['guide','rooftop-sniper']
};
export const rarityOf=id=>RARITIES.find(rarity=>rarity.id===id)||RARITIES[0];
// IDs are permanent save keys. New entries never rename the original five.
export const PRIZES=Object.freeze([
  {id:'construction',name:'工事中の一角',category:'objects',model:'construction',description:'小さなコーンと柵。何ができるのでしょう。',place:'駅の右側',shop:0,position:6,z:-.6,icon:'🚧',added:true},
  {id:'mob-a',name:'モブA',category:'people',model:'pedestrian',description:'今日も自分のペースで街を歩いています。',place:'街の歩道',icon:'🚶'},
  {id:'guide',name:'案内人',category:'people',model:'town-guide',description:'街と教材のことを教えてくれる散歩の相棒。',place:'散策中のあなたのそば',icon:'🧑‍🏫'},
  {id:'kei-truck',name:'軽トラック',category:'vehicles',model:'kei-truck',description:'木箱を積んだ、いつもの白い働きもの。',place:'街の車道',icon:'🛻'},
  {id:'yellow-bus',name:'黄色いバス',category:'vehicles',model:'bus',color:0xeac24d,description:'ひだまりみたいな黄色の路線バス。',place:'街の近くから車道へ合流',icon:'🚌',added:true},
  {id:'blue-truck',name:'空色の軽トラック',category:'vehicles',model:'kei-truck',color:0x78afca,description:'空色の荷台に、今日の荷物をひとつ。',place:'街の車道',icon:'🛻',added:true},
  {id:'green-truck',name:'若草色の軽トラック',category:'vehicles',model:'kei-truck',color:0x8dac7d,description:'公園の緑が似合う、のんびりした軽トラ。',place:'街の車道',icon:'🛻',added:true},
  {id:'red-truck',name:'あずき色の軽トラック',category:'vehicles',model:'kei-truck',color:0xa56559,description:'使い込んだ赤い車体にも、愛着があります。',place:'街の車道',icon:'🛻',added:true},
  {id:'red-sports',name:'赤いスポーツカー',category:'vehicles',model:'sports-car',color:0xc55b46,description:'低い車体と小さなスポイラー。街では安全運転。',place:'街の車道',icon:'🏎️',added:true},
  {id:'blue-sports',name:'紺色のスポーツカー',category:'vehicles',model:'sports-car',color:0x45677e,description:'落ち着いた紺色の、ちょっと特別な一台。',place:'街の車道',icon:'🏎️',added:true},
  {id:'taxi',name:'まちのタクシー',category:'vehicles',model:'taxi',color:0xd4af4e,description:'屋根の小さな行灯が目印です。',place:'街の車道',icon:'🚕',added:true},
  {id:'delivery-van',name:'配達ワゴン',category:'vehicles',model:'delivery-van',color:0xded9bf,description:'商店街に小包を届ける箱型ワゴン。',place:'街の車道',icon:'🚐',added:true},
  {id:'green-bus',name:'緑のバス',category:'vehicles',model:'bus',color:0x7b9e82,description:'窓から見える景色も、いつもより穏やか。',place:'街の車道',icon:'🚌',added:true},
  {id:'elder',name:'公園のお年寄り',category:'people',model:'elder',description:'ベンチの近くで、街の変化を眺めています。',place:'広場の西側',shop:4,position:44.3,z:-.9,icon:'🧓',added:true},
  {id:'rooftop-sniper',name:'屋上のスナイパー',category:'people',model:'lookout',description:'屋上に立つ小さな人影。今日は双眼鏡で街の観察。',place:'研究所の屋上・向かって左',shop:3,position:32.8,z:1.1,y:4.25,icon:'🔭',added:true},
  {id:'planter',name:'喫茶店の植木鉢',category:'objects',model:'planter',description:'入口の脇に、ささやかな緑のお迎え。',place:'喫茶店の右脇',shop:2,position:28.5,z:1.9,icon:'🪴',added:true},
  {id:'vending-machine',name:'レトロな自販機',category:'objects',model:'vending-machine',description:'赤い筐体に、よく冷えた飲みもの。',place:'ゲームセンターの右脇',shop:6,position:77,z:.2,icon:'🥤',added:true},
  {id:'pigeon',name:'駅前のハト',category:'people',model:'pigeon',description:'電車を待つ人たちと、一緒にひと休み。',place:'駅前広場の左端',shop:0,position:-7.8,z:2.5,icon:'🕊️',added:true},
  {id:'sweet-potato',name:'焼き芋の屋台',category:'objects',model:'sweet-potato',description:'小さな屋根の下から、ほくほくの気配。',place:'広場の東側',shop:4,position:54.4,z:-.9,icon:'🍠',added:true},
  {id:'cat',name:'本屋のねこ',category:'people',model:'cat',description:'新刊よりも、日なたのほうが気になるようです。',place:'本屋の右側の木の下',shop:7,position:89.5,z:1.8,icon:'🐈',added:true},
  {id:'dog',name:'会館のいぬ',category:'people',model:'dog',description:'みんなが出てくるのを、静かに待っています。',place:'市民会館の右脇',shop:5,position:65.4,z:.4,icon:'🐕',added:true},
  {id:'flower-bed',name:'季節の花壇',category:'objects',model:'flower-bed',description:'小さな花の色が、広場にひとつ増えました。',place:'広場の西の縁',shop:4,position:42.6,z:-2,icon:'🌼',added:true},
  {id:'park-bench',name:'木のベンチ',category:'objects',model:'bench',description:'教材のあいだに、ちょっとひと息つける場所。',place:'広場の東奥',shop:4,position:53,z:-3.5,icon:'🪑',added:true},
  {id:'postbox',name:'赤いポスト',category:'objects',model:'postbox',description:'言葉を誰かに届けたくなる、小さな赤。',place:'駅とアトリエのあいだ',shop:0,position:7.4,z:1,icon:'📮',added:true},
  {id:'bicycle',name:'アトリエの自転車',category:'objects',model:'bicycle',description:'ちょっと寄り道して帰ろう。',place:'アトリエの右脇',shop:1,position:17.4,z:-.6,icon:'🚲',added:true},
  {id:'bus-stop',name:'丸いバス停',category:'objects',model:'bus-stop',description:'次のバスを、ここでのんびり待ちましょう。',place:'駅前の左側',shop:0,position:-9.2,z:2.5,icon:'🚏',added:true},
  {id:'street-clock',name:'街角の時計',category:'objects',model:'street-clock',description:'ゆっくり歩いても、時間はちゃんと進みます。',place:'市民会館とゲームセンターのあいだ',shop:5,position:66.1,z:-1,icon:'🕰️',added:true},
  {id:'park-lantern',name:'広場のランタン',category:'objects',model:'lantern',description:'やわらかな灯りをともす小さな街灯。',place:'広場の東側の小道脇',shop:4,position:52.8,z:-1.1,icon:'🏮',added:true},
  {id:'cafe-sign',name:'喫茶店の立て看板',category:'objects',model:'cafe-sign',description:'本日のおすすめは、コーヒーと頭の体操。',place:'喫茶店の左脇',shop:2,position:19.2,z:2.2,icon:'☕',added:true},
  {id:'book-cart',name:'古本のワゴン',category:'objects',model:'book-cart',description:'背表紙の色だけで、少しわくわくします。',place:'本屋の右奥',shop:7,position:89.2,z:-.9,icon:'📚',added:true}
].map(prize=>Object.freeze({...prize,rarity:Object.keys(rarityIds).find(id=>rarityIds[id].includes(prize.id))||'N'})));
// One uniform roll chooses a tier and an equally likely prize within that tier.
export function selectPrize(roll=Math.random()) {
  const value=Math.max(0,Math.min(1-Number.EPSILON,Number.isFinite(roll)?roll:0));
  let start=0;
  for(const rarity of RARITIES) {
    const end=start+rarity.rate;
    if(value<end||rarity===RARITIES.at(-1)) {
      const pool=PRIZES.filter(prize=>prize.rarity===rarity.id);
      return pool[Math.min(pool.length-1,Math.floor((value-start)/rarity.rate*pool.length))];
    }
    start=end;
  }
}
export const VEHICLE_PRIZES=PRIZES.filter(prize=>prize.category==='vehicles'&&prize.added);
