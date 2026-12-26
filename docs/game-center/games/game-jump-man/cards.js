import Random from '../../common/random.js';

// Effects use meters local to the run. Counters and timers are consumed by the relevant game action.
export const cards = [
  ['バネ底','springBoot','+', 'MAX初速 +8%', { max: .08 }],
  ['軽量ブーツ','lightBoot','+', '短押し初速 +8%', { tap: .08 }],
  ['急速チャージ','charge','+', '溜め時間 −15%', { charge: -.15 }],
  ['羽根','feather','+', '落下速度 −10%', { fall: -.1 }],
  ['追い風','tailwind','+', '次の2ジャンプ 初速 +12%', { wind: 2 }],
  ['助走バネ','runup','+', '歩いてからのジャンプ 初速 +10%', { runup: .1 }],
  ['つま先キック','toe','+', '着地直後のジャンプ 初速 +8%', { quick: .08 }],
  ['やわらかいソール','softSole','+', '大落下後の次の溜めが25%短縮', { soft: 1 }],
  ['スピード靴','speedBoot','+', '地上の速度 +12%', { walk: .12 }],
  ['風切りマント','cape','+', '空中の横速度 +12%', { air: .12 }],
  ['グリップ底','grip','+', '着地できる幅を両側に5px追加', { grip: 5 }],
  ['壁バネ','wallSpring','+', '壁キック後0.25秒の横速度 +35%', { wall: .35 }],
  ['かかとグリップ','heel','+', '足場まで12px以内なら1回だけ着地を補助', { heel: 1 }],
  ['空中ブレーキ','brake','+', '降下中の横速度 −15%', { brake: -.15 }],
  ['ハイウォール','highWall','+', '次の壁キックで上向きの力を追加', { highWall: 1 }],
  ['シールド','shield','+', '次のミスでライフを消費しない', { shield: 1 }],
  ['スペアライフ','heart','+', 'ライフ +1', { life: 1 }],
  ['リカバリー','recovery','+', '次の復帰で中央・高い位置へ戻る', { recovery: 1 }],
  ['セーフティネット','net','+', '画面下への落下を1回だけ跳ね返す', { net: 1 }],
  ['安全な着地','landing','+', '大落下でのコンボ切れを1回防ぐ', { safe: 1 }],
  ['深呼吸','breath','+', '3秒間、通常スクロール −30%', { breath: 3 }],
  ['クールボーナス','cool','+', 'COOL以上の着地ごとに +1点', { cool: 1 }],
  ['EX. BONUS','excellent','+', 'EXCELLENTの着地ごとに +3点', { excellent: 3 }, 'エクセレントボーナス'],
  ['コンボキープ','combo','+', 'NICEでのコンボ切れを1回防ぐ', { keep: 1 }],
  ['ノーミス手当','noMiss','+', '次のカード列までミスなしで +10点', { clean: 10 }],
  ['コレクター','collector','+', '同じ列の2枚目を取ると +5点', { collector: 5 }],
  ['前回り加点','roll','+', '前回り後、COOL以上で +2点', { roll: 2 }],
  ['壁からの着地','wallLanding','+', '壁キック後、COOL以上で +2点', { wallScore: 2 }],
  ['ロケット靴','rocketBoot','±', 'MAX初速 +20% / 溜め時間 +25%', { max: .2, charge: .25 }],
  ['重いバネ','heavySpring','±', '短押し初速 −10% / MAX初速 +15%', { tap: -.1, max: .15 }],
  ['つるつる靴','slipperyBoot','±', '空中横速度 +15% / 着地幅 −4px', { air: .15, grip: -4 }],
  ['ハイリスク','risk','±', 'コンボ加点2倍 / ライフ −1（最低1）', { double: 1, life: -1 }],
  ['おもり','weight','−', 'MAX初速 −10%', { max: -.1 }],
  ['ぬれた靴','wetBoot','−', '次の3ジャンプ 溜め時間 +20%', { wet: 3 }],
  ['逆風','headwind','−', '空中横速度 −12%', { air: -.12 }],
  ['あせり','hurry','−', '次のカード列まで通常スクロール +15%', { hurry: .15 }],
  ['床バリアー','floorBarrier','+', '5秒間フィーバー！上の足場が全段、横いっぱいに広がる', { barrier: 5 }],
].map(([name, icon, kind, text, effects, storageName = name]) => ({ name, icon, kind, text, effects, storageName }));

