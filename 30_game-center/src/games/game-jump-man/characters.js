const costumes = [
  '#67d6a3', '#f18abe', '#ffae65', '#67a4f5', '#f17177', '#a1c957',
  '#d895fa', '#7e83d6', '#32ac73', '#6a64cb', '#e6d4ff', '#d4504c',
  '#82bac7', '#668193', '#9bb4a9', '#64ddf6', '#ead754', '#f1b9ad',
  '#c28da6', '#dcc2d8', '#ff8edb', '#b658cb', '#e58441', '#d9aa36',
];

export const characterPalette = id => ({
  1: '#799db9', 2: '#ffbd8a', 3: costumes[id], 4: '#57719e',
  5: '#ffd66d', 6: '#edf0ef', 7: '#242738',
});

const abilities = {
  horn: { name: '追い払い', targets: ['crow'], reach: 72, lift: 52, cooldown: 3, style: 'horn' },
  traps: { name: '罠解除', targets: ['spikes', 'rock'], reach: 42, lift: 35, cooldown: 3, style: 'trap' },
  bow: { name: '援護射撃', targets: ['crow', 'drone'], reach: 108, lift: 64, cooldown: 3.5, style: 'shot' },
  seal: { name: '魔力封じ', targets: ['drone', 'rock'], reach: 76, lift: 48, cooldown: 4, style: 'spell' },
  hammer: { name: '重撃', targets: ['crab'], reach: 46, lift: 30, cooldown: 3, style: 'slash' },
  dragon: { name: '竜討ち', targets: ['dragon'], reach: 58, lift: 34, cooldown: 4, style: 'slash' },
};
const traits = {
  1: 'horn', 4: 'traps', 7: 'traps', 8: 'bow', 9: 'seal',
  11: 'hammer', 12: 'dragon', 13: 'hammer', 15: 'dragon', 16: 'dragon',
};
const targetLabels = {
  crow: 'カラス', spikes: 'トゲ', drone: 'ドローン', rock: '落石', dragon: 'ドラゴン', crab: 'カニ',
};

export function describeAbility(ability) {
  if (!ability) return '';
  return `${ability.name}　${ability.targets.map(kind => targetLabels[kind]).join('・')}に自動発動（再使用 ${ability.cooldown}秒）`;
}

