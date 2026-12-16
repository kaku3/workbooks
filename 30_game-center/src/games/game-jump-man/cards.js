import Random from '../../common/random.js';

// Effects use meters local to the run. Counters and timers are consumed by the relevant game action.
export const cards = [
  ['バネ底','↑','+', 'MAX初速 +8%', { max: .08 }],
  ['軽量ブーツ','↑','+', '短押し初速 +8%', { tap: .08 }],
  ['急速チャージ','⚡','+', '溜め時間 −15%', { charge: -.15 }],
  ['羽根','↓','+', '落下速度 −10%', { fall: -.1 }],
  ['追い風','↑','+', '次の2ジャンプ 初速 +12%', { wind: 2 }],
  ['助走バネ','↑','+', '歩いてからのジャンプ 初速 +10%', { runup: .1 }],
  ['つま先キック','↑','+', '着地直後のジャンプ 初速 +8%', { quick: .08 }],
  ['やわらかソール','⚡','+', '大落下後の次の溜めが25%短縮', { soft: 1 }],
  ['スピード靴','»','+', '地上の速度 +12%', { walk: .12 }],
  ['風切りマント','»','+', '空中の横速度 +12%', { air: .12 }],
  ['グリップ底','⊣','+', '着地できる幅を両側に5px追加', { grip: 5 }],
  ['壁バネ','»','+', '壁キック後0.25秒の横速度 +35%', { wall: .35 }],
  ['かかとグリップ','⊣','+', '足場まで12px以内なら1回だけ着地を補助', { heel: 1 }],
  ['空中ブレーキ','↓','+', '降下中の横速度 −15%', { brake: -.15 }],
  ['ハイウォール','↑','+', '次の壁キックで上向きの力を追加', { highWall: 1 }],
  ['シールド','◇','+', '次のミスでライフを消費しない', { shield: 1 }],
  ['スペアライフ','♥','+', 'ライフ +1', { life: 1 }],
  ['リカバリー','◇','+', '次の復帰で中央・高い位置へ戻る', { recovery: 1 }],
  ['セーフティネット','◇','+', '画面下への落下を1回だけ跳ね返す', { net: 1 }],
  ['安全な着地','◇','+', '大落下でのコンボ切れを1回防ぐ', { safe: 1 }],
  ['深呼吸','↓','+', '3秒間、通常スクロール −30%', { breath: 3 }],
  ['クールボーナス','★','+', 'COOL以上の着地ごとに +1点', { cool: 1 }],
  ['エクセレント','★','+', 'EXCELLENTの着地ごとに +3点', { excellent: 3 }],
  ['コンボキープ','★','+', 'NICEでのコンボ切れを1回防ぐ', { keep: 1 }],
  ['ノーミス手当','★','+', '次のカード列までミスなしで +10点', { clean: 10 }],
  ['コレクター','★','+', '同じ列の2枚目を取ると +5点', { collector: 5 }],
  ['前回り加点','★','+', '前回り後、COOL以上で +2点', { roll: 2 }],
  ['壁からの着地','★','+', '壁キック後、COOL以上で +2点', { wallScore: 2 }],
  ['ロケット靴','↑','±', 'MAX初速 +20% / 溜め時間 +25%', { max: .2, charge: .25 }],
  ['重いバネ','↑','±', '短押し初速 −10% / MAX初速 +15%', { tap: -.1, max: .15 }],
  ['つるつる靴','»','±', '空中横速度 +15% / 着地幅 −4px', { air: .15, grip: -4 }],
  ['ハイリスク','★','±', 'コンボ加点2倍 / ライフ −1（最低1）', { double: 1, life: -1 }],
  ['おもり','↓','−', 'MAX初速 −10%', { max: -.1 }],
  ['ぬれた靴','⚡','−', '次の3ジャンプ 溜め時間 +20%', { wet: 3 }],
  ['逆風','«','−', '空中横速度 −12%', { air: -.12 }],
  ['あせり','»','−', '次のカード列まで通常スクロール +15%', { hurry: .15 }],
].map(([name, icon, kind, text, effects]) => ({ name, icon, kind, text, effects }));