const commonCardIcons = ['charge', 'shield', 'heart', 'net'];
const coastOnlyCardIcons = ['collector', 'roll', 'excellent', 'wetBoot'];
const stageCardIcons = [
  // VILLAGE: learn the basics with low-risk cards.
  ['lightBoot', 'toe', 'speedBoot', 'grip', 'breath', 'cool', 'floorBarrier'],
  // TOWN: longer jumps between rows.
  ['springBoot', 'tailwind', 'runup', 'heel', 'breath', 'floorBarrier', 'rocketBoot', 'heavySpring', 'weight', 'noMiss'],
  // CITY: faster scrolling and narrow ledges.
  ['cape', 'brake', 'grip', 'wallSpring', 'heel', 'noMiss', 'slipperyBoot', 'hurry', 'wallLanding'],
  // MOUNTAIN: longer falls and wall rebounds.
  ['feather', 'softSole', 'highWall', 'wallSpring', 'wallLanding', 'landing', 'recovery', 'heavySpring', 'weight'],
  // FOREST: recover and keep the combo around hazards.
  ['runup', 'speedBoot', 'breath', 'recovery', 'floorBarrier', 'landing', 'combo', 'noMiss', 'risk'],
  // DESERT: winds and aerial movement.
  ['tailwind', 'cape', 'brake', 'highWall', 'rocketBoot', 'headwind', 'hurry'],
  // COAST: stay on narrow ledges and build points on the long climb.
  ['grip', 'heel', 'feather', 'recovery', 'combo', 'risk', ...coastOnlyCardIcons],
];

export function itemBookCards(coastReached) {
  return coastReached ? cards : cards.filter(card => !coastOnlyCardIcons.includes(card.icon));
}

const counterKeys = ['wind', 'soft', 'heel', 'highWall', 'shield', 'recovery', 'net', 'safe', 'keep', 'wet'];
const modifierKeys = ['max', 'tap', 'charge', 'fall', 'runup', 'quick', 'walk', 'air', 'wall', 'brake'];
export const CARD_WIDTH = 44;
export const CARD_HEIGHT = 60;
const halfHeight = CARD_HEIGHT / 2;

export const cardEffect = (game, key) => game.cardEffects[key] ?? 0;
export const cardMultiplier = amount => Math.max(.7, Math.min(1.4, 1 + amount));

export function barrierWarning(seconds, reducedMotion) {
  return seconds > 0 && seconds <= .8 && (reducedMotion || seconds > .58 || seconds <= .22);
}

export function hasCardPower(game) {
  for (const card of game.collected.keys()) {
    if (card.kind === '−') continue;
    for (const [key, value] of Object.entries(card.effects)) {
      if (key === 'life' ? game.lives > game.character.life : cardEffect(game, key) * value > 0) return true;
    }
  }
  return false;
}

export function useCardEffect(game, key) {
  if (!cardEffect(game, key)) return false;
  game.cardEffects[key]--;
  return true;
}

export function newCardRun(seed) {
  return { cardRandom: new Random(seed), cardEffects: {}, collected: new Map(), cardNotices: [],
    cardRow: null, nextCardHeight: 512, powerFlash: 0, cardVersion: 0, barrierBaseY: null };
}

function addPoints(game, points) {
  game.bonusScore += points;
  game.score = game.heightScore + game.bonusScore;
}

function takeCard(game, entry) {
  const card = entry.card;
  entry.taken = true;
  game.cardRow.taken++;
  game.collected.set(card, (game.collected.get(card) ?? 0) + 1);
  for (const [key, value] of Object.entries(card.effects)) {
    const current = cardEffect(game, key);
    if (key === 'life') game.lives = Math.max(1, Math.min(5, game.lives + value));
    else if (key === 'barrier') {
      game.cardEffects.barrier = value;
      game.barrierBaseY = Math.max(game.barrierBaseY ?? game.y, game.y);
    } else if (key === 'double') game.cardEffects[key] = value;
    else if (counterKeys.includes(key)) game.cardEffects[key] = Math.min(5, current + value);
    else if (modifierKeys.includes(key)) game.cardEffects[key] = cardMultiplier(current + value) - 1;
    else game.cardEffects[key] = current + value;
  }
  if (game.cardRow.taken === 2) addPoints(game, cardEffect(game, 'collector'));
  if (card.kind !== '−') game.powerFlash = 1.25;
  game.cardNotices = [...game.cardNotices, { card, time: 4 }];
  game.cardVersion++;
}