export const characters = [
  {"id":0,"name":"FORK","spx":1,"spy":1,"jp":1,"life":1,"mode":"","field":"","condition":"なし","cond":"GE","value":0},
  {"id":1,"name":"HERALD","spx":0.95,"spy":1,"jp":1,"life":1,"mode":"modeSprint-30","field":"count","condition":"たしテン：３０問モードを8回","cond":"GE","value":8},
  {"id":2,"name":"MERCHANT","spx":1,"spy":0.95,"jp":0.95,"life":1,"mode":"modeSingle","field":"count","condition":"ヒトケタス：8回","cond":"GE","value":8},
  {"id":3,"name":"BUCTCHER","spx":0.95,"spy":0.95,"jp":0.95,"life":1,"mode":"minusSprint-30","field":"count","condition":"ヒク２０：３０問モードを8回","cond":"GE","value":8},
  {"id":4,"name":"BLACKSMITH","spx":0.8,"spy":0.95,"jp":0.95,"life":1,"mode":"mul99Sprint-30","field":"count","condition":"カケ９９：３０問モードを8回","cond":"GE","value":8},
  {"id":5,"name":"ALCHEMIST","spx":0.8,"spy":0.8,"jp":0.8,"life":1,"mode":"modeSprint-10","field":"score","condition":"たしテン：１０問モード24秒","cond":"LE","value":24},
  {"id":6,"name":"MAGIC SHOPKEEPER","spx":0.6,"spy":0.6,"jp":0.6,"life":1,"mode":"modeSprint-10","field":"score","condition":"たしテン：１０問モード10秒","cond":"LE","value":10},
  {"id":7,"name":"THIEF","spx":1.5,"spy":1.3,"jp":1.3,"life":1,"mode":"modeSprint-10","field":"score","condition":"たしテン：１０問モード7秒","cond":"LE","value":7},
  {"id":8,"name":"ARCHER","spx":1.2,"spy":1.2,"jp":1.2,"life":1,"mode":"modeSingle","field":"score","condition":"ヒトケタス：100万点","cond":"GE","value":1000000},
  {"id":9,"name":"MAGE","spx":1,"spy":0.9,"jp":0.9,"life":2,"mode":"modeSingle","field":"score","condition":"ヒトケタス：300万点","cond":"GE","value":3000000},
  {"id":10,"name":"BISHOP","spx":1,"spy":0.9,"jp":0.9,"life":2,"mode":"modeSingle","field":"score","condition":"ヒトケタス：400万点","cond":"GE","value":4000000},
  {"id":11,"name":"EXECUTIONER","spx":1,"spy":1,"jp":1,"life":2,"mode":"minusSprint-10","field":"score","condition":"ヒク２０：１０問モード30秒","cond":"LE","value":30},
  {"id":12,"name":"KNIGHT","spx":1,"spy":1,"jp":1,"life":2,"mode":"minusSprint-10","field":"score","condition":"ヒク２０：１０問モード9秒","cond":"LE","value":9},
  {"id":13,"name":"HEAVY KNIGHT","spx":0.9,"spy":1,"jp":1,"life":3,"mode":"minusSprint-10","field":"score","condition":"ヒク２０：１０問モード7秒","cond":"LE","value":7},
  {"id":14,"name":"LARGE KNIGHT","spx":0.8,"spy":0.8,"jp":0.8,"life":3,"mode":"mul99Sprint-10","field":"score","condition":"カケ９９：１０問モード30秒","cond":"LE","value":30},
  {"id":15,"name":"ELITE KNIGHT","spx":1.1,"spy":1.1,"jp":1.1,"life":2,"mode":"mul99Sprint-10","field":"score","condition":"カケ９９：１０問モード10秒","cond":"LE","value":10},
  {"id":16,"name":"LARGE ELITE KNIGHT","spx":1.1,"spy":1,"jp":1.1,"life":3,"mode":"mul99Sprint-10","field":"score","condition":"カケ９９：１０問モード8秒","cond":"LE","value":8},
  {"id":17,"name":"SKINNY NUN","spx":0.8,"spy":0.8,"jp":0.8,"life":2,"mode":"maze20","field":"score","condition":"TOWER 20：5階","cond":"GE","value":5},
  {"id":18,"name":"NORMAL NUN","spx":0.9,"spy":0.9,"jp":0.9,"life":2,"mode":"maze20","field":"score","condition":"TOWER 20：15階","cond":"GE","value":15},
  {"id":19,"name":"FAT NUN","spx":0.7,"spy":0.7,"jp":0.7,"life":2,"mode":"maze20","field":"score","condition":"TOWER 20：クリア","cond":"GE","value":21},
  {"id":20,"name":"PRINCESS","spx":1,"spy":1,"jp":1,"life":2,"mode":"modeSprint-10","field":"count","condition":"たしテン：10問モード1000回","cond":"GE","value":1000},
  {"id":21,"name":"QUEEN","spx":1,"spy":1,"jp":1,"life":3,"mode":"modeSingle","field":"count","condition":"ヒトケタス：100回","cond":"GE","value":100},
  {"id":22,"name":"KING","spx":1.1,"spy":1.1,"jp":1.1,"life":3,"mode":"minusSprint-10","field":"count","condition":"ヒク２０：10問モード500回","cond":"GE","value":500},
  {"id":23,"name":"MOUNTAIN KING","spx":1.1,"spy":1.1,"jp":1.1,"life":4,"mode":"mul99Sprint-10","field":"count","condition":"カケ９９：10問モード300回","cond":"GE","value":300},
].map(character => ({ ...character, ability: abilities[traits[character.id]] }));