const counterKeys = ['wind', 'soft', 'heel', 'highWall', 'shield', 'recovery', 'net', 'safe', 'keep', 'wet'];
const modifierKeys = ['max', 'tap', 'charge', 'fall', 'runup', 'quick', 'walk', 'air', 'wall', 'brake'];
const halfWidth = 30;
const halfHeight = 12;

export const cardEffect = (game, key) => game.cardEffects[key] ?? 0;
export const cardMultiplier = amount => Math.max(.7, Math.min(1.4, 1 + amount));

export function useCardEffect(game, key) {
  if (!cardEffect(game, key)) return false;
  game.cardEffects[key]--;
  return true;
}

export function newCardRun(seed) {
  return { cardRandom: new Random(seed), cardEffects: {}, collected: new Map(), cardNotice: null,
    cardRow: null, nextCardHeight: 512, powerFlash: 0, cardVersion: 0 };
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
    else if (key === 'double') game.cardEffects[key] = 1;
    else if (counterKeys.includes(key)) game.cardEffects[key] = Math.min(5, current + value);
    else if (modifierKeys.includes(key)) game.cardEffects[key] = cardMultiplier(current + value) - 1;
    else game.cardEffects[key] = current + value;
  }
  if (game.cardRow.taken === 2) addPoints(game, cardEffect(game, 'collector'));
  if (card.kind !== '−') game.powerFlash = 1.25;
  game.cardNotice = { card, time: 1.8 };
  game.cardVersion++;
}

function startRow(game) {
  const first = game.nextCardHeight === 512;
  const target = -game.nextCardHeight;
  const platform = game.platforms.reduce((nearest, candidate) => (
    Math.abs(candidate.y - target) < Math.abs((nearest?.y ?? Infinity) - target) ? candidate : nearest
  ), null);
  const y = platform && Math.abs(platform.y - target) < 120 ? platform.y - 17 : target;
  const pool = [...cards];
  const options = [52, 160, 268].map((x, index) => {
    const available = first && index < 2 ? pool.filter(card => card.kind === '+') : pool;
    const card = available[game.cardRandom.nextInt(0, available.length - 1)];
    pool.splice(pool.indexOf(card), 1);
    return { x, y: Math.min(y - 110, -game.scroll - 18) - index * 27, card, taken: false };
  });
  game.cardRow = { y, limit: y - 64, options, taken: 0 };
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
  for (const [from, to, half] of [[fromX, toX, halfWidth + 8], [fromY, toY, halfHeight + 11]]) {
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
  if (game.cardNotice && (game.cardNotice.time -= seconds) <= 0) game.cardNotice = null;
  if (!game.cardRow && -game.y >= game.nextCardHeight - 150) startRow(game);
  const row = game.cardRow;
  if (!row) return;

  // Finish pickups that happened before the player crossed the line, including on a long frame.
  const cutoff = game.y <= row.limit && previous.y > row.limit ?
    (row.limit - previous.y) / (game.y - previous.y) : game.y <= row.limit ? 0 : 1;
  const hits = [];
  for (const entry of row.options) {
    if (entry.taken) continue;
    const oldY = entry.y;
    entry.y = Math.min(row.y, entry.y + 320 * seconds);
    if (!previous.air || cutoff === 0) continue;
    const time = contact(previous.x - entry.x, previous.y - 11 - oldY,
      game.x - entry.x, game.y - 11 - entry.y);
    if (time <= cutoff) hits.push({ entry, time });
  }
  hits.sort((a, b) => a.time - b.time);
  for (const { entry } of hits) takeCard(game, entry);
  if (row.taken === 3 || game.y <= row.limit || row.y + game.scroll - halfHeight > screenHeight) {
    game.cardRow = null;
    game.cardVersion++;
  }
}