function startRow(game) {
  const first = game.nextCardHeight === 512;
  const target = -game.nextCardHeight;
  const platform = game.platforms.reduce((nearest, candidate) => (
    Math.abs(candidate.y - target) < Math.abs((nearest?.y ?? Infinity) - target) ? candidate : nearest
  ), null);
  const clearance = halfHeight + 5;
  // In TOWN, use an existing row even when the closest one is farther from the target.
  const ledgeY = platform && (game.stage === 1 || Math.abs(platform.y - target) < 120) ? platform.y : target + clearance;
  const y = ledgeY - clearance;
  const stageIcons = stageCardIcons[game.stage];
  const pool = cards.filter(card => commonCardIcons.includes(card.icon) || stageIcons.includes(card.icon));
  const options = [52, 160, 268].map((x, index) => {
    if (!game.platforms.some(p => p.y === ledgeY && p.x <= x && p.x + p.w >= x)) {
      game.platforms.push({ x: x - 27, y: ledgeY, w: 54, h: 18 });
    }
    const available = pool.filter(card =>
      (index !== 0 || stageIcons.includes(card.icon)) && (!first || index >= 2 || card.kind === '+'));
    const card = first && game.stage === 0 && index === 0
      ? available.find(card => card.icon === 'floorBarrier')
      : available[game.cardRandom.nextInt(0, available.length - 1)];
    pool.splice(pool.indexOf(card), 1);
    return { x, y: Math.min(y - 110, -game.scroll - 18) - index * 27, card, taken: false };
  });
  game.cardRow = { y, options, taken: 0 };
  game.nextCardHeight += 640;
  addPoints(game, cardEffect(game, 'clean'));
  delete game.cardEffects.clean;
  delete game.cardEffects.hurry;
  game.cardVersion++;
}

// Sweep the player's center and the falling card relative to one another.
function contact(fromX, fromY, toX, toY) {
  let enter = 0;
  let exit = 1;
  for (const [from, to, half] of [[fromX, toX, CARD_WIDTH / 2 + 8], [fromY, toY, halfHeight + 11]]) {
    const movement = to - from;
    if (!movement) {
      if (Math.abs(from) > half) return Infinity;
      continue;
    }
    const a = (-half - from) / movement;
    const b = (half - from) / movement;
    enter = Math.max(enter, Math.min(a, b));
    exit = Math.min(exit, Math.max(a, b));
  }
  return enter <= exit ? enter : Infinity;
}

export function stepCards(game, seconds, previous, screenHeight) {
  game.powerFlash = Math.max(0, game.powerFlash - seconds);
  if (cardEffect(game, 'breath')) game.cardEffects.breath = Math.max(0, game.cardEffects.breath - seconds);
  for (const notice of game.cardNotices) notice.time -= seconds;
  if (game.cardNotices[0]?.time <= 0) game.cardNotices = game.cardNotices.filter(notice => notice.time > 0);
  if (!game.cardRow && game.nextCardHeight + 120 < game.goalHeight && -game.y >= game.nextCardHeight - 150) {
    startRow(game);
  }
  const row = game.cardRow;
  if (!row) return;

  const offscreen = entry => entry.y + game.scroll - halfHeight >= screenHeight;
  const hits = [];
  for (const entry of row.options) {
    if (entry.taken) continue;
    const oldY = entry.y;
    entry.y = Math.min(row.y, entry.y + 320 * seconds);
    if (offscreen(entry)) continue;
    const time = contact(previous.x - entry.x, previous.y - 11 - oldY,
      game.x - entry.x, game.y - 11 - entry.y);
    if (Number.isFinite(time)) hits.push({ entry, time });
  }
  hits.sort((a, b) => a.time - b.time);
  for (const { entry } of hits) takeCard(game, entry);
  if (row.options.every(entry => entry.taken || offscreen(entry))) {
    game.cardRow = null;
    game.cardVersion++;
  }
}
